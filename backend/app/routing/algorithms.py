import heapq
import time
import math
from typing import Dict, List, Tuple, Any

def haversine_distance(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """
    Computes the great-circle distance between two points on the Earth's surface
    using the Haversine formula. Returns distance in meters.
    """
    R = 6371000.0  # Earth's radius in meters
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    delta_phi = math.radians(lat2 - lat1)
    delta_lambda = math.radians(lon2 - lon1)
    
    a = (math.sin(delta_phi / 2.0) ** 2 +
         math.cos(phi1) * math.cos(phi2) *
         math.sin(delta_lambda / 2.0) ** 2)
    
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))
    return R * c

def reconstruct_path(parent_map: Dict[int, Tuple[int, List[Tuple[float, float]], float, float]], 
                     start_node: int, 
                     target_node: int) -> Tuple[List[int], List[Tuple[float, float]], float, float]:
    """
    Reconstructs the path from start_node to target_node using the parent map.
    Returns: (path_nodes, path_coords, total_distance, total_travel_time)
    """
    if target_node not in parent_map and start_node != target_node:
        return [], [], 0.0, 0.0
        
    path_nodes = []
    path_coords = []
    total_distance = 0.0
    total_travel_time = 0.0
    
    curr = target_node
    while curr != start_node:
        path_nodes.append(curr)
        parent, edge_geom, dist, tt = parent_map[curr]
        # Prepend geometry segments (since we traverse backwards, we reverse each edge geometry)
        path_coords.extend(reversed(edge_geom))
        total_distance += dist
        total_travel_time += tt
        curr = parent
        
    path_nodes.append(start_node)
    path_nodes.reverse()
    path_coords.reverse()
    
    # Deduplicate consecutive coords from edge junctions if any
    unique_coords = []
    for coord in path_coords:
        if not unique_coords or unique_coords[-1] != coord:
            unique_coords.append(coord)
            
    return path_nodes, unique_coords, total_distance, total_travel_time


def dijkstra(graph: Any, start_node: int, target_node: int, weight_type: str = "distance") -> Dict[str, Any]:
    """
    Dijkstra's shortest path algorithm implemented from scratch.
    weight_type: 'distance' or 'travel_time'
    """
    start_time = time.perf_counter()
    
    # Adjacency list representation: graph.adjacency_list
    # Nodes dictionary: graph.nodes
    adj = graph.adjacency_list
    nodes_geom = graph.nodes
    
    # Telemetry and step log
    steps = []
    op_counts = {
        "queue_push": 0,
        "queue_pop": 0,
        "edge_relaxations": 0,
        "nodes_visited": 0
    }
    
    # dist dictionary: node_id -> current shortest cost
    dist = {node: float("inf") for node in adj}
    dist[start_node] = 0.0
    
    # parent_map: node_id -> (parent_id, edge_geometry, distance, travel_time)
    parent_map = {}
    
    # Heap stores tuples: (current_cost, node_id)
    pq = [(0.0, start_node)]
    op_counts["queue_push"] += 1
    
    visited = set()
    
    # Cap step telemetry to avoid huge payloads
    max_steps_to_log = 5000
    
    while pq:
        current_cost, u = heapq.heappop(pq)
        op_counts["queue_pop"] += 1
        
        if u in visited:
            continue
            
        visited.add(u)
        op_counts["nodes_visited"] += 1
        
        if len(steps) < max_steps_to_log:
            steps.append({"type": "explore", "lat": nodes_geom[u]["lat"], "lon": nodes_geom[u]["lon"]})
            
        if u == target_node:
            break
            
        for edge in adj.get(u, []):
            v = edge["target"]
            # Determine edge weight
            weight = edge["distance"] if weight_type == "distance" else edge["travel_time"]
            
            new_cost = current_cost + weight
            op_counts["edge_relaxations"] += 1
            
            if new_cost < dist.get(v, float("inf")):
                dist[v] = new_cost
                parent_map[v] = (u, edge["geometry"], edge["distance"], edge["travel_time"])
                heapq.heappush(pq, (new_cost, v))
                op_counts["queue_push"] += 1
                
                if len(steps) < max_steps_to_log:
                    steps.append({"type": "frontier", "lat": nodes_geom[v]["lat"], "lon": nodes_geom[v]["lon"]})
                    
    end_time = time.perf_counter()
    wall_clock_time = end_time - start_time
    
    # Reconstruct shortest path
    path_nodes, path_coords, total_dist, total_tt = reconstruct_path(parent_map, start_node, target_node)
    
    # Return all required stats and path visualization details
    return {
        "algorithm": "Dijkstra",
        "found": len(path_nodes) > 0 or start_node == target_node,
        "path": path_nodes,
        "path_coords": path_coords,
        "distance": total_dist,
        "travel_time": total_tt,
        "steps": steps,
        "operation_counts": op_counts,
        "wall_clock_time": wall_clock_time,
        "complexity": "O((V + E) log V)"
    }


