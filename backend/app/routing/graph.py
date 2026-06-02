import os
import osmnx as ox
import networkx as nx
import logging

logger = logging.getLogger(__name__)
logging.basicConfig(level=logging.INFO)

class RoutingGraph:
    def __init__(self):
        # adjacency_list: node_id -> list of Edge dicts
        # e.g., { node_a: [{"target": node_b, "distance": 120.5, "travel_time": 8.5, "geometry": [(lat1, lon1), ...]}] }
        self.adjacency_list = {}
        # nodes: node_id -> {"lat": float, "lon": float}
        self.nodes = {}
        # Original networkx multidigraph reference
        self.G = None

    def load_from_osm(self, place_name: str, network_type: str = "drive"):
        """
        Downloads OpenStreetMap data using OSMnx, calculates speed limits and
        travel times, and converts it into a custom adjacency list representation.
        """
        logger.info(f"Downloading OpenStreetMap network for: {place_name} ({network_type})...")
        
        # 1. Download OSM multidigraph using robust Point-Radius geocoding
        try:
            logger.info(f"Attempting point-geocoding for '{place_name}'...")
            # Geocodes to a center point coordinate (lat, lon) which Nominatim always supports
            point = ox.geocoder.geocode(place_name)
            logger.info(f"Geocoded center: {point}. Downloading 1.5km radius road network...")
            G_raw = ox.graph_from_point(point, dist=1500, network_type=network_type)
        except Exception as e:
            logger.warning(f"Point geocoding/radius download failed: {e}. Falling back to polygon place geocoding...")
            # Fallback to standard polygon geocoding for whole cities/regions
            G_raw = ox.graph_from_place(place_name, network_type=network_type)
        
        # 2. Add speeds and travel times
        logger.info("Imputing speed limits and calculating edge travel times...")
        G = ox.routing.add_edge_speeds(G_raw)
        self.G = ox.routing.add_edge_travel_times(G)
        
        logger.info(f"OSM network loaded successfully. {len(self.G.nodes)} nodes, {len(self.G.edges)} edges.")
        
        # 3. Build our own nodes mapping and adjacency list
        self.nodes = {}
        self.adjacency_list = {}
        
        # Parse nodes
        for node_id, data in self.G.nodes(data=True):
            self.nodes[node_id] = {
                "lat": float(data.get("y")),
                "lon": float(data.get("x"))
            }
            self.adjacency_list[node_id] = []
            
        # Parse edges (since it's a MultiDiGraph, we simplify it or store multiple edges)
        # For route optimization, we'll keep the minimum weight edge if there are duplicates,
        # or just represent them properly. To be robust, let's keep the best edge for each (u, v) pair.
        edge_dict = {} # (u, v) -> minimum weight edge data
        
        for u, v, key, data in self.G.edges(keys=True, data=True):
            distance = float(data.get("length", 0.0))
            travel_time = float(data.get("travel_time", 0.0))
            
            # Extract geometry coordinates
            geometry_coords = []
            if "geometry" in data:
                # Geometry is a shapely LineString
                geometry_coords = list(data["geometry"].coords)
                # OSMnx/shapely coords are (lon, lat) by default, let's convert them to (lat, lon)
                geometry_coords = [(lat, lon) for lon, lat in geometry_coords]
            else:
                # If geometry doesn't exist, we fall back to a straight line between u and v
                u_lat, u_lon = self.nodes[u]["lat"], self.nodes[u]["lon"]
                v_lat, v_lon = self.nodes[v]["lat"], self.nodes[v]["lon"]
                geometry_coords = [(u_lat, u_lon), (v_lat, v_lon)]
                
            edge_obj = {
                "target": v,
                "distance": distance,
                "travel_time": travel_time,
                "geometry": geometry_coords,
                "name": data.get("name", "Unnamed Road")
            }
            
            # Store in edge_dict, prioritizing shorter distance/travel time
            pair = (u, v)
            if pair in edge_dict:
                # Compare by travel_time
                if travel_time < edge_dict[pair]["travel_time"]:
                    edge_dict[pair] = edge_obj
            else:
                edge_dict[pair] = edge_obj
                
        # Populate our custom adjacency list
        for (u, v), edge_obj in edge_dict.items():
            self.adjacency_list[u].append(edge_obj)
            
        logger.info(f"Custom adjacency list compiled. Loaded {len(self.nodes)} vertices.")

    def find_nearest_node(self, lat: float, lon: float) -> int:
        """
        Finds the nearest node in the graph to a given coordinate.
        """
        if self.G is None:
            raise ValueError("Graph has not been loaded yet.")
        # OSMnx takes (X, Y) which is (lon, lat)
        node_id = ox.nearest_nodes(self.G, X=lon, Y=lat)
        return int(node_id)
