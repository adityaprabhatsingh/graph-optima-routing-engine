# GraphOptima: AI-Powered Full-Stack Route Optimization Engine

GraphOptima is a premium, high-performance **full-stack route optimization and pathfinding engine** built from scratch in Python (FastAPI + OSMnx) and React (Vite + Leaflet). The application downloads real OpenStreetMap road networks, compiles them into a custom spatial adjacency list, and runs Dijkstra, A* (using geographic Haversine distance heuristics), and Bellman-Ford algorithms entirely from scratch.

---

## 🏛️ System Architecture

```mermaid
graph TD
    subgraph Frontend [React Frontend - Vite]
        UI[Control Panel Dashboard] --> Map[Leaflet Canvas Map]
        UI --> Sync[Split-Screen comparison]
        UI --> Tooltip[Live Complexity Derivations]
        UI --> Bench[Log-Scale Benchmark Charts]
      style Frontend fill:#1e1b4b,stroke:#312e81,color:#f8fafc
    end

    subgraph Backend [FastAPI Backend]
        API[FastAPI Router /route & /benchmark] --> Engine[Adjacency List Compiler]
        Engine --> Alg[Custom Dijkstra / A* / Bellman-Ford]
        Alg --> OSM[OSMnx Spatial Data Extractor]
        API --> Synth[Synthetic Graph Generator]
      style Backend fill:#0f172a,stroke:#1e293b,color:#f8fafc
    end

    Frontend -- REST POST /route /benchmark --> Backend
    Backend -- JSON Telemetry + Geometries --> Frontend
```

---

## 📈 Algorithmic Complexity Specifications

| Algorithm | Priority Queue | Time Complexity (Worst) | Time Complexity (Best/Avg) | Space Complexity | Why it holds (Derivation Summary) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Dijkstra** | Binary Heap | $\mathcal{O}((V + E) \log V)$ | $\mathcal{O}(V \log V + E)$ | $\mathcal{O}(V + E)$ | $V$ vertices extracted from heap ($\log V$). $E$ edges relaxed, updating keys ($\log V$). Total: $(V + E) \log V$. |
| **A\*** | Binary Heap | $\mathcal{O}((V + E) \log V)$ | $\mathcal{O}(V \log V)$ | $\mathcal{O}(V + E)$ | Worst case is identical to Dijkstra. Average is much smaller due to $h(n)$ (Haversine) guiding search. |
| **Bellman-Ford** | Queue-based | $\mathcal{O}(V \cdot E)$ | $\mathcal{O}(E)$ (early-termination) | $\mathcal{O}(V + E)$ | Relaxes all $E$ edges $V-1$ times. Early-termination halts if no relaxations occur. |

---

## 🚀 Key Engineering Implementations

### 1. Custom Spatial Graphs
We avoid library wrappers for routing. When a city (e.g. "Seattle, WA") is loaded:
*   We fetch coordinates and speed limits using OSMnx.
*   We impute speeds and calculate travel times for each edge.
*   We compile these into a clean python dictionary adjacency list representing dynamic weights (physical distance & travel time) and geometry paths.

### 2. Admissible & Consistent Geographic A* Heuristic
Our A* algorithm implements a custom geographic **Haversine Distance Heuristic** that calculates the great-circle distance between coordinates on the Earth's surface. 
*   To keep the heuristic admissible and consistent when optimizing for **travel time**, we divide the Haversine distance by the theoretical maximum speed limit on the graph ($33.3$ m/s or 120 km/h), ensuring the engine never overestimates travel times.

### 3. Log-Scale Benchmarking & Synthetic Spatial Graphs
To perform robust asymptotic analysis:
*   We generate connected spatial synthetic graphs by first creating a Spanning Tree to guarantee connectivity, then adding edges between close nodes to achieve realistic average degrees.
*   We benchmark Dijkstra, A*, and Bellman-Ford over 50 iterations on sizes $V \in \{100, 500, 1000, 5000, 10000\}$.
*   We auto-generate CSV data, a visual log-log scale chart with error bars, and compile a direct markdown complexity report.

---

## 📂 Repository Structure

```text
resume-project-2/
├── backend/
│   ├── app/
│   │   ├── main.py                # FastAPI endpoints (/route, /benchmark, /initialize)
│   │   ├── routing/
│   │   │   ├── graph.py          # OSMnx loaders & custom Adjacency List
│   │   │   └── algorithms.py     # Custom Dijkstra, A*, Bellman-Ford from scratch
│   │   └── benchmarking/
│   │       ├── engine.py         # Synthetic generators & benchmarks
│   │       └── run_benchmarks.py # Standalone runner, matplotlib, report writer
│   ├── requirements.txt
│   └── run.py                    # Server runner
├── frontend/
│   ├── src/
│   │   ├── App.jsx                # Splendid visualizer and state control
│   │   ├── index.css              # Cyberpunk neon glassmorphic theme
│   │   └── main.jsx
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
└── README.md
```

---

## 🛠️ Step-by-Step Setup Guide

### 1. Run the Python Backend
Ensure you have Python 3.10+ installed.

```bash
# Navigate to the backend directory
cd backend

# Create a virtual environment
python3 -m venv .venv
source .venv/bin/activate

# Install all dependencies
pip install -r requirements.txt

# Run the asymptotic benchmarking script to precompute all data
python app/benchmarking/run_benchmarks.py

# Launch the FastAPI server
python run.py
```

The backend server will launch at `http://localhost:8000`.

### 2. Run the React Frontend
Ensure you have Node.js 18+ installed.

```bash
# Navigate to the frontend directory
cd ../frontend

# Install frontend dependencies
npm install

# Start the Vite development server
npm run dev
```

The frontend application will launch at `http://localhost:5173`. Open it in your browser to experience the optimal pathfinding visualizations!

---

## 🎓 Learning Curriculum Insights

During development, we explored:
1.  **Priority Queue Mechanics**: Implementing binary min-heaps in Python using `heapq` to achieve logarithmic edge adjustments.
2.  **Dynamic Programming & Cycle Validation**: Building Bellman-Ford's edge relaxation array and checking for negative weight cycle detections in spatial road networks.
3.  **Client-Side Frame Animations**: Intercepting pathfinding step logs to draw active wavefronts dynamically inside a canvas-accelerated Leaflet layer at 60 FPS.
