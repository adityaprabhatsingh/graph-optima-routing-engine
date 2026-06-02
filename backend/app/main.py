import os
import logging
from fastapi import FastAPI, HTTPException, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel
from typing import Tuple, Dict, Any, Optional, List

from app.routing.graph import RoutingGraph
from app.routing.algorithms import dijkstra, a_star, bellman_ford
from app.benchmarking.engine import run_benchmark_suite

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("main")

app = FastAPI(
    title="Route Optimization Engine API",
    description="FastAPI backend for OSM route optimization and algorithmic benchmarking.",
    version="1.0.0"
)

# Enable CORS for frontend connection
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # In production, specify frontend domain
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# In-memory cache of loaded graphs to avoid repeated downloads
# place_name -> RoutingGraph
graph_cache: Dict[str, RoutingGraph] = {}

class InitializeRequest(BaseModel):
    place_name: str
    network_type: Optional[str] = "drive"

class RouteRequest(BaseModel):
    place_name: str
    start_lat: float
    start_lon: float
    end_lat: float
    end_lon: float
    algorithm: str  # "Dijkstra", "A*", "Bellman-Ford", or "Compare"
    weight_type: str = "distance"  # "distance" or "travel_time"

# Paths for benchmarking results
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
BENCH_DIR = os.path.join(BASE_DIR, "benchmarking")
CSV_PATH = os.path.join(BENCH_DIR, "benchmark_results.csv")
REPORT_PATH = os.path.join(BENCH_DIR, "complexity_report.md")

# Ensure benchmark folder exists
os.makedirs(BENCH_DIR, exist_ok=True)

def get_or_load_graph(place_name: str, network_type: str = "drive") -> RoutingGraph:
    """Helper to load and cache OSM graphs."""
    cache_key = f"{place_name.lower().strip()}_{network_type}"
    if cache_key not in graph_cache:
        graph = RoutingGraph()
        try:
            graph.load_from_osm(place_name, network_type)
            graph_cache[cache_key] = graph
        except Exception as e:
            logger.error(f"Error loading OSM map for '{place_name}': {e}")
            raise HTTPException(
                status_code=400,
                detail=f"Could not load map for '{place_name}'. Ensure it is a valid location. Error: {str(e)}"
            )
    return graph_cache[cache_key]


@app.post("/initialize")
async def initialize_map(req: InitializeRequest):
    """
    Endpoint to trigger OSM graph loading and return graph summary/metadata.
    """
    logger.info(f"Received map initialization request for: {req.place_name}")
    graph = get_or_load_graph(req.place_name, req.network_type or "drive")
    
    # Calculate bounding box of the graph to center the Leaflet map
    lats = [node["lat"] for node in graph.nodes.values()]
    lons = [node["lon"] for node in graph.nodes.values()]
    
    bbox = {
        "min_lat": min(lats) if lats else 0.0,
        "max_lat": max(lats) if lats else 0.0,
        "min_lon": min(lons) if lons else 0.0,
        "max_lon": max(lons) if lons else 0.0
    }
    
    return {
        "status": "success",
        "place_name": req.place_name,
        "nodes_count": len(graph.nodes),
        "edges_count": sum(len(edges) for edges in graph.adjacency_list.values()),
        "bbox": bbox
    }


