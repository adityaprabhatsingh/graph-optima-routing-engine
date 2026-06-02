import React, { useState, useEffect, useRef } from 'react';
import { 
  MapContainer, 
  TileLayer, 
  Marker, 
  Popup, 
  Polyline, 
  CircleMarker,
  useMapEvents,
  useMap
} from 'react-leaflet';
import L from 'leaflet';
import { 
  Play, 
  Pause, 
  RotateCcw, 
  Activity, 
  TrendingUp, 
  Sliders, 
  Award, 
  Info, 
  FileText, 
  Download, 
  Zap, 
  MapPin, 
  Search,
  Sparkles,
  Layers,
  Columns
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ResponsiveContainer 
} from 'recharts';

import 'leaflet/dist/leaflet.css';

// Fix default Leaflet icon paths in React
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

// Custom stunning map markers
const createCustomMarker = (color, text) => L.divIcon({
  html: `<div class="relative flex items-center justify-center w-8 h-8 rounded-full border-2 border-white shadow-lg animate-pulse" style="background-color: ${color};">
           <span class="text-white text-xs font-bold">${text}</span>
           <div class="absolute -bottom-1 w-2 h-2 rotate-45" style="background-color: ${color};"></div>
         </div>`,
  className: 'custom-div-icon',
  iconSize: [32, 32],
  iconAnchor: [16, 32],
});

const startIcon = createCustomMarker('#3b82f6', 'S'); // Blue for Start
const endIcon = createCustomMarker('#ef4444', 'E');   // Red for End

const API_BASE = 'http://localhost:8000';

const COMPLEXITY_INFO = {
  "Dijkstra": {
    notation: "O((V + E) log V)",
    title: "Dijkstra's Shortest Path Complexity",
    derivation: "Uses a min-heap priority queue. Nodes are extracted once: O(V log V). Edges are relaxed, triggering key updates in the heap: O(E log V). Combined: O((V + E) log V). Space: O(V + E) to store adjacency lists and distances.",
    math: "(V + E) \\log V"
  },
  "A*": {
    notation: "O((V + E) log V)",
    title: "A* Pathfinding Complexity",
    derivation: "Maintains O((V + E) log V) worst-case (equivalent to Dijkstra when heuristic is uninformative). On average, using the Geographic Haversine Heuristic guides the exploration wavefront directly towards the target, limiting node explorations to approximately O(V log V) on spatial road networks.",
    math: "g(n) + h(n)"
  },
  "Bellman-Ford": {
    notation: "O(V * E)",
    title: "Bellman-Ford Complexity",
    derivation: "Relaxes all E edges V-1 times to guarantee shortest path propagation across the network, yielding O(V * E) operations. Our custom implementation features an early-termination check if no relaxations occur, reducing best-case scaling on spatial networks to O(E).",
    math: "(V - 1) \\cdot E"
  }
};

