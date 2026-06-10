import React, { useState, useEffect } from "react";
import { ShieldAlert, Trash2, Eye, Calendar, Shield, X, RefreshCw } from "lucide-react";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";

const Incidents = () => {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";

  const [incidents, setIncidents] = useState([]);
  const [cameras, setCameras] = useState([]);
  const [selectedIncident, setSelectedIncident] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [modalLoading, setModalLoading] = useState(false);

  // Filters State
  const [filterCamera, setFilterCamera] = useState("");
  const [filterSeverity, setFilterSeverity] = useState("");
  const [limit, setLimit] = useState(20);
  const [offset, setOffset] = useState(0);

  const fetchCameras = async () => {
    try {
      const res = await api.get("/cameras");
      setCameras(res.data);
    } catch (err) {
      console.error("Error loading cameras for filter dropdown:", err);
    }
  };

  const fetchIncidents = async () => {
    try {
      setIsLoading(true);
      const params = {};
      if (filterCamera) params.camera_id = filterCamera;
      if (filterSeverity) params.severity = filterSeverity;
      params.limit = limit;
      params.offset = offset;

      const res = await api.get("/incidents", { params });
      setIncidents(res.data);
    } catch (err) {
      console.error("Error fetching incidents list:", err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchCameras();
  }, []);

  useEffect(() => {
    fetchIncidents();
  }, [filterCamera, filterSeverity, offset, limit]);

  const handleDelete = async (id, e) => {
    e.stopPropagation();
    if (!window.confirm(`Are you sure you want to permanently delete Incident ID: ${id}?`)) return;

    try {
      await api.delete(`/incidents/${id}`);
      setIncidents((prev) => prev.filter((inc) => inc.id !== id));
      if (selectedIncident?.id === id) {
        setIsModalOpen(false);
      }
    } catch (err) {
      alert(err.response?.data?.detail || "Failed to delete incident log.");
    }
  };

  const handleOpenDetail = async (id) => {
    try {
      setModalLoading(true);
      setIsModalOpen(true);
      const res = await api.get(`/incidents/${id}`);
      setSelectedIncident(res.data);
    } catch (err) {
      console.error("Error fetching incident details:", err);
      setIsModalOpen(false);
    } finally {
      setModalLoading(false);
    }
  };

  const getSeverityBadge = (sev) => {
    const base = "px-2 py-1 text-xxs font-bold uppercase tracking-wider rounded-lg border ";
    switch (sev) {
      case "critical": return `${base} text-accent-red border-accent-red/25 bg-red-950/20 shadow-glow-red/20`;
      case "high": return `${base} text-accent-amber border-accent-amber/25 bg-amber-950/20`;
      case "medium": return `${base} text-accent-purple border-accent-purple/25 bg-purple-950/20`;
      default: return `${base} text-accent-green border-accent-green/25 bg-emerald-950/20`;
    }
  };

  const formatSnapshotUrl = (path) => {
    if (!path) return "";
    const base = import.meta.env.VITE_API_URL || "http://localhost:8000";
    return path.startsWith("http") ? path : `${base}${path}`;
  };

  return (
    <div className="flex-1 bg-bg-dark p-8 overflow-y-auto flex flex-col h-screen">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight flex items-center space-x-2">
            <ShieldAlert className="text-accent-cyan w-6 h-6" />
            <span>Incidents History Console</span>
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Historical logs of all CV-analyzed secure perimeter infractions.
          </p>
        </div>
        <button
          onClick={fetchIncidents}
          className="flex items-center space-x-2 px-4 py-2.5 bg-bg-panel hover:bg-bg-subtle text-slate-300 hover:text-white border border-border-subtle hover:border-slate-500 rounded-xl text-xs font-bold transition-all duration-200"
        >
          <RefreshCw className="w-4 h-4" />
          <span>Refresh List</span>
        </button>
      </div>

      {/* Filter Controls Row */}
      <div className="bg-bg-panel border border-border-subtle p-5 rounded-2xl mb-8 grid grid-cols-1 sm:grid-cols-4 gap-4 items-end">
        <div>
          <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
            Filter Camera
          </label>
          <select
            value={filterCamera}
            onChange={(e) => { setFilterCamera(e.target.value); setOffset(0); }}
            className="block w-full px-3 py-2.5 bg-bg-dark border border-border-subtle focus:border-accent-cyan rounded-xl text-white text-xs focus:outline-none"
          >
            <option value="">All Cameras</option>
            {cameras.map((cam) => (
              <option key={cam.id} value={cam.id}>{cam.name}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
            Filter Severity
          </label>
          <select
            value={filterSeverity}
            onChange={(e) => { setFilterSeverity(e.target.value); setOffset(0); }}
            className="block w-full px-3 py-2.5 bg-bg-dark border border-border-subtle focus:border-accent-cyan rounded-xl text-white text-xs focus:outline-none"
          >
            <option value="">All Severities</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
            Items Per Page
          </label>
          <select
            value={limit}
            onChange={(e) => { setLimit(Number(e.target.value)); setOffset(0); }}
            className="block w-full px-3 py-2.5 bg-bg-dark border border-border-subtle focus:border-accent-cyan rounded-xl text-white text-xs focus:outline-none"
          >
            <option value="10">10 Rows</option>
            <option value="20">20 Rows</option>
            <option value="50">50 Rows</option>
            <option value="100">100 Rows</option>
          </select>
        </div>

        <div className="flex items-center space-x-2 justify-end">
          <button
            disabled={offset === 0}
            onClick={() => setOffset((o) => Math.max(0, o - limit))}
            className="px-3.5 py-2.5 bg-bg-dark hover:bg-bg-subtle disabled:opacity-35 text-white border border-border-subtle rounded-xl text-xs font-semibold transition-all duration-200"
          >
            ◀ Previous
          </button>
          <button
            disabled={incidents.length < limit}
            onClick={() => setOffset((o) => o + limit)}
            className="px-3.5 py-2.5 bg-bg-dark hover:bg-bg-subtle disabled:opacity-35 text-white border border-border-subtle rounded-xl text-xs font-semibold transition-all duration-200"
          >
            Next ▶
          </button>
        </div>
      </div>

      {/* Main Logs Table */}
      <div className="bg-bg-panel border border-border-subtle rounded-2xl overflow-hidden shadow-2xl flex-1 flex flex-col">
        {isLoading ? (
          <div className="flex-1 flex items-center justify-center p-20">
            <div className="w-8 h-8 border-4 border-accent-cyan border-t-transparent rounded-full animate-spin"></div>
          </div>
        ) : incidents.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center text-slate-500 py-20 text-center">
            <Shield className="w-12 h-12 mb-3 opacity-30" />
            <p className="text-sm font-semibold">No historical security incidents recorded.</p>
            <p className="text-xxs opacity-70 mt-1">Refine your dropdown filters or refresh the list.</p>
          </div>
        ) : (
          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border-subtle bg-bg-dark/45 text-slate-400 text-xxs uppercase tracking-wider font-bold">
                  <th className="p-4.5 pl-6">ID</th>
                  <th className="p-4.5">Cam Channel</th>
                  <th className="p-4.5">Alarm Type</th>
                  <th className="p-4.5">Severity</th>
                  <th className="p-4.5">Occurred At</th>
                  <th className="p-4.5">Incident Description</th>
                  <th className="p-4.5 pr-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {incidents.map((inc) => (
                  <tr
                    key={inc.id}
                    onClick={() => handleOpenDetail(inc.id)}
                    className="hover:bg-bg-subtle/40 cursor-pointer group transition-all duration-150"
                  >
                    <td className="p-4 pl-6 text-xs font-mono font-bold text-accent-cyan">#{inc.id}</td>
                    <td className="p-4 text-xs font-bold text-white">Camera {inc.camera_id}</td>
                    <td className="p-4 text-xs font-bold text-slate-200 capitalize">{inc.type.replace("_", " ")}</td>
                    <td className="p-4">{getSeverityBadge(inc.severity)}</td>
                    <td className="p-4 text-xs font-mono text-slate-400">
                      {new Date(inc.timestamp).toLocaleString()}
                    </td>
                    <td className="p-4 text-xs text-slate-400 max-w-sm truncate">{inc.description}</td>
                    <td className="p-4 pr-6 text-right space-x-2" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={() => handleOpenDetail(inc.id)}
                        className="p-2 bg-bg-dark hover:bg-bg-subtle border border-border-subtle text-slate-300 hover:text-white rounded-lg transition-all"
                        title="View Capture detail"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      {isAdmin && (
                        <button
                          onClick={(e) => handleDelete(inc.id, e)}
                          className="p-2 bg-red-950/20 hover:bg-red-950/45 border border-red-900/35 hover:border-accent-red/60 text-accent-red rounded-lg transition-all"
                          title="Erase incident log"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Detail Modal Component */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="bg-bg-panel border border-border-subtle rounded-2xl max-w-3xl w-full max-h-[90vh] overflow-hidden flex flex-col shadow-2xl relative">
            
            {/* Modal Header */}
            <div className="p-5 border-b border-border-subtle flex items-center justify-between bg-bg-dark/40">
              <div className="flex items-center space-x-2.5">
                <ShieldAlert className="text-accent-cyan w-5 h-5" />
                <h3 className="font-bold text-white text-sm">
                  {modalLoading ? "Resolving Incident Logs..." : `Security Infraction #${selectedIncident?.id}`}
                </h3>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 hover:bg-bg-subtle border border-transparent hover:border-border-subtle rounded-lg text-slate-400 hover:text-white transition-all"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Content */}
            {modalLoading ? (
              <div className="p-20 flex items-center justify-center flex-1">
                <div className="w-8 h-8 border-4 border-accent-cyan border-t-transparent rounded-full animate-spin"></div>
              </div>
            ) : selectedIncident ? (
              <div className="overflow-y-auto p-6 space-y-6 flex-1">
                
                {/* Visual Capture Display */}
                <div className="bg-black border border-border-subtle rounded-xl overflow-hidden aspect-video flex items-center justify-center relative group">
                  {selectedIncident.snapshot_path ? (
                    <img
                      src={formatSnapshotUrl(selectedIncident.snapshot_path)}
                      alt="Security violation capture"
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <div className="text-slate-600 text-xs flex flex-col items-center">
                      <span>⚠️ No snapshot capture saved on disk.</span>
                    </div>
                  )}
                </div>

                {/* Info Metadata cards */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div className="p-3 bg-bg-dark/40 border border-border-subtle rounded-xl text-left">
                    <span className="block text-xxs text-slate-500 font-semibold uppercase tracking-wider">Camera Channel</span>
                    <span className="text-xs font-bold text-white mt-1 block truncate">
                      {selectedIncident.camera?.name || `Camera ${selectedIncident.camera_id}`}
                    </span>
                  </div>
                  <div className="p-3 bg-bg-dark/40 border border-border-subtle rounded-xl text-left">
                    <span className="block text-xxs text-slate-500 font-semibold uppercase tracking-wider">Breach Location</span>
                    <span className="text-xs font-bold text-white mt-1 block truncate">
                      {selectedIncident.camera?.location || "Perimeter Zone"}
                    </span>
                  </div>
                  <div className="p-3 bg-bg-dark/40 border border-border-subtle rounded-xl text-left">
                    <span className="block text-xxs text-slate-500 font-semibold uppercase tracking-wider">Alert Type</span>
                    <span className="text-xs font-bold text-white mt-1 block capitalize">
                      {selectedIncident.type.replace("_", " ")}
                    </span>
                  </div>
                  <div className="p-3 bg-bg-dark/40 border border-border-subtle rounded-xl text-left">
                    <span className="block text-xxs text-slate-500 font-semibold uppercase tracking-wider">Severity</span>
                    <span className="mt-1 block">{getSeverityBadge(selectedIncident.severity)}</span>
                  </div>
                </div>

                {/* Detailed description */}
                <div className="p-4 bg-bg-dark/20 border border-border-subtle rounded-xl">
                  <h4 className="text-xxs font-bold text-slate-400 uppercase tracking-widest mb-1.5">Anomaly Summary</h4>
                  <p className="text-xs text-slate-200 leading-relaxed">{selectedIncident.description}</p>
                </div>

                {/* Bounding box list */}
                <div>
                  <h4 className="text-xxs font-bold text-slate-400 uppercase tracking-widest mb-3">
                    Object Detections Inside Frame ({selectedIncident.detections?.length || 0} Targets)
                  </h4>
                  {selectedIncident.detections?.length === 0 ? (
                    <div className="p-4 bg-bg-dark/30 border border-border-subtle rounded-xl text-slate-500 text-xs text-center">
                      No specific YOLO sub-targets logged.
                    </div>
                  ) : (
                    <div className="border border-border-subtle rounded-xl overflow-hidden">
                      <table className="w-full text-left text-xs bg-bg-dark/20">
                        <thead>
                          <tr className="bg-bg-dark/60 border-b border-border-subtle text-slate-400 font-semibold text-xxs uppercase tracking-wider">
                            <th className="p-3">Label</th>
                            <th className="p-3">YOLO Confidence</th>
                            <th className="p-3 pr-4 text-right">Bounding Box coordinates</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border-subtle">
                          {selectedIncident.detections?.map((det, idx) => (
                            <tr key={idx} className="hover:bg-bg-subtle/25 text-slate-300">
                              <td className="p-3 font-bold text-white capitalize">{det.label}</td>
                              <td className="p-3 font-mono">{(det.confidence * 100).toFixed(1)}%</td>
                              <td className="p-3 pr-4 text-right font-mono text-slate-500">
                                [x1: {det.bbox_coords?.x_min}, y1: {det.bbox_coords?.y_min}, x2: {det.bbox_coords?.x_max}, y2: {det.bbox_coords?.y_max}]
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

              </div>
            ) : (
              <div className="p-8 text-center text-slate-400">Failed to resolve details.</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default Incidents;