@app.post("/route")
async def calculate_route(req: RouteRequest):
    """
    Finds the shortest path between start and end coordinates using
    the selected algorithm (or runs comparisons if 'Compare' is selected).
    """
    logger.info(f"Route request: {req.algorithm} on {req.place_name} "
                f"from ({req.start_lat}, {req.start_lon}) to ({req.end_lat}, {req.end_lon})")
    
    graph = get_or_load_graph(req.place_name)
    
    try:
        start_node = graph.find_nearest_node(req.start_lat, req.start_lon)
        end_node = graph.find_nearest_node(req.end_lat, req.end_lon)
    except Exception as e:
        logger.error(f"Error mapping coordinates to nearest nodes: {e}")
        raise HTTPException(
            status_code=400,
            detail=f"Failed to find nearest road node to inputs. Error: {str(e)}"
        )
        
    logger.info(f"Nearest start node ID: {start_node}, end node ID: {end_node}")
    
    results = {}
    
    if req.algorithm == "Compare":
        # Run all three algorithms for side-by-side split screen
        dij_res = dijkstra(graph, start_node, end_node, req.weight_type)
        ast_res = a_star(graph, start_node, end_node, req.weight_type)
        
        # Bellman-Ford can be very slow for large cities.
        # We skip it or run it with early termination if map nodes > 3500.
        if len(graph.nodes) <= 3500:
            bf_res = bellman_ford(graph, start_node, end_node, req.weight_type)
        else:
            bf_res = {
                "algorithm": "Bellman-Ford",
                "found": False,
                "path": [],
                "path_coords": [],
                "distance": 0,
                "travel_time": 0,
                "steps": [],
                "operation_counts": {"queue_push": 0, "queue_pop": 0, "edge_relaxations": 0, "nodes_visited": 0},
                "wall_clock_time": 0,
                "skipped_reason": "Graph is too large for real-time Bellman-Ford animation (>3500 nodes)"
            }
            
        results = {
            "Dijkstra": dij_res,
            "A*": ast_res,
            "Bellman-Ford": bf_res,
            "nearest_start": graph.nodes[start_node],
            "nearest_end": graph.nodes[end_node]
        }
    else:
        # Run single requested algorithm
        if req.algorithm == "Dijkstra":
            res = dijkstra(graph, start_node, end_node, req.weight_type)
        elif req.algorithm == "A*":
            res = a_star(graph, start_node, end_node, req.weight_type)
        elif req.algorithm == "Bellman-Ford":
            if len(graph.nodes) > 3500:
                raise HTTPException(
                    status_code=400,
                    detail="Map is too large for real-time Bellman-Ford routing. Please use Dijkstra or A*."
                )
            res = bellman_ford(graph, start_node, end_node, req.weight_type)
        else:
            raise HTTPException(status_code=400, detail=f"Unknown algorithm: {req.algorithm}")
            
        results = {
            "single": res,
            "nearest_start": graph.nodes[start_node],
            "nearest_end": graph.nodes[end_node]
        }
        
    return results


@app.get("/benchmark")
async def get_benchmarks(run_fresh: Optional[bool] = False):
    """
    Returns benchmarking summary metrics.
    If 'run_fresh' is true, runs a fast 5-iteration live benchmark on sizes 100, 500, 1000.
    Otherwise, reads precomputed benchmark results from CSV.
    """
    if run_fresh:
        logger.info("Running live fast benchmark suite...")
        # 5 iterations on smaller graphs to make it responsive
        df = run_benchmark_suite(sizes=[100, 500, 1000], iterations=5)
        # Summarize results to send to UI
        summary = df.groupby(["size", "algorithm"]).agg(
            mean_time_ms=("time_ms", "mean"),
            std_time_ms=("time_ms", "std"),
            mean_ops=("ops", "mean")
        ).reset_index().to_dict(orient="records")
        return {
            "type": "live_subset",
            "data": summary
        }
        
    # Standard: serve pre-generated CSV results
    if not os.path.exists(CSV_PATH):
        # If no CSV exists, generate a quick default baseline so endpoint doesn't fail
        logger.warning("No precomputed benchmark CSV found. Generating a quick baseline...")
        df = run_benchmark_suite(sizes=[100, 500, 1000], iterations=10)
        df.to_csv(CSV_PATH, index=False)
        
    df_saved = pd.read_csv(CSV_PATH)
    
    # Calculate means and standard deviations for charting
    summary = df_saved.groupby(["size", "algorithm"]).agg(
        mean_time_ms=("time_ms", "mean"),
        std_time_ms=("time_ms", "std"),
        mean_ops=("ops", "mean")
    ).replace({np.nan: None}).reset_index().to_dict(orient="records")
    
    return {
        "type": "precomputed",
        "data": summary
    }


@app.get("/benchmark/csv")
async def download_benchmark_csv():
    """Download the raw benchmark metrics as CSV."""
    if not os.path.exists(CSV_PATH):
        raise HTTPException(status_code=404, detail="Benchmark CSV file not found. Run benchmark first.")
    return FileResponse(
        path=CSV_PATH,
        filename="routing_complexity_benchmarks.csv",
        media_type="text/csv"
    )


@app.get("/benchmark/report")
async def download_complexity_report():
    """Download the comprehensive complexity analysis markdown report."""
    if not os.path.exists(REPORT_PATH):
        raise HTTPException(status_code=404, detail="Complexity report not found. Run benchmark first.")
    return FileResponse(
        path=REPORT_PATH,
        filename="asymptotic_complexity_report.md",
        media_type="text/markdown"
    )
