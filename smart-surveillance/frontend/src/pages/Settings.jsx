import React, { useState } from "react";
import { Settings, PlusCircle, HelpCircle, Shield, CheckCircle } from "lucide-react";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";

const SettingsPage = () => {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";

  const [name, setName] = useState("");
  const [location, setLocation] = useState("");
  const [streamUrl, setStreamUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(null);
  const [error, setError] = useState(null);

  const handleAddCamera = async (e) => {
    e.preventDefault();
    if (!isAdmin) {
      setError("Insufficient privileges. Only administrators can register camera channels.");
      return;
    }

    if (!name || !location || !streamUrl) {
      setError("All fields are required to register a camera.");
      return;
    }

    try {
      setLoading(true);
      setError(null);
      setSuccess(null);

      const payload = {
        name,
        location,
        stream_url: streamUrl,
      };

      const res = await api.post("/cameras", payload);
      setSuccess(`✔ Camera "${res.data.name}" successfully registered and stream processor thread activated!`);
      
      // Clear form
      setName("");
      setLocation("");
      setStreamUrl("");
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to register new surveillance camera.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex-1 bg-bg-dark p-8 overflow-y-auto flex flex-col h-screen">
      {/* Title */}
      <div className="mb-8">
        <h1 className="text-2xl font-extrabold text-white tracking-tight flex items-center space-x-2">
          <Settings className="text-accent-cyan w-6 h-6" />
          <span>System Settings</span>
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Configure camera nodes, rule triggers, and platform preferences.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left Span: Camera registration form (Span 2) */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-bg-panel border border-border-subtle p-6 rounded-2xl">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider mb-2 flex items-center space-x-2">
              <PlusCircle className="text-accent-cyan w-5 h-5" />
              <span>Surveillance Node Registration</span>
            </h3>
            <p className="text-xxs text-slate-400 mb-6">
              Establish a new camera feed capture. Submitting spins up a background inference pipeline thread.
            </p>

            {/* Privilege blocker */}
            {!isAdmin ? (
              <div className="p-4 bg-amber-950/20 border border-accent-amber/20 rounded-xl flex items-start space-x-3 text-accent-amber text-xs">
                <Shield className="w-5 h-5 flex-shrink-0" />
                <div>
                  <h4 className="font-bold uppercase tracking-wide">Write Access Restricted</h4>
                  <p className="mt-1 opacity-90">
                    Camera registrations are administrative functions. Your account role ({user?.role}) grants read-only access.
                  </p>
                </div>
              </div>
            ) : (
              <form onSubmit={handleAddCamera} className="space-y-5">
                {/* Form Row: Name & Location */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                      Camera Channel Name
                    </label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="block w-full px-3 py-2.5 bg-bg-dark border border-border-subtle focus:border-accent-cyan rounded-xl text-white text-xs focus:outline-none"
                      placeholder="e.g. Loading Dock East"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                      Location / Zone Label
                    </label>
                    <input
                      type="text"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      className="block w-full px-3 py-2.5 bg-bg-dark border border-border-subtle focus:border-accent-cyan rounded-xl text-white text-xs focus:outline-none"
                      placeholder="e.g. Sector-3 Entry"
                    />
                  </div>
                </div>

                {/* Stream URL Input */}
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                    RTSP / Video Stream URL
                  </label>
                  <input
                    type="text"
                    value={streamUrl}
                    onChange={(e) => setStreamUrl(e.target.value)}
                    className="block w-full px-3 py-2.5 bg-bg-dark border border-border-subtle focus:border-accent-cyan rounded-xl text-white text-xs focus:outline-none font-mono"
                    placeholder="rtsp://demo-stream:554/feed or 'simulation'"
                  />
                  <span className="block text-slate-500 text-xxs mt-1.5 flex items-center">
                    <HelpCircle className="w-3.5 h-3.5 mr-1 text-slate-600" />
                    Enter "simulation" to run the virtual YOLO pedestrian movement simulator.
                  </span>
                </div>

                {/* Notifications feedback */}
                {error && (
                  <div className="p-3 bg-red-950/20 border border-accent-red/25 rounded-xl text-accent-red text-xs">
                    ⚠️ {error}
                  </div>
                )}
                
                {success && (
                  <div className="p-3 bg-emerald-950/25 border border-accent-green/25 rounded-xl text-accent-green text-xs flex items-center space-x-2">
                    <CheckCircle className="w-4 h-4 flex-shrink-0" />
                    <span>{success}</span>
                  </div>
                )}

                {/* Submit button */}
                <button
                  type="submit"
                  disabled={loading}
                  className="px-5 py-3 bg-accent-cyan hover:bg-cyan-600 text-white font-bold text-xs tracking-wider uppercase rounded-xl transition-all duration-200 disabled:opacity-50 flex items-center space-x-2"
                >
                  {loading ? (
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  ) : (
                    <span>Activate Stream Node</span>
                  )}
                </button>
              </form>
            )}
          </div>
        </div>

        {/* Right Span: General configurations guidelines */}
        <div className="space-y-6">
          <div className="bg-bg-panel border border-border-subtle p-6 rounded-2xl h-full">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider mb-4 flex items-center space-x-2">
              <Shield className="text-accent-purple w-5 h-5" />
              <span>YOLO Global Parameters</span>
            </h3>
            
            <div className="space-y-4 text-xs">
              <div className="p-4 bg-bg-dark/45 border border-border-subtle rounded-xl">
                <span className="font-bold text-slate-300 block">Crowd Spike Limit</span>
                <span className="text-slate-500 text-xxs block mt-0.5">Threshold to raise crowd alert.</span>
                <span className="text-accent-cyan font-bold block mt-1.5">5 Persons</span>
              </div>

              <div className="p-4 bg-bg-dark/45 border border-border-subtle rounded-xl">
                <span className="font-bold text-slate-300 block">Loitering Threshold</span>
                <span className="text-slate-500 text-xxs block mt-0.5">Permitted dwell seconds before warning.</span>
                <span className="text-accent-amber font-bold block mt-1.5">30 Seconds</span>
              </div>

              <div className="p-4 bg-bg-dark/45 border border-border-subtle rounded-xl">
                <span className="font-bold text-slate-300 block">Incident Cooldown</span>
                <span className="text-slate-500 text-xxs block mt-0.5">Alert logging throttle limits.</span>
                <span className="text-slate-300 font-bold block mt-1.5">30 Seconds</span>
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};

export default SettingsPage;
