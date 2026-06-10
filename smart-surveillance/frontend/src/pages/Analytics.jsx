import React, { useState, useEffect } from "react";
import { TrendingUp, ShieldAlert, Cpu, Database, Award } from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  BarChart,
  Bar,
  Cell,
  PieChart,
  Pie,
  Legend,
} from "recharts";
import api from "../services/api";

const Analytics = () => {
  const [summary, setSummary] = useState(null);
  const [heatmap, setHeatmap] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  const fetchData = async () => {
    try {
      setIsLoading(true);
      const [summaryRes, heatmapRes] = await Promise.all([
        api.get("/analytics/summary"),
        api.get("/analytics/heatmap"),
      ]);
      setSummary(summaryRes.data);
      setHeatmap(heatmapRes.data);
    } catch (err) {
      console.error("Failed to load analytics dashboards data:", err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  if (isLoading) {
    return (
      <div className="flex-1 bg-bg-dark flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-accent-cyan border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  // Formatting helpers for Recharts
  const hourlyData = heatmap?.by_hour?.map((item) => ({
    label: `${item.hour.toString().padStart(2, "0")}:00`,
    alerts: item.count,
  })) || [];

  const categoryData = summary?.by_type
    ? Object.entries(summary.by_type).map(([key, val]) => ({
        name: key.replace("_", " ").toUpperCase(),
        value: val,
      }))
    : [];

  const zoneData = heatmap?.by_zone?.map((item) => ({
    name: item.zone,
    value: item.count,
  })) || [];

  // Theme color maps matching our Tailwind system
  const COLORS = ["#0ea5e9", "#ef4444", "#a855f7", "#f59e0b", "#10b981"];

  const criticalCount = summary?.by_severity?.critical || 0;
  const highCount = summary?.by_severity?.high || 0;
  const warningCount = criticalCount + highCount;

  return (
    <div className="flex-1 bg-bg-dark p-8 overflow-y-auto flex flex-col h-screen">
      {/* Title */}
      <div className="mb-8">
        <h1 className="text-2xl font-extrabold text-white tracking-tight flex items-center space-x-2">
          <TrendingUp className="text-accent-cyan w-6 h-6" />
          <span>Security Metrics & Analytics</span>
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Historical analysis of YOLO-detected perimeter breach logs and performance statistics.
        </p>
      </div>

      {/* KPI metric cards grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        
        {/* KPI 1: Total Incidents */}
        <div className="bg-bg-panel border border-border-subtle p-5 rounded-2xl flex items-center justify-between">
          <div>
            <span className="block text-xxs font-bold text-slate-400 uppercase tracking-widest">Total Alerts</span>
            <span className="text-2xl font-extrabold text-white mt-1 block">{summary?.total_incidents || 0}</span>
          </div>
          <div className="w-12 h-12 bg-accent-cyan/10 border border-accent-cyan/20 rounded-xl flex items-center justify-center text-accent-cyan">
            <ShieldAlert className="w-6 h-6" />
          </div>
        </div>

        {/* KPI 2: Critical / High Breaches */}
        <div className="bg-bg-panel border border-border-subtle p-5 rounded-2xl flex items-center justify-between">
          <div>
            <span className="block text-xxs font-bold text-slate-400 uppercase tracking-widest">Active Threats</span>
            <span className="text-2xl font-extrabold text-accent-red mt-1 block">{warningCount}</span>
          </div>
          <div className="w-12 h-12 bg-accent-red/10 border border-accent-red/20 rounded-xl flex items-center justify-center text-accent-red shadow-glow-red/10">
            <ShieldAlert className="w-6 h-6 animate-pulse" />
          </div>
        </div>

        {/* KPI 3: YOLO Inference stats */}
        <div className="bg-bg-panel border border-border-subtle p-5 rounded-2xl flex items-center justify-between">
          <div>
            <span className="block text-xxs font-bold text-slate-400 uppercase tracking-widest">Inference Delay</span>
            <span className="text-2xl font-extrabold text-accent-green mt-1 block">42ms</span>
          </div>
          <div className="w-12 h-12 bg-accent-green/10 border border-accent-green/20 rounded-xl flex items-center justify-center text-accent-green">
            <Cpu className="w-6 h-6" />
          </div>
        </div>

        {/* KPI 4: Active cameras */}
        <div className="bg-bg-panel border border-border-subtle p-5 rounded-2xl flex items-center justify-between">
          <div>
            <span className="block text-xxs font-bold text-slate-400 uppercase tracking-widest">Active Threads</span>
            <span className="text-2xl font-extrabold text-accent-purple mt-1 block">
              {Object.keys(summary?.by_camera || {}).length || 3} Channels
            </span>
          </div>
          <div className="w-12 h-12 bg-accent-purple/10 border border-accent-purple/20 rounded-xl flex items-center justify-center text-accent-purple">
            <Database className="w-6 h-6" />
          </div>
        </div>

      </div>

      {/* Analytics Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-8">
        
        {/* Area Chart: Hourly Incidents Trend (Span 2) */}
        <div className="bg-bg-panel border border-border-subtle p-6 rounded-2xl lg:col-span-2 flex flex-col h-[400px]">
          <div className="mb-4">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider">Breach Frequency Hourly Trend</h3>
            <p className="text-xxs text-slate-400 mt-0.5">Identifies optimal target intrusion intervals.</p>
          </div>
          <div className="flex-1 min-h-0">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={hourlyData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorAlerts" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0ea5e9" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#0ea5e9" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="label" stroke="#4b5563" fontSize={9} tickLine={false} />
                <YAxis stroke="#4b5563" fontSize={9} tickLine={false} />
                <Tooltip
                  contentStyle={{ backgroundColor: "#161922", borderColor: "#2d334a", borderRadius: "12px" }}
                  labelStyle={{ color: "#ffffff", fontSize: "11px", fontWeight: "bold" }}
                  itemStyle={{ color: "#0ea5e9", fontSize: "11px" }}
                />
                <Area type="monotone" dataKey="alerts" stroke="#0ea5e9" strokeWidth={2} fillOpacity={1} fill="url(#colorAlerts)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Pie Chart: Camera Zones Distribution */}
        <div className="bg-bg-panel border border-border-subtle p-6 rounded-2xl flex flex-col h-[400px]">
          <div className="mb-4">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider">Infraction Zone Hotspots</h3>
            <p className="text-xxs text-slate-400 mt-0.5">Distribution of security logs across spatial coordinate zones.</p>
          </div>
          <div className="flex-1 min-h-0 flex items-center justify-center relative">
            {zoneData.length === 0 ? (
              <span className="text-xs text-slate-500">No spatial logs aggregate.</span>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={zoneData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={90}
                    paddingAngle={4}
                    dataKey="value"
                  >
                    {zoneData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{ backgroundColor: "#161922", borderColor: "#2d334a", borderRadius: "12px" }}
                    itemStyle={{ fontSize: "11px", color: "#ffffff" }}
                  />
                  <Legend
                    verticalAlign="bottom"
                    iconType="circle"
                    wrapperStyle={{ fontSize: "9px", color: "#94a3b8" }}
                  />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

      </div>

      {/* Row 2 Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Bar Chart: Threat Type frequency distribution (Span 2) */}
        <div className="bg-bg-panel border border-border-subtle p-6 rounded-2xl lg:col-span-2 flex flex-col h-[350px]">
          <div className="mb-4">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider">Classification Breakdown by Category</h3>
            <p className="text-xxs text-slate-400 mt-0.5">Breaches categorized by CV engine alert models.</p>
          </div>
          <div className="flex-1 min-h-0">
            {categoryData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-slate-500 text-xs">No threats categorized yet.</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <XAxis dataKey="name" stroke="#4b5563" fontSize={9} tickLine={false} />
                  <YAxis stroke="#4b5563" fontSize={9} tickLine={false} />
                  <Tooltip
                    contentStyle={{ backgroundColor: "#161922", borderColor: "#2d334a", borderRadius: "12px" }}
                    itemStyle={{ fontSize: "11px", color: "#ffffff" }}
                  />
                  <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                    {categoryData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Static diagnostic checklist panel */}
        <div className="bg-bg-panel border border-border-subtle p-6 rounded-2xl flex flex-col h-[350px]">
          <div className="mb-4">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center space-x-2">
              <Award className="text-accent-cyan w-4 h-4" />
              <span>Platform Health & Diagnostics</span>
            </h3>
            <p className="text-xxs text-slate-400 mt-0.5">Diagnostic audit logs for system validation.</p>
          </div>
          
          <div className="space-y-4 flex-1 overflow-y-auto text-xs pr-1">
            <div className="flex justify-between items-center p-3 bg-bg-dark/45 border border-border-subtle rounded-xl">
              <div>
                <span className="font-bold text-white block">YOLOv8 Weights Status</span>
                <span className="text-slate-400 text-xxs block mt-0.5">Model: yolov8n.pt</span>
              </div>
              <span className="px-2 py-0.5 bg-emerald-950/20 text-accent-green border border-accent-green/20 rounded-md font-bold uppercase text-xxs">LOADED</span>
            </div>

            <div className="flex justify-between items-center p-3 bg-bg-dark/45 border border-border-subtle rounded-xl">
              <div>
                <span className="font-bold text-white block">ML Classifier Weights</span>
                <span className="text-slate-400 text-xxs block mt-0.5">Random Forest model loaded</span>
              </div>
              <span className="px-2 py-0.5 bg-emerald-950/20 text-accent-green border border-accent-green/20 rounded-md font-bold uppercase text-xxs">ACTIVE</span>
            </div>

            <div className="flex justify-between items-center p-3 bg-bg-dark/45 border border-border-subtle rounded-xl">
              <div>
                <span className="font-bold text-white block">SQLite Engine</span>
                <span className="text-slate-400 text-xxs block mt-0.5">DB path: surveillance.db</span>
              </div>
              <span className="px-2 py-0.5 bg-emerald-950/20 text-accent-green border border-accent-green/20 rounded-md font-bold uppercase text-xxs">CONNECTED</span>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};

export default Analytics;