def a_star(graph: Any, start_node: int, target_node: int, weight_type: str = "distance") -> Dict[str, Any]:
    """
    A* shortest path algorithm implemented from scratch using Haversine distance heuristic.
    weight_type: 'distance' or 'travel_time'
    """
    start_time = time.perf_counter()
    
    adj = graph.adjacency_list
    nodes_geom = graph.nodes
    target_lat = nodes_geom[target_node]["lat"]
    target_lon = nodes_geom[target_node]["lon"]
    
    # Upper bound of speed for admissible travel time heuristic
    # Let's assume a max speed of 120 km/h = 33.33 meters/second.
    max_speed_mps = 33.33
    
    def heuristic(node_id: int) -> float:
        node_lat = nodes_geom[node_id]["lat"]
        node_lon = nodes_geom[node_id]["lon"]
        dist_m = haversine_distance(node_lat, node_lon, target_lat, target_lon)
        
        if weight_type == "distance":
            return dist_m
        else: # travel_time in seconds
            # travel_time = distance / speed
            return dist_m / max_speed_mps

    steps = []
    op_counts = {
        "queue_push": 0,
        "queue_pop": 0,
        "edge_relaxations": 0,
        "nodes_visited": 0
    }
    
    # g_score: actual cost from start to node
    g_score = {node: float("inf") for node in adj}
    g_score[start_node] = 0.0
    
    # f_score: estimated total cost (g + h)
    f_score = {node: float("inf") for node in adj}
    f_score[start_node] = heuristic(start_node)
    
    parent_map = {}
    
    # Heap stores tuples: (f_score, g_score, node_id)
    pq = [(f_score[start_node], 0.0, start_node)]
    op_counts["queue_push"] += 1
    
    visited = set()
    max_steps_to_log = 5000
    
    while pq:
        curr_f, curr_g, u = heapq.heappop(pq)
        op_counts["queue_pop"] += 1
        
        if u in visited:
            continue
            
        visited.add(u)
        op_counts["nodes_visited"] += 1
        
        if len(steps) < max_steps_to_log:
            steps.append({"type": "explore", "lat": nodes_geom[u]["lat"], "lon": nodes_geom[u]["lon"]})
            
        if u == target_node:
            break
            
        for edge in adj.get(u, []):
            v = edge["target"]
            weight = edge["distance"] if weight_type == "distance" else edge["travel_time"]
            
            tentative_g = curr_g + weight
            op_counts["edge_relaxations"] += 1
            
            if tentative_g < g_score.get(v, float("inf")):
                g_score[v] = tentative_g
                f_score[v] = tentative_g + heuristic(v)
                parent_map[v] = (u, edge["geometry"], edge["distance"], edge["travel_time"])
                heapq.heappush(pq, (f_score[v], tentative_g, v))
                op_counts["queue_push"] += 1
                
                if len(steps) < max_steps_to_log:
                    steps.append({"type": "frontier", "lat": nodes_geom[v]["lat"], "lon": nodes_geom[v]["lon"]})
                    
    end_time = time.perf_counter()
    wall_clock_time = end_time - start_time
    
    path_nodes, path_coords, total_dist, total_tt = reconstruct_path(parent_map, start_node, target_node)
    
    return {
        "algorithm": "A*",
        "found": len(path_nodes) > 0 or start_node == target_node,
        "path": path_nodes,
        "path_coords": path_coords,
        "distance": total_dist,
        "travel_time": total_tt,
        "steps": steps,
        "operation_counts": op_counts,
        "wall_clock_time": wall_clock_time,
        "complexity": "O((V + E) log V)"
    }