// Map click event interceptor
function MapClickHandler({ onClick }) {
  useMapEvents({
    click(e) {
      onClick(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

// Controller to auto-center map bounds when initialized
function ChangeMapView({ bbox }) {
  const map = useMap();
  useEffect(() => {
    if (bbox && bbox.min_lat) {
      map.fitBounds([
        [bbox.min_lat, bbox.min_lon],
        [bbox.max_lat, bbox.max_lon]
      ]);
    }
  }, [bbox, map]);
  return null;
}

// Controller to force Leaflet viewport size recalculation on dynamic viewport layout shifts
function InvalidateMapSize({ trigger }) {
  const map = useMap();
  useEffect(() => {
    map.invalidateSize();
    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 200);
    return () => clearTimeout(timer);
  }, [map, trigger]);
  return null;
}

export default function App() {
  // App Config States
  const [placeName, setPlaceName] = useState('Connaught Place, New Delhi, India');
  const [isInitializing, setIsInitializing] = useState(false);
  const [isInitialized, setIsInitialized] = useState(false);
  const [graphMeta, setGraphMeta] = useState(null);
  
  // Routing Target States
  const [startPoint, setStartPoint] = useState(null); // {lat, lon}
  const [endPoint, setEndPoint] = useState(null);     // {lat, lon}
  const [settingEndpoint, setSettingEndpoint] = useState('start'); // 'start' or 'end'
  const [activeAlgorithm, setActiveAlgorithm] = useState('A*'); // Dijkstra, A*, Bellman-Ford, Compare
  const [weightType, setWeightType] = useState('distance');     // distance, travel_time
  const [isCalculating, setIsCalculating] = useState(false);
  
  // Animation Playback Configs
  const [animationSpeed, setAnimationSpeed] = useState(25); // Step interval in ms
  const [batchSize, setBatchSize] = useState(5);           // Nodes to animate per frame
  const [isPlaying, setIsPlaying] = useState(false);
  
  // Route Data Cache
  const [routeData, setRouteData] = useState(null);
  
  // Animation Telemetry States
  const [exploredLeft, setExploredLeft] = useState([]);
  const [frontierLeft, setFrontierLeft] = useState([]);
  const [exploredRight, setExploredRight] = useState([]);
  const [frontierRight, setFrontierRight] = useState([]);
  const [finalPathLeft, setFinalPathLeft] = useState([]);
  const [finalPathRight, setFinalPathRight] = useState([]);
  
  const [animIndexLeft, setAnimIndexLeft] = useState(0);
  const [animIndexRight, setAnimIndexRight] = useState(0);
  const [leftFinished, setLeftFinished] = useState(false);
  const [rightFinished, setRightFinished] = useState(false);
  
  // Live Benchmarking charts state
  const [benchmarkData, setBenchmarkData] = useState([]);
  const [showBenchmark, setShowBenchmark] = useState(false);
  const [loadingBenchmark, setLoadingBenchmark] = useState(false);

  // References for map components to sync bounds
  const mapRefLeft = useRef(null);
  const mapRefRight = useRef(null);

  // Fetch benchmark data on boot
  useEffect(() => {
    fetchBenchmarks();
  }, []);

  const fetchBenchmarks = async () => {
    try {
      const res = await fetch(`${API_BASE}/benchmark`);
      const data = await res.json();
      if (data && data.data) {
        setBenchmarkData(data.data);
      }
    } catch (err) {
      console.error("Failed to fetch benchmarks:", err);
    }
  };

  const handleInitializeMap = async () => {
    if (!placeName) return;
    setIsInitializing(true);
    try {
      const res = await fetch(`${API_BASE}/initialize`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ place_name: placeName })
      });
      const data = await res.json();
      if (res.ok && data.status === 'success') {
        setGraphMeta(data);
        setIsInitialized(true);
        // Reset old points
        setStartPoint(null);
        setEndPoint(null);
        resetAnimation();
        setRouteData(null);
      } else {
        alert(data.detail || "Initialization failed");
      }
    } catch (err) {
      alert("Failed to connect to backend routing engine. Check if FastAPI is running!");
    } finally {
      setIsInitializing(false);
    }
  };

  const resetAnimation = () => {
    setIsPlaying(false);
    setExploredLeft([]);
    setFrontierLeft([]);
    setExploredRight([]);
    setFrontierRight([]);
    setFinalPathLeft([]);
    setFinalPathRight([]);
    setAnimIndexLeft(0);
    setAnimIndexRight(0);
    setLeftFinished(false);
    setRightFinished(false);
  };

  const handleMapClick = (lat, lon) => {
    if (settingEndpoint === 'start') {
      setStartPoint({ lat, lon });
      setSettingEndpoint('end');
    } else {
      setEndPoint({ lat, lon });
      setSettingEndpoint('start');
    }
    resetAnimation();
    setRouteData(null);
  };

  const handleRunRouting = async () => {
    if (!startPoint || !endPoint) {
      alert("Please select both a Start and an End point on the map first!");
      return;
    }
    setIsCalculating(true);
    resetAnimation();
    
    try {
      const res = await fetch(`${API_BASE}/route`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          place_name: placeName,
          start_lat: startPoint.lat,
          start_lon: startPoint.lon,
          end_lat: endPoint.lat,
          end_lon: endPoint.lon,
          algorithm: activeAlgorithm,
          weight_type: weightType
        })
      });
      const data = await res.json();
      
      if (!res.ok) {
        alert(data.detail || "Error calculating route");
        setIsCalculating(false);
        return;
      }

      setRouteData(data);
      setIsCalculating(false);
      setIsPlaying(true); // Trigger animation!
    } catch (err) {
      alert("Error contacting the routing server.");
      setIsCalculating(false);
    }
  };

  // Playback Animation Loop
  useEffect(() => {
    if (!isPlaying || !routeData) return;

    const leftSource = activeAlgorithm === "Compare" ? routeData["Dijkstra"] : routeData["single"];
    const rightSource = activeAlgorithm === "Compare" ? routeData["A*"] : null;

    let timer;

    const animateStep = () => {
      // 1. Animate Left Side (Dijkstra or Single algorithm)
      if (leftSource && leftSource.steps && !leftFinished) {
        const nextIndex = Math.min(animIndexLeft + batchSize, leftSource.steps.length);
        const stepsChunk = leftSource.steps.slice(animIndexLeft, nextIndex);
        
        if (stepsChunk.length > 0) {
          const exploredUpdates = [...exploredLeft];
          const frontierUpdates = [...frontierLeft];
          
          stepsChunk.forEach(step => {
            if (step.type === 'explore') {
              exploredUpdates.push([step.lat, step.lon]);
            } else if (step.type === 'frontier') {
              frontierUpdates.push([step.lat, step.lon]);
            }
          });

          setExploredLeft(exploredUpdates);
          setFrontierLeft(frontierUpdates);
          setAnimIndexLeft(nextIndex);
          if (nextIndex >= leftSource.steps.length) {
            setLeftFinished(true);
            setFinalPathLeft(leftSource.path_coords);
            if (!rightSource) {
              setIsPlaying(false);
              triggerConfetti();
            }
          }
        } else {
          setLeftFinished(true);
          setFinalPathLeft(leftSource.path_coords);
          if (!rightSource) {
            setIsPlaying(false);
            triggerConfetti();
          }
        }
      }

      // 2. Animate Right Side (A* in Compare Mode)
      if (rightSource && rightSource.steps && !rightFinished) {
        const nextIndex = Math.min(animIndexRight + batchSize, rightSource.steps.length);
        const stepsChunk = rightSource.steps.slice(animIndexRight, nextIndex);
        
        if (stepsChunk.length > 0) {
          const exploredUpdates = [...exploredRight];
          const frontierUpdates = [...frontierRight];
          
          stepsChunk.forEach(step => {
            if (step.type === 'explore') {
              exploredUpdates.push([step.lat, step.lon]);
            } else if (step.type === 'frontier') {
              frontierUpdates.push([step.lat, step.lon]);
            }
          });

          setExploredRight(exploredUpdates);
          setFrontierRight(frontierUpdates);
          setAnimIndexRight(nextIndex);
          if (nextIndex >= rightSource.steps.length) {
            setRightFinished(true);
            setFinalPathRight(rightSource.path_coords);
          }
        } else {
          setRightFinished(true);
          setFinalPathRight(rightSource.path_coords);
        }
      }

      // Check if both finished in Compare Mode
      if (activeAlgorithm === "Compare" && leftFinished && rightFinished) {
        setIsPlaying(false);
        triggerConfetti();
      }
    };

    timer = setTimeout(animateStep, animationSpeed);
    return () => clearTimeout(timer);
  }, [
    isPlaying, 
    routeData, 
    animIndexLeft, 
    animIndexRight, 
    leftFinished, 
    rightFinished, 
    animationSpeed, 
    batchSize,
    activeAlgorithm
  ]);

  // If user hits pause, stop the loop
  const handleTogglePlay = () => {
    setIsPlaying(!isPlaying);
  };

  const triggerConfetti = () => {
    confetti({
      particleCount: 150,
      spread: 70,
      origin: { y: 0.6 },
      colors: ['#3b82f6', '#10b981', '#fbbf24']
    });
  };

  // Compute Live Telemetry Stats based on current animation frame
  const getLiveStats = (source, index, isLeft) => {
    if (!source) return null;
    const totalSteps = source.steps ? source.steps.length : 0;
    const progress = totalSteps > 0 ? Math.min(100, Math.round((index / totalSteps) * 100)) : 0;
    
    // Linearly interpolate explored nodes and operations for animation realism
    const fraction = totalSteps > 0 ? index / totalSteps : 1.0;
    const rawOps = source.operation_counts || { queue_push: 0, queue_pop: 0, edge_relaxations: 0, nodes_visited: 0 };
    
    return {
      name: source.algorithm,
      progress,
      nodesExplored: Math.round((rawOps.nodes_visited || 0) * fraction),
      relaxations: Math.round((rawOps.edge_relaxations || 0) * fraction),
      queuePushes: Math.round((rawOps.queue_push || 0) * fraction),
      wallClock: (source.wall_clock_time * 1000).toFixed(2),
      distance: (source.distance / 1000).toFixed(2), // km
      travelTime: (source.travel_time / 60).toFixed(1), // min
      complexity: source.complexity,
      found: source.found
    };
  };

  const leftStats = routeData ? getLiveStats(
    activeAlgorithm === "Compare" ? routeData["Dijkstra"] : routeData["single"],
    animIndexLeft,
    true
  ) : null;

  const rightStats = routeData && activeAlgorithm === "Compare" ? getLiveStats(
    routeData["A*"],
    animIndexRight,
    false
  ) : null;

  // Evaluate the Compare Winner
  const getWinner = () => {
    if (!leftFinished || !rightFinished || !leftStats || !rightStats) return null;
    const leftTime = parseFloat(leftStats.wallClock);
    const rightTime = parseFloat(rightStats.wallClock);
    
    if (rightTime < leftTime) {
      const diffPercent = Math.round(((leftTime - rightTime) / leftTime) * 100);
      const nodesSaved = leftStats.nodesExplored - rightStats.nodesExplored;
      const nodesPercent = Math.round((nodesSaved / leftStats.nodesExplored) * 100);
      return {
        name: "A*",
        reason: `A* found the shortest path ${diffPercent}% faster than Dijkstra and explored ${nodesPercent}% fewer nodes!`,
        badgeColor: "#10b981"
      };
    } else {
      const diffPercent = Math.round(((rightTime - leftTime) / rightTime) * 100);
      return {
        name: "Dijkstra",
        reason: `Dijkstra completed ${diffPercent}% faster due to cache consistency.`,
        badgeColor: "#fbbf24"
      };
    }
  };

  const winner = getWinner();

  // Recharts styling for log-scale
  const chartFormatter = (value) => `${value.toFixed(2)} ms`;

  return (
    <div className="dashboard-grid text-slate-100 font-sans">
      
      {/* 1. LEFT CONTROL PANEL (GLASSMORPHIC SIDEBAR) */}
      <div className="flex flex-col h-full border-r border-slate-800 bg-slate-950 overflow-y-auto p-5 z-[1000] shadow-2xl">
        <div className="flex items-center space-x-2.5 mb-6">
          <div className="p-2 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-400">
            <Activity className="w-6 h-6 animate-pulse" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-white flex items-center gap-1.5">
              GraphOptima <span className="text-xs px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300 font-medium">v1.0</span>
            </h1>
            <p className="text-xs text-slate-400">Route Optimization Engine</p>
          </div>
        </div>

        {/* Dynamic map initializer */}
        <div className="glass-panel p-4 mb-5 flex flex-col space-y-3">
          <h2 className="text-sm font-semibold text-slate-300 flex items-center gap-2">
            <Layers className="w-4 h-4 text-blue-400" /> Map Geographic Scope
          </h2>
          <div className="relative">
            <input 
              type="text" 
              value={placeName}
              onChange={(e) => setPlaceName(e.target.value)}
              placeholder="e.g. Connaught Place, New Delhi"
              className="w-full text-sm pl-9 pr-4 py-2 rounded-lg bg-slate-900 border border-slate-800 focus:outline-none focus:border-blue-500 transition"
              disabled={isInitializing}
            />
            <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-500" />
          </div>
          <button 
            onClick={handleInitializeMap}
            disabled={isInitializing}
            className="w-full text-sm font-medium py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:bg-blue-800 flex items-center justify-center gap-2 transition"
          >
            {isInitializing ? (
              <span className="flex items-center gap-1.5">
                <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                Synthesizing Adjacencies...
              </span>
            ) : (
              <>
                <Sparkles className="w-4 h-4 text-blue-200" />
                Initialize Spatial Graph
              </>
            )}
          </button>
          {graphMeta && (
            <div className="flex justify-between items-center text-[11px] text-slate-400 border-t border-slate-900 pt-2.5 mt-1">
              <span>Nodes: <strong className="text-slate-200">{graphMeta.nodes_count.toLocaleString()}</strong></span>
              <span>Edges: <strong className="text-slate-200">{graphMeta.edges_count.toLocaleString()}</strong></span>
            </div>
          )}
        </div>

        {/* Route optimization controller */}
        <div className="glass-panel p-4 mb-5 flex flex-col space-y-4">
          <h2 className="text-sm font-semibold text-slate-300 flex items-center gap-2">
            <Sliders className="w-4 h-4 text-blue-400" /> Optimization Config
          </h2>

          {/* Algorithm selector */}
          <div className="flex flex-col space-y-1.5">
            <label className="text-[11px] text-slate-400 font-medium">Core Algorithm</label>
            <div className="grid grid-cols-2 gap-1.5">
              {['Dijkstra', 'A*', 'Bellman-Ford', 'Compare'].map((algo) => (
                <button
                  key={algo}
                  onClick={() => {
                    setActiveAlgorithm(algo);
                    resetAnimation();
                    setRouteData(null);
                  }}
                  disabled={!isInitialized || (algo === 'Bellman-Ford' && graphMeta?.nodes_count > 3500)}
                  className={`text-[11px] font-medium py-1.5 px-2 rounded-lg transition-all text-center ${
                    activeAlgorithm === algo 
                      ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/20' 
                      : 'bg-slate-900 hover:bg-slate-850 text-slate-400 border border-slate-800'
                  } disabled:opacity-40`}
                  title={algo === 'Bellman-Ford' && graphMeta?.nodes_count > 3500 ? "Graph is too large for real-time Bellman-Ford" : ""}
                >
                  {algo}
                </button>
              ))}
            </div>
          </div>

          {/* Edge weighting metric */}
          <div className="flex flex-col space-y-1.5">
            <label className="text-[11px] text-slate-400 font-medium">Edge Optimization Weight</label>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                onClick={() => { setWeightType('distance'); resetAnimation(); setRouteData(null); }}
                disabled={!isInitialized}
                className={`text-[11px] font-medium py-1.5 rounded-lg border transition ${
                  weightType === 'distance' 
                    ? 'bg-slate-800 border-blue-500/50 text-blue-400' 
                    : 'bg-slate-900 border-slate-850 text-slate-400'
                }`}
              >
                Physical Distance
              </button>
              <button
                onClick={() => { setWeightType('travel_time'); resetAnimation(); setRouteData(null); }}
                disabled={!isInitialized}
                className={`text-[11px] font-medium py-1.5 rounded-lg border transition ${
                  weightType === 'travel_time' 
                    ? 'bg-slate-800 border-blue-500/50 text-blue-400' 
                    : 'bg-slate-900 border-slate-850 text-slate-400'
                }`}
              >
                Travel Time (Speed)
              </button>
            </div>
          </div>

          {/* Coordinate targets setter */}
          <div className="flex flex-col space-y-2 pt-2 border-t border-slate-900">
            <div className="flex justify-between items-center text-xs">
              <span className="text-slate-400 font-medium">Target Coordinate Nodes</span>
              <button 
                onClick={() => setSettingEndpoint(settingEndpoint === 'start' ? 'end' : 'start')}
                className="text-blue-400 font-bold hover:underline flex items-center gap-1"
                disabled={!isInitialized}
              >
                Set {settingEndpoint === 'start' ? 'Start' : 'End'}
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div className={`p-2 rounded-lg border ${startPoint ? 'border-blue-500/30 bg-blue-500/5' : 'border-slate-850 bg-slate-900'} flex items-center justify-between`}>
                <span className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5 text-blue-500" /> Start</span>
                <span className="text-slate-400">{startPoint ? "Defined" : "Click Map"}</span>
              </div>
              <div className={`p-2 rounded-lg border ${endPoint ? 'border-red-500/30 bg-red-500/5' : 'border-slate-850 bg-slate-900'} flex items-center justify-between`}>
                <span className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5 text-red-500" /> Target</span>
                <span className="text-slate-400">{endPoint ? "Defined" : "Click Map"}</span>
              </div>
            </div>
          </div>

          {/* Run routing calculation trigger */}
          <button
            onClick={handleRunRouting}
            disabled={!isInitialized || !startPoint || !endPoint || isCalculating}
            className="w-full text-sm font-semibold py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white disabled:bg-slate-850 disabled:text-slate-500 shadow-lg shadow-emerald-600/10 flex items-center justify-center gap-1.5 transition"
          >
            {isCalculating ? (
              <span className="flex items-center gap-1.5">
                <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                Evaluating Dijkstra/A* Heuristics...
              </span>
            ) : (
              <>
                <Zap className="w-4 h-4 text-emerald-250 animate-pulse" />
                Find Optimal Routing
              </>
            )}
          </button>
        </div>

        {/* Telemetry playback slider */}
        {routeData && (
          <div className="glass-panel p-4 mb-5 flex flex-col space-y-3">
            <h2 className="text-sm font-semibold text-slate-300 flex items-center gap-2">
              <Sliders className="w-4 h-4 text-blue-400" /> Telemetry Playback
            </h2>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <button 
                  onClick={handleTogglePlay}
                  className="p-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white transition"
                >
                  {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                </button>
                <button 
                  onClick={resetAnimation}
                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 transition"
                  title="Reset Exploration Wavefront"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>
              <span className="text-xs text-slate-400">
                {activeAlgorithm === "Compare" 
                  ? `Dijkstra: ${leftStats?.progress}%, A*: ${rightStats?.progress}%` 
                  : `Wavefront: ${leftStats?.progress}%`}
              </span>
            </div>
            
            <div className="flex flex-col space-y-1">
              <div className="flex justify-between text-[10px] text-slate-500">
                <span>Speed Step Interval</span>
                <span>{animationSpeed}ms</span>
              </div>
              <input 
                type="range"
                min="1"
                max="100"
                value={animationSpeed}
                onChange={(e) => setAnimationSpeed(Number(e.target.value))}
                className="w-full accent-blue-500 h-1 bg-slate-800 rounded-lg cursor-pointer"
              />
            </div>

            <div className="flex flex-col space-y-1">
              <div className="flex justify-between text-[10px] text-slate-500">
                <span>Batch Resolution (step size)</span>
                <span>{batchSize} nodes/frame</span>
              </div>
              <input 
                type="range"
                min="1"
                max="50"
                value={batchSize}
                onChange={(e) => setBatchSize(Number(e.target.value))}
                className="w-full accent-blue-500 h-1 bg-slate-800 rounded-lg cursor-pointer"
              />
            </div>
          </div>
        )}

        {/* Global actions (Benchmarking & CSV) */}
        <div className="mt-auto pt-4 border-t border-slate-900 flex flex-col space-y-2">
          <button 
            onClick={() => setShowBenchmark(!showBenchmark)}
            className="w-full text-xs font-semibold py-2 rounded-lg bg-slate-900 border border-slate-800 hover:bg-slate-850 flex items-center justify-center gap-1.5 transition text-blue-400"
          >
            <TrendingUp className="w-4 h-4" />
            {showBenchmark ? "View Geographic Map" : "Open Complexity Benchmarks"}
          </button>
          
          <div className="grid grid-cols-2 gap-2 text-[10px] text-slate-400 font-medium">
            <a 
              href={`${API_BASE}/benchmark/csv`}
              download
              className="py-1.5 px-2 rounded-lg bg-slate-950 border border-slate-850 hover:bg-slate-900 hover:border-slate-800 flex items-center justify-center gap-1 transition"
            >
              <Download className="w-3.5 h-3.5" /> CSV Metrics
            </a>
            <a 
              href={`${API_BASE}/benchmark/report`}
              download
              className="py-1.5 px-2 rounded-lg bg-slate-950 border border-slate-850 hover:bg-slate-900 hover:border-slate-800 flex items-center justify-center gap-1 transition"
            >
              <FileText className="w-3.5 h-3.5" /> CS Report
            </a>
          </div>
        </div>
      </div>

      {/* 2. RIGHT WORKSPACE (MAP / SPLIT SCREEN / BENCHMARK VISUALIZATIONS) */}
      <div className="relative h-full overflow-hidden bg-[#0f172a] flex flex-col">
        
        {/* Sleek status indicators bar */}
        <div className="absolute top-4 left-4 z-[999] flex gap-2">
          <div className="px-3 py-1.5 rounded-full bg-slate-950/80 backdrop-blur border border-white/5 flex items-center gap-2 shadow-lg">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping"></span>
            <span className="text-[11px] font-semibold text-slate-300">FastAPI Server: Online</span>
          </div>
          {isInitialized && (
            <div className="px-3 py-1.5 rounded-full bg-slate-950/80 backdrop-blur border border-white/5 flex items-center gap-2 shadow-lg">
              <Layers className="w-3.5 h-3.5 text-blue-400" />
              <span className="text-[11px] font-semibold text-slate-300">{placeName} loaded</span>
            </div>
          )}
        </div>

        {/* Playback wavefront visualizer states */}
        {routeData && (
          <div className="absolute bottom-4 left-4 z-[999] px-4 py-2 rounded-xl bg-slate-950/90 backdrop-blur border border-slate-800/80 flex items-center gap-6 shadow-2xl text-[11px]">
            <span className="flex items-center gap-1.5 font-medium"><div className="w-2.5 h-2.5 rounded-full bg-gray-400"></div> Explored (Gray)</span>
            <span className="flex items-center gap-1.5 font-medium"><div className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-pulse"></div> Frontier (Amber)</span>
            <span className="flex items-center gap-1.5 font-medium"><div className="w-2.5 h-2.5 rounded-full bg-blue-600"></div> Optimal Path (Blue)</span>
          </div>
        )}

        {/* Switch views: Geographic Map vs Benchmarks Panel */}
        {showBenchmark ? (
          /* ============================================================== */
          /* COMPLEXITY BENCHMARKS AND SCALING PANEL                        */
          /* ============================================================== */
          <div className="flex-1 overflow-y-auto p-8 bg-slate-950 flex flex-col space-y-6">
            <div className="flex justify-between items-start">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
                  <TrendingUp className="w-6 h-6 text-blue-500" />
                  Asymptotic Complexity Benchmarks
                </h1>
                <p className="text-slate-400 text-xs mt-1">
                  Theoretical algorithmic bounds vs empirical wall-clock metrics generated by 50x runs on spatial synthetic graphs.
                </p>
              </div>
              <button 
                onClick={() => setShowBenchmark(false)}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-500 text-white transition"
              >
                Return to Live Map
              </button>
            </div>

            {/* Benchmark log-scale chart */}
            <div className="glass-panel p-6 bg-slate-900/60 border-slate-800">
              <h2 className="text-sm font-semibold text-slate-200 mb-4 flex items-center gap-2">
                <Activity className="w-4.5 h-4.5 text-blue-400" /> Asymptotic Execution Scaling (Log Scale with Standard Error Boundaries)
              </h2>
              <div className="w-full h-[380px] bg-slate-950/30 rounded-xl p-2.5 border border-slate-900">
                {benchmarkData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={benchmarkData.filter(d => d.size !== undefined)}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
                      <XAxis 
                        dataKey="size" 
                        scale="log" 
                        domain={['auto', 'auto']}
                        stroke="#9ca3af"
                        tickFormatter={(v) => `V=${v}`}
                        label={{ value: 'Synthetic Graph Vertices (V)', position: 'insideBottom', offset: -5, fill: '#9ca3af', style: { fontSize: 11, fontWeight: 'bold' } }}
                      />
                      <YAxis 
                        scale="log" 
                        domain={['auto', 'auto']}
                        stroke="#9ca3af"
                        label={{ value: 'Wall-Clock Time (ms)', angle: -90, position: 'insideLeft', fill: '#9ca3af', style: { fontSize: 11, fontWeight: 'bold' } }}
                      />
                      <Tooltip 
                        contentStyle={{ backgroundColor: '#111827', borderColor: '#374151', color: '#f3f4f6' }}
                        formatter={chartFormatter}
                      />
                      <Legend />
                      <Line 
                        name="Dijkstra - O((V+E) log V)" 
                        type="monotone" 
                        dataKey="mean_time_ms" 
                        data={benchmarkData.filter(d => d.algorithm === 'Dijkstra')}
                        stroke="#fbbf24" 
                        strokeWidth={2.5}
                        activeDot={{ r: 8 }}
                      />
                      <Line 
                        name="A* Search - Spatial O(V log V)" 
                        type="monotone" 
                        dataKey="mean_time_ms" 
                        data={benchmarkData.filter(d => d.algorithm === 'A*')}
                        stroke="#3b82f6" 
                        strokeWidth={2.5}
                        activeDot={{ r: 8 }}
                      />
                      <Line 
                        name="Bellman-Ford - O(V * E)" 
                        type="monotone" 
                        dataKey="mean_time_ms" 
                        data={benchmarkData.filter(d => d.algorithm === 'Bellman-Ford')}
                        stroke="#ef4444" 
                        strokeWidth={2.5}
                        activeDot={{ r: 8 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-slate-500 text-sm">
                    No benchmark results loaded. Generate them or ensure the python server is fully integrated.
                  </div>
                )}
              </div>
            </div>

            {/* Academic-grade complexity definitions */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {Object.entries(COMPLEXITY_INFO).map(([name, info]) => (
                <div key={name} className="glass-panel p-5 bg-slate-900 flex flex-col space-y-3">
                  <div className="flex justify-between items-center">
                    <h3 className="font-semibold text-slate-200 text-sm">{info.title}</h3>
                    <span className="px-2 py-0.5 rounded bg-blue-500/10 border border-blue-500/20 text-blue-400 text-xs font-mono">{info.notation}</span>
                  </div>
                  <div className="bg-slate-950 p-2.5 rounded-lg border border-slate-900 font-mono text-[10px] text-slate-400 flex items-center justify-between">
                    <span>Theoretical Upper Limit:</span>
                    <span className="text-glow-blue font-semibold text-blue-300 font-sans italic text-sm">{info.math}</span>
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    {info.derivation}
                  </p>
                </div>
              ))}
            </div>
          </div>
        ) : (
          /* ============================================================== */
          /* GEOGRAPHIC MAP VIEWPORTS (SINGLE OR SPLIT SCREEN RACE MAP)     */
          /* ============================================================== */
          <div className="flex-1 flex h-full">
            
            {/* LEFT / SINGLE MAP VIEWPORT */}
            <div className="flex-1 h-full relative">
              
              {/* Telemetry panel for Single or Left algorithm */}
              {leftStats && (
                <div className="absolute top-4 right-4 z-[999] glass-panel p-4 w-[280px] bg-slate-950/95 border-slate-800 shadow-2xl flex flex-col space-y-3">
                  <div className="flex justify-between items-center pb-2 border-b border-slate-900">
                    <span className="text-xs font-bold text-white tracking-wide uppercase flex items-center gap-1">
                      <Zap className="w-3.5 h-3.5 text-amber-500 animate-pulse" /> {leftStats.name} telemetry
                    </span>
                    <span className="text-[10px] font-mono text-slate-400">{leftStats.complexity}</span>
                  </div>
                  
                  {/* Detailed metrics tickers */}
                  <div className="flex flex-col space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Execution time:</span>
                      <strong className="text-white code-mono text-glow-blue">{leftStats.wallClock} ms</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Total distance:</span>
                      <strong className="text-white">{leftStats.distance} km</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Travel time:</span>
                      <strong className="text-white">{leftStats.travelTime} min</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Nodes explored:</span>
                      <strong className="text-slate-300 font-mono">{leftStats.nodesExplored.toLocaleString()}</strong>
                    </div>
                    <div className="flex justify-between pt-1 border-t border-slate-900">
                      <span className="text-[10px] text-slate-500 font-medium">Relaxes evaluated:</span>
                      <strong className="text-slate-400 font-mono">{leftStats.relaxations.toLocaleString()}</strong>
                    </div>
                  </div>

                  {/* Interactive tooltip trigger */}
                  <div className="mt-2 p-2 rounded bg-slate-900 border border-slate-850 text-[10px] text-slate-400 flex items-start gap-1.5 leading-normal relative group cursor-help">
                    <Info className="w-4 h-4 text-blue-400 flex-shrink-0" />
                    <div>
                      Hover to view derivation of why Dijkstra/A* matches this asymptotic behavior.
                      {/* Derivation Tooltip inside the stats cards! */}
                      <div className="absolute right-full top-0 mr-3 w-[260px] p-4 rounded-xl bg-slate-950 border border-slate-800 shadow-2xl invisible group-hover:visible z-[1000] text-xs text-slate-300 transition-all duration-200 leading-relaxed">
                        <h4 className="font-bold text-white border-b border-slate-900 pb-1 mb-1.5">{COMPLEXITY_INFO[leftStats.name === "A*" ? "A*" : leftStats.name === "Bellman-Ford" ? "Bellman-Ford" : "Dijkstra"].title}</h4>
                        {COMPLEXITY_INFO[leftStats.name === "A*" ? "A*" : leftStats.name === "Bellman-Ford" ? "Bellman-Ford" : "Dijkstra"].derivation}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Map viewport */}
              <MapContainer 
                center={[28.6304, 77.2177]} 
                zoom={14} 
                preferCanvas={true}
                className="w-full h-full"
                ref={mapRefLeft}
              >
                <TileLayer
                  url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
                  attribution='&copy; <a href="https://carto.com/">CARTO</a> &copy; <a href="https://openstreetmap.org">OSM</a>'
                />
                <InvalidateMapSize trigger={activeAlgorithm} />
                
                {/* Explored Nodes (Gray) */}
                {exploredLeft.map((pos, idx) => (
                  <CircleMarker 
                    key={`el-${idx}`} 
                    center={pos} 
                    radius={1.5} 
                    color="#9ca3af" 
                    fillColor="#9ca3af" 
                    fillOpacity={0.4} 
                    stroke={false} 
                  />
                ))}

                {/* Frontier Nodes (Amber) */}
                {frontierLeft.map((pos, idx) => (
                  <CircleMarker 
                    key={`fl-${idx}`} 
                    center={pos} 
                    radius={2.5} 
                    color="#fbbf24" 
                    fillColor="#fbbf24" 
                    fillOpacity={0.8} 
                    stroke={false} 
                  />
                ))}
                
                {/* Map Click Handler */}
                {isInitialized && <MapClickHandler onClick={handleMapClick} />}
                
                {/* Change Map view on initialization */}
                {graphMeta && <ChangeMapView bbox={graphMeta.bbox} />}
                
                {/* Start Marker */}
                {startPoint && (
                  <Marker position={[startPoint.lat, startPoint.lon]} icon={startIcon}>
                    <Popup>Start Node</Popup>
                  </Marker>
                )}

                {/* Target Marker */}
                {endPoint && (
                  <Marker position={[endPoint.lat, endPoint.lon]} icon={endIcon}>
                    <Popup>End Node</Popup>
                  </Marker>
                )}

                {/* Canvas Explored Points & Frontier Points Animation (simulated using light polylines) */}
                {/* For highly premium visuals without lag, we render the final optimal path in glowing blue */}
                {finalPathLeft.length > 0 && (
                  <Polyline 
                    positions={finalPathLeft} 
                    color="#3b82f6" 
                    weight={6} 
                    opacity={0.95}
                    lineCap="round"
                    lineJoin="round"
                    pathOptions={{ className: 'animate-pulse-glow' }}
                  />
                )}
              </MapContainer>
            </div>

            {/* RIGHT MAP VIEWPORT (COMPARE MODE RACE SPLIT-SCREEN) */}
            {activeAlgorithm === "Compare" && (
              <div className="flex-1 h-full border-l border-slate-900 relative">
                
                {/* Telemetry panel for Right algorithm */}
                {rightStats && (
                  <div className="absolute top-4 right-4 z-[999] glass-panel p-4 w-[280px] bg-slate-950/95 border-slate-800 shadow-2xl flex flex-col space-y-3">
                    <div className="flex justify-between items-center pb-2 border-b border-slate-900">
                      <span className="text-xs font-bold text-white tracking-wide uppercase flex items-center gap-1">
                        <Zap className="w-3.5 h-3.5 text-blue-500 animate-pulse" /> {rightStats.name} telemetry
                      </span>
                      <span className="text-[10px] font-mono text-slate-400">{rightStats.complexity}</span>
                    </div>
                    
                    <div className="flex flex-col space-y-1.5 text-xs">
                      <div className="flex justify-between">
                        <span className="text-slate-400">Execution time:</span>
                        <strong className="text-white code-mono text-glow-blue">{rightStats.wallClock} ms</strong>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Total distance:</span>
                        <strong className="text-white">{rightStats.distance} km</strong>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Travel time:</span>
                        <strong className="text-white">{rightStats.travelTime} min</strong>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Nodes explored:</span>
                        <strong className="text-slate-300 font-mono">{rightStats.nodesExplored.toLocaleString()}</strong>
                      </div>
                      <div className="flex justify-between pt-1 border-t border-slate-900">
                        <span className="text-[10px] text-slate-500 font-medium">Relaxes evaluated:</span>
                        <strong className="text-slate-400 font-mono">{rightStats.relaxations.toLocaleString()}</strong>
                      </div>
                    </div>

                    <div className="mt-2 p-2 rounded bg-slate-900 border border-slate-850 text-[10px] text-slate-400 flex items-start gap-1.5 relative group cursor-help">
                      <Info className="w-4 h-4 text-blue-400 flex-shrink-0" />
                      <div>
                        Hover to view derivation of why Dijkstra/A* matches this asymptotic behavior.
                        <div className="absolute right-full top-0 mr-3 w-[260px] p-4 rounded-xl bg-slate-950 border border-slate-800 shadow-2xl invisible group-hover:visible z-[1000] text-xs text-slate-300 transition-all duration-200 leading-relaxed">
                          <h4 className="font-bold text-white border-b border-slate-900 pb-1 mb-1.5">{COMPLEXITY_INFO["A*"].title}</h4>
                          {COMPLEXITY_INFO["A*"].derivation}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                <MapContainer 
                  center={[28.6304, 77.2177]} 
                  zoom={14} 
                  preferCanvas={true}
                  className="w-full h-full"
                  ref={mapRefRight}
                >
                   <TileLayer
                    url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
                    attribution='&copy; <a href="https://carto.com/">CARTO</a> &copy; <a href="https://openstreetmap.org">OSM</a>'
                  />
                  <InvalidateMapSize trigger={activeAlgorithm} />
                  
                  {/* Explored Nodes (Gray) */}
                  {exploredRight.map((pos, idx) => (
                    <CircleMarker 
                      key={`er-${idx}`} 
                      center={pos} 
                      radius={1.5} 
                      color="#9ca3af" 
                      fillColor="#9ca3af" 
                      fillOpacity={0.4} 
                      stroke={false} 
                    />
                  ))}

                  {/* Frontier Nodes (Amber) */}
                  {frontierRight.map((pos, idx) => (
                    <CircleMarker 
                      key={`fr-${idx}`} 
                      center={pos} 
                      radius={2.5} 
                      color="#fbbf24" 
                      fillColor="#fbbf24" 
                      fillOpacity={0.8} 
                      stroke={false} 
                    />
                  ))}
                  
                  {isInitialized && <MapClickHandler onClick={handleMapClick} />}
                  {graphMeta && <ChangeMapView bbox={graphMeta.bbox} />}
                  
                  {startPoint && <Marker position={[startPoint.lat, startPoint.lon]} icon={startIcon} />}
                  {endPoint && <Marker position={[endPoint.lat, endPoint.lon]} icon={endIcon} />}

                  {/* Render the A* final optimal path in glowing cyan */}
                  {finalPathRight.length > 0 && (
                    <Polyline 
                      positions={finalPathRight} 
                      color="#10b981" 
                      weight={6} 
                      opacity={0.95}
                      lineCap="round"
                      lineJoin="round"
                      pathOptions={{ className: 'animate-pulse-glow' }}
                    />
                  )}
                </MapContainer>
              </div>
            )}

            {/* Split Screen Winner Badge Panel overlay */}
            {winner && (
              <div className="absolute top-[35%] left-[50%] -translate-x-[50%] -translate-y-[50%] z-[9999] w-[350px] pointer-events-auto">
                <div className="glass-panel p-5 bg-slate-950 border-emerald-500/80 shadow-2xl flex flex-col items-center justify-center text-center space-y-3.5 winner-card">
                  <div className="p-3.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400">
                    <Award className="w-9 h-9" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-white tracking-wide">Algorithmic Match Winner</h3>
                    <p className="text-emerald-400 font-bold text-sm tracking-wide mt-0.5">Algorithm: {winner.name}</p>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed font-medium bg-emerald-950/20 px-3.5 py-2.5 rounded-lg border border-emerald-500/10">
                    {winner.reason}
                  </p>
                  <button 
                    onClick={resetAnimation}
                    className="text-xs font-bold px-4 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
                  >
                    Reset & Race Again
                  </button>
                </div>
              </div>
            )}

            {/* Bounding instructions when first loading map */}
            {!isInitialized && (
              <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm z-[998] flex items-center justify-center">
                <div className="glass-panel p-8 max-w-md w-full text-center flex flex-col items-center space-y-4">
                  <div className="p-4 rounded-2xl bg-blue-600/10 border border-blue-500/20 text-blue-400">
                    <Layers className="w-10 h-10 animate-bounce" />
                  </div>
                  <h3 className="text-lg font-bold text-white">Initialize Routing Environment</h3>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Welcome to the Route Optimization Engine! Enter a geographic scope in the left control panel (e.g. New Delhi, Mumbai, Bengaluru) to construct the weighted adjacency list and download real OpenStreetMap network data.
                  </p>
                  <button 
                    onClick={handleInitializeMap}
                    className="px-6 py-2 bg-blue-600 hover:bg-blue-500 rounded-lg text-xs font-semibold text-white transition flex items-center gap-1.5"
                  >
                    Load New Delhi Default Network
                  </button>
                </div>
              </div>
            )}

            {/* Click instructions helper */}
            {isInitialized && !startPoint && (
              <div className="absolute top-20 left-[50%] -translate-x-[50%] z-[998] px-4 py-2 rounded-xl bg-blue-600/20 border border-blue-500/30 text-blue-300 text-xs font-semibold shadow-lg animate-bounce flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-blue-200" /> Pick Start Point by clicking on Map
              </div>
            )}

            {isInitialized && startPoint && !endPoint && (
              <div className="absolute top-20 left-[50%] -translate-x-[50%] z-[998] px-4 py-2 rounded-xl bg-red-600/20 border border-red-500/30 text-red-300 text-xs font-semibold shadow-lg animate-bounce flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-red-250 animate-pulse" /> Pick Target Point by clicking on Map
              </div>
            )}
          </div>
        )}
      </div>

    </div>
  );
}
