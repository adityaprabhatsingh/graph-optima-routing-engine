import React, { useState, useEffect, useRef } from "react";
import { Play, Pause, AlertTriangle, Eye, Video, MapPin, Activity, HelpCircle } from "lucide-react";
import api from "../services/api";
import { LiveAlertSocket } from "../services/websocket";

const LiveMonitor = () => {
  const [cameras, setCameras] = useState([]);
  const [selectedCamera, setSelectedCamera] = useState(null);
  const [liveAlerts, setLiveAlerts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [flashAlert, setFlashAlert] = useState(null);
  
  const canvasRef = useRef(null);
  const socketRef = useRef(null);
  const animationRef = useRef(null);

  // Load cameras on mount
  useEffect(() => {
    const fetchCameras = async () => {
      try {
        setIsLoading(true);
        const res = await api.get("/cameras");
        setCameras(res.data);
        if (res.data.length > 0) {
          setSelectedCamera(res.data[0]);
        }
      } catch (err) {
        console.error("Failed to load cameras list:", err);
      } finally {
        setIsLoading(false);
      }
    };
    fetchCameras();
  }, []);

  // Coordinate WebSocket connection for the selected camera
  useEffect(() => {
    if (!selectedCamera) return;

    // Reset local camera alert state
    setFlashAlert(null);

    // Initialize and connect WebSocket
    const onAlertReceived = (alertPayload) => {
      console.log("Live Alert received:", alertPayload);
      
      // Update general live alerts feed (newest first)
      setLiveAlerts((prev) => [alertPayload, ...prev.slice(0, 19)]);
      
      // Trigger camera flash notification
      setFlashAlert(alertPayload);
      setTimeout(() => setFlashAlert(null), 4000);
    };

    socketRef.current = new LiveAlertSocket(selectedCamera.id, onAlertReceived);
    socketRef.current.connect();

    return () => {
      if (socketRef.current) {
        socketRef.current.disconnect();
      }
    };
  }, [selectedCamera]);

  // Handle Canvas Simulation Drawing
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    let frameId = 0;

    const draw = () => {
      frameId++;
      
      // Clear canvas
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      
      // 1. Draw Simulated Camera Background Grid
      ctx.fillStyle = "#0d1017";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      
      ctx.strokeStyle = "rgba(45, 51, 74, 0.4)";
      ctx.lineWidth = 1;
      const gridSize = 40;
      for (let x = 0; x < canvas.width; x += gridSize) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvas.height);
        ctx.stroke();
      }
      for (let y = 0; y < canvas.height; y += gridSize) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
      }

      // 2. Draw Scanner Lines
      ctx.strokeStyle = "rgba(14, 165, 233, 0.05)";
      ctx.lineWidth = 2;
      const scanY = (frameId * 1.5) % canvas.height;
      ctx.beginPath();
      ctx.moveTo(0, scanY);
      ctx.lineTo(canvas.width, scanY);
      ctx.stroke();

      // 3. Draw Restricted Area Box (Centered)
      // Coordinates: 180 to 460, 150 to 330
      const zoneX1 = 180, zoneY1 = 150, zoneWidth = 280, zoneHeight = 180;
      
      // Pulse perimeter border if there is an active alert flash
      if (flashAlert) {
        ctx.strokeStyle = "rgba(239, 68, 68, 0.85)";
        ctx.fillStyle = "rgba(239, 68, 68, 0.05)";
        ctx.lineWidth = 3;
      } else {
        ctx.strokeStyle = "rgba(239, 68, 68, 0.4)";
        ctx.fillStyle = "rgba(239, 68, 68, 0.01)";
        ctx.lineWidth = 1.5;
      }
      ctx.fillRect(zoneX1, zoneY1, zoneWidth, zoneHeight);
      ctx.strokeRect(zoneX1, zoneY1, zoneWidth, zoneHeight);

      // Label Restricted Area
      ctx.fillStyle = flashAlert ? "#ef4444" : "rgba(239, 68, 68, 0.6)";
      ctx.font = "bold 10px Inter, sans-serif";
      ctx.fillText("CRITICAL SECURE PERIMETER ZONE", zoneX1 + 10, zoneY1 + 20);

      // 4. Draw Simulated Target Bounding Box
      if (flashAlert) {
        // Draw moving intruder representation inside the box
        // Centered roughly in the zone
        const targetX = 260 + Math.sin(frameId * 0.05) * 40;
        const targetY = 200 + Math.cos(frameId * 0.05) * 20;
        const targetW = 80;
        const targetH = 110;

        ctx.strokeStyle = "#ef4444";
        ctx.lineWidth = 2;
        ctx.strokeRect(targetX, targetY, targetW, targetH);
        
        // Draw tag background
        ctx.fillStyle = "#ef4444";
        ctx.fillRect(targetX, targetY - 20, 110, 20);
        
        // Draw tag text
        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 9px Inter, sans-serif";
        ctx.fillText(`INTRUDER [${flashAlert.incident_type.toUpperCase()}]`, targetX + 5, targetY - 7);

        // Draw crosshair tracking target
        ctx.strokeStyle = "rgba(239, 68, 68, 0.3)";
        ctx.beginPath();
        ctx.moveTo(targetX + targetW / 2, 0);
        ctx.lineTo(targetX + targetW / 2, canvas.height);
        ctx.moveTo(0, targetY + targetH / 2);
        ctx.lineTo(canvas.width, targetY + targetH / 2);
        ctx.stroke();
      } else {
        // Draw a minor normal green object (e.g. guard patrolling) moving outside restricted zone
        const patrolX = 80 + (frameId % 480);
        const patrolY = 380;
        const patrolW = 40;
        const patrolH = 70;

        ctx.strokeStyle = "#10b981";
        ctx.lineWidth = 1.2;
        ctx.strokeRect(patrolX, patrolY, patrolW, patrolH);

        // Draw tag
        ctx.fillStyle = "#10b981";
        ctx.fillRect(patrolX, patrolY - 18, 75, 18);

        ctx.fillStyle = "#ffffff";
        ctx.font = "9px Inter, sans-serif";
        ctx.fillText("OBJECT: PERSON", patrolX + 5, patrolY - 5);
      }

      // 5. HUD Information overlay
      ctx.fillStyle = "rgba(14, 165, 233, 0.85)";
      ctx.font = "10px monospace";
      ctx.fillText(`CAM: ${selectedCamera?.name || "NONE"}`, 15, 20);
      ctx.fillText(`TIME: ${new Date().toISOString()}`, 15, 35);
      ctx.fillText("FPS: 15.0 (YOLO ENGINE ACTIVE)", 15, 50);

      // Camera Crosshair corners
      ctx.strokeStyle = "rgba(14, 165, 233, 0.4)";
      ctx.lineWidth = 2;
      const borderLen = 15;
      
      // Top Left
      ctx.beginPath();
      ctx.moveTo(10, 10 + borderLen); ctx.lineTo(10, 10); ctx.lineTo(10 + borderLen, 10);
      ctx.stroke();
      // Top Right
      ctx.beginPath();
      ctx.moveTo(canvas.width - 10 - borderLen, 10); ctx.lineTo(canvas.width - 10, 10); ctx.lineTo(canvas.width - 10, 10 + borderLen);
      ctx.stroke();
      // Bottom Left
      ctx.beginPath();
      ctx.moveTo(10, canvas.height - 10 - borderLen); ctx.lineTo(10, canvas.height - 10); ctx.lineTo(10 + borderLen, canvas.height - 10);
      ctx.stroke();
      // Bottom Right
      ctx.beginPath();
      ctx.moveTo(canvas.width - 10 - borderLen, canvas.height - 10); ctx.lineTo(canvas.width - 10, canvas.height - 10); ctx.lineTo(canvas.width - 10, canvas.height - 10 - borderLen);
      ctx.stroke();

      animationRef.current = requestAnimationFrame(draw);
    };

    draw();

    return () => {
      cancelAnimationFrame(animationRef.current);
    };
  }, [selectedCamera, flashAlert]);

  const getSeverityColor = (sev) => {
    switch (sev) {
      case "critical": return "text-accent-red border-accent-red/25 bg-red-950/20";
      case "high": return "text-accent-amber border-accent-amber/25 bg-amber-950/20";
      case "medium": return "text-accent-purple border-accent-purple/25 bg-purple-950/20";
      default: return "text-accent-green border-accent-green/25 bg-emerald-950/20";
    }
  };

  if (isLoading) {
    return (
      <div className="flex-1 bg-bg-dark flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-accent-cyan border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="flex-1 bg-bg-dark p-8 overflow-y-auto flex flex-col h-screen">
      {/* Upper header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight flex items-center space-x-2">
            <Video className="text-accent-cyan w-6 h-6" />
            <span>Live Surveillance Control</span>
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Real-time YOLOv8 threat tracking and system incident dispatcher.
          </p>
        </div>
        
        {selectedCamera && (
          <div className="flex items-center space-x-4 bg-bg-panel border border-border-subtle px-4 py-2 rounded-xl">
            <div className="flex items-center space-x-2">
              <span className="w-2.5 h-2.5 bg-accent-green rounded-full animate-ping"></span>
              <span className="w-2.5 h-2.5 bg-accent-green rounded-full absolute"></span>
              <span className="text-xs font-bold text-white uppercase ml-1">SYSTEM STATE: ONLINE</span>
            </div>
          </div>
        )}
      </div>

      {/* Main Layout Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 flex-1 min-h-0">
        
        {/* Left Column: Focus Video Feed + Camera Switcher */}
        <div className="lg:col-span-2 flex flex-col space-y-6 min-h-0">
          
          {/* Main Simulated Screen */}
          <div className="bg-bg-panel border border-border-subtle rounded-2xl overflow-hidden relative shadow-2xl flex flex-col flex-1">
            
            {/* Live indicator overlay */}
            <div className="absolute top-4 right-4 z-10 flex space-x-2">
              <span className="px-2.5 py-1 bg-red-600 text-white font-bold text-xxs tracking-wider rounded-lg uppercase flex items-center space-x-1 shadow-glow-red animate-pulse">
                <span>🔴</span>
                <span>LIVE FEED</span>
              </span>
              <span className="px-2.5 py-1 bg-bg-dark/85 backdrop-blur-sm border border-border-subtle text-slate-300 font-semibold text-xxs rounded-lg uppercase">
                {selectedCamera?.location || "UNKNOWN"}
              </span>
            </div>

            {/* Canvas Area */}
            <div className="flex-1 relative flex items-center justify-center bg-black">
              <canvas
                ref={canvasRef}
                width={640}
                height={480}
                className="max-w-full max-h-full aspect-video object-contain"
              />
              
              {/* Overlay warning on critical threat detection */}
              {flashAlert && (
                <div className="absolute bottom-4 left-4 right-4 bg-accent-red/90 text-white p-3 rounded-xl flex items-center justify-between shadow-glow-red animate-bounce z-10">
                  <div className="flex items-center space-x-3">
                    <AlertTriangle className="w-6 h-6 text-white animate-pulse" />
                    <div>
                      <h4 className="font-bold text-xs uppercase tracking-wide">CRITICAL ANOMALY DETECTED</h4>
                      <p className="text-xxs opacity-90">{flashAlert.incident_type.toUpperCase()} alert registered inside perimeter.</p>
                    </div>
                  </div>
                  <span className="text-xxs font-mono font-bold">CONFIDENCE: {(flashAlert.confidence * 100).toFixed(0)}%</span>
                </div>
              )}
            </div>
          </div>

          {/* Camera Selector Grid */}
          <div className="bg-bg-panel border border-border-subtle p-5 rounded-2xl">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-4 flex items-center space-x-2">
              <Activity className="w-4 h-4 text-accent-cyan" />
              <span>Surveillance Matrix ({cameras.length} Nodes)</span>
            </h3>
            
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              {cameras.map((cam) => {
                const isActive = selectedCamera?.id === cam.id;
                return (
                  <button
                    key={cam.id}
                    onClick={() => setSelectedCamera(cam)}
                    className={`p-3.5 border rounded-xl text-left transition-all duration-300 hover:scale-102 ${
                      isActive
                        ? "bg-bg-subtle border-accent-cyan shadow-glow-cyan"
                        : "bg-bg-dark border-border-subtle hover:border-slate-600"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="w-1.5 h-1.5 bg-accent-green rounded-full"></span>
                      <span className="text-xxs font-mono text-slate-500">ID: {cam.id}</span>
                    </div>
                    <h4 className="text-xs font-bold text-white mt-2 truncate">{cam.name}</h4>
                    <p className="text-xxs text-slate-400 mt-1 truncate flex items-center">
                      <MapPin className="w-3 h-3 text-slate-500 mr-1" />
                      {cam.location}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Column: WebSocket Live Alert Feeds */}
        <div className="bg-bg-panel border border-border-subtle p-6 rounded-2xl flex flex-col h-full min-h-0">
          <div className="border-b border-border-subtle pb-4 mb-4">
            <h3 className="text-sm font-bold text-white tracking-wide uppercase flex items-center space-x-2">
              <AlertTriangle className="text-accent-amber w-5 h-5 animate-pulse" />
              <span>Live Console Dispatcher</span>
            </h3>
            <p className="text-xxs text-slate-400 mt-1">
              Broker channels feeding active notifications.
            </p>
          </div>

          {/* Alert Logs Container */}
          <div className="flex-1 overflow-y-auto space-y-3.5 pr-1.5">
            {liveAlerts.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-slate-500 text-center py-20">
                <HelpCircle className="w-10 h-10 mb-2 opacity-35" />
                <p className="text-xs font-medium">No live anomalies flagged.</p>
                <p className="text-xxs opacity-70 max-w-xs mt-1">
                  Threat detection loop running in background. In simulation mode, wait for mock intrusion frame triggers.
                </p>
              </div>
            ) : (
              liveAlerts.map((alert, idx) => (
                <div
                  key={idx}
                  className={`p-3.5 border rounded-xl flex items-start space-x-3 transition-all duration-300 animate-slide-in ${getSeverityColor(
                    alert.severity
                  )}`}
                >
                  <div className="w-7 h-7 rounded-lg bg-bg-dark/40 flex items-center justify-center flex-shrink-0 border border-white/5">
                    ⚠️
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-bold text-white uppercase tracking-wider truncate">
                        {alert.incident_type.replace("_", " ")}
                      </h4>
                      <span className="text-xxs opacity-70">
                        {new Date(alert.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                      </span>
                    </div>
                    <p className="text-xxs opacity-85 mt-1">
                      Camera {alert.camera_id} triggered {alert.incident_type} perimeter breach (severity: {alert.severity}).
                    </p>
                    <div className="flex items-center justify-between mt-2 pt-2 border-t border-white/5">
                      <span className="text-xxs opacity-60">CONFIDENCE: {(alert.confidence * 100).toFixed(0)}%</span>
                      <a
                        href={alert.snapshot_url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xxs text-accent-cyan hover:underline font-bold"
                      >
                        VIEW CAPTURE ↗
                      </a>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default LiveMonitor;