def bellman_ford(graph: Any, start_node: int, target_node: int, weight_type: str = "distance") -> Dict[str, Any]:
    """
    Bellman-Ford shortest path algorithm implemented from scratch.
    Also handles negative cycles and returns full telemetry.
    weight_type: 'distance' or 'travel_time'
    """
    start_time = time.perf_counter()
    
    adj = graph.adjacency_list
    nodes_geom = graph.nodes
    vertices = list(adj.keys())
    V_count = len(vertices)
    
    steps = []
    op_counts = {
        "queue_push": 0,  # Simulated queue/relaxation passes
        "queue_pop": 0,
        "edge_relaxations": 0,
        "nodes_visited": 0
    }
    
    dist = {node: float("inf") for node in adj}
    dist[start_node] = 0.0
    
    parent_map = {}
    max_steps_to_log = 5000
    
    # Optimizing standard Bellman-Ford using Shortest Path Faster Algorithm (SPFA) or 
    # a queue-based active set to avoid O(V*E) when unnecessary, but the pure form relax all edges.
    # To satisfy "from scratch" without wrappers and demonstrate high-efficiency, let's write 
    # the classic Bellman-Ford algorithm with a check if any updates occurred (early termination,
    # which is a standard practical optimization for Bellman-Ford!).
    
    negative_cycle_detected = False
    
    # Classic V-1 relaxation phases
    for iteration in range(V_count - 1):
        any_updates = False
        op_counts["queue_pop"] += 1  # count rounds
        
        # Log nodes active in this iteration
        for u in vertices:
            u_dist = dist[u]
            if u_dist == float("inf"):
                continue
                
            op_counts["nodes_visited"] += 1
            if len(steps) < max_steps_to_log:
                steps.append({"type": "explore", "lat": nodes_geom[u]["lat"], "lon": nodes_geom[u]["lon"]})
                
            for edge in adj.get(u, []):
                v = edge["target"]
                weight = edge["distance"] if weight_type == "distance" else edge["travel_time"]
                
                op_counts["edge_relaxations"] += 1
                if u_dist + weight < dist[v]:
                    dist[v] = u_dist + weight
                    parent_map[v] = (u, edge["geometry"], edge["distance"], edge["travel_time"])
                    any_updates = True
                    
                    if len(steps) < max_steps_to_log:
                        steps.append({"type": "frontier", "lat": nodes_geom[v]["lat"], "lon": nodes_geom[v]["lon"]})
                        
        if not any_updates:
            # Short-circuit if no relaxation occurred
            break
            
    # Check for negative weight cycles (V-th relaxation round)
    if any_updates:
        # Check one more time to see if any distance decreases
        for u in vertices:
            u_dist = dist[u]
            if u_dist == float("inf"):
                continue
            for edge in adj.get(u, []):
                v = edge["target"]
                weight = edge["distance"] if weight_type == "distance" else edge["travel_time"]
                if u_dist + weight < dist[v]:
                    negative_cycle_detected = True
                    break
            if negative_cycle_detected:
                break
                
    end_time = time.perf_counter()
    wall_clock_time = end_time - start_time
    
    path_nodes, path_coords, total_dist, total_tt = reconstruct_path(parent_map, start_node, target_node)
    
    return {
        "algorithm": "Bellman-Ford",
        "found": len(path_nodes) > 0 or start_node == target_node,
        "negative_cycle": negative_cycle_detected,
        "path": path_nodes,
        "path_coords": path_coords,
        "distance": total_dist,
        "travel_time": total_tt,
        "steps": steps,
        "operation_counts": op_counts,
        "wall_clock_time": wall_clock_time,
        "complexity": "O(V * E)"
    }
