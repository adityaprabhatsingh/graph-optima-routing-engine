import React from "react";
import { Eye, ShieldAlert, TrendingUp, Settings, LogOut, Shield, User } from "lucide-react";
import { useAuth } from "../context/AuthContext";

const Sidebar = ({ activePage, setActivePage }) => {
  const { user, logout } = useAuth();

  const navigationItems = [
    { id: "live", name: "Live Monitor", icon: Eye },
    { id: "incidents", name: "Incident Logs", icon: ShieldAlert },
    { id: "analytics", name: "Analytics", icon: TrendingUp },
    { id: "settings", name: "Settings", icon: Settings },
  ];

  return (
    <aside className="w-64 bg-bg-panel border-r border-border-subtle flex flex-col justify-between h-screen sticky top-0">
      <div>
        {/* Brand Header */}
        <div className="p-6 border-b border-border-subtle flex items-center space-x-3">
          <div className="w-10 h-10 rounded-lg bg-gradient-to-tr from-accent-cyan to-accent-purple flex items-center justify-center shadow-glow-cyan">
            <ShieldAlert className="text-white w-6 h-6 animate-pulse" />
          </div>
          <div>
            <h2 className="font-bold text-lg tracking-wide text-white">OptimaGuard</h2>
            <p className="text-xs text-slate-400 font-semibold uppercase tracking-widest">Surveillance Engine</p>
          </div>
        </div>

        {/* Navigation Items */}
        <nav className="mt-8 px-4 space-y-2">
          {navigationItems.map((item) => {
            const Icon = item.icon;
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActivePage(item.id)}
                className={`w-full flex items-center space-x-3 px-4 py-3.5 rounded-xl text-sm font-semibold transition-all duration-300 ${
                  isActive
                    ? "bg-bg-subtle text-accent-cyan border-l-4 border-accent-cyan shadow-glow-cyan"
                    : "text-slate-400 hover:bg-bg-subtle hover:text-slate-100 border-l-4 border-transparent"
                }`}
              >
                <Icon className={`w-5 h-5 transition-transform duration-300 ${isActive ? "scale-110" : ""}`} />
                <span>{item.name}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* User Information and Logout */}
      {user && (
        <div className="p-4 border-t border-border-subtle bg-bg-dark/50">
          <div className="flex items-center space-x-3 mb-4">
            <div className="w-10 h-10 rounded-full bg-bg-subtle flex items-center justify-center border border-border-subtle">
              <User className="text-accent-cyan w-5 h-5" />
            </div>
            <div className="overflow-hidden">
              <h4 className="text-sm font-bold text-white truncate">{user.username}</h4>
              <div className="flex items-center space-x-1 mt-0.5">
                <Shield className="w-3.5 h-3.5 text-accent-purple" />
                <span className="text-xs text-accent-purple font-semibold uppercase tracking-wider">{user.role}</span>
              </div>
            </div>
          </div>
          <button
            onClick={logout}
            className="w-full flex items-center justify-center space-x-2 px-4 py-2.5 bg-red-950/20 hover:bg-red-950/45 text-accent-red border border-red-900/35 hover:border-accent-red/50 rounded-xl text-xs font-bold tracking-wider uppercase transition-all duration-200"
          >
            <LogOut className="w-4 h-4" />
            <span>Logout Session</span>
          </button>
        </div>
      )}
    </aside>
  );
};

export default Sidebar;
