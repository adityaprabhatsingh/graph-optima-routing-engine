import React, { useState } from "react";
import { AuthProvider, useAuth } from "./context/AuthContext";
import Sidebar from "./components/Sidebar";
import Login from "./pages/Login";
import LiveMonitor from "./pages/LiveMonitor";
import Incidents from "./pages/Incidents";
import Analytics from "./pages/Analytics";
import SettingsPage from "./pages/Settings";

const DashboardLayout = () => {
  const [activePage, setActivePage] = useState("live");

  const renderActivePage = () => {
    switch (activePage) {
      case "live":
        return <LiveMonitor />;
      case "incidents":
        return <Incidents />;
      case "analytics":
        return <Analytics />;
      case "settings":
        return <SettingsPage />;
      default:
        return <LiveMonitor />;
    }
  };

  return (
    <div className="flex h-screen bg-bg-dark text-slate-100 font-sans overflow-hidden">
      {/* Left Sidebar */}
      <Sidebar activePage={activePage} setActivePage={setActivePage} />

      {/* Main Panel Content */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden relative">
        {renderActivePage()}
      </main>
    </div>
  );
};

const AppContent = () => {
  const { user, loading } = useAuth();

  // Renders a loading dashboard placeholder on startup session check
  if (loading) {
    return (
      <div className="min-h-screen bg-bg-dark flex flex-col items-center justify-center text-slate-400">
        <div className="w-10 h-10 border-4 border-accent-cyan border-t-transparent rounded-full animate-spin mb-4"></div>
        <p className="text-xs font-semibold uppercase tracking-widest text-slate-500">Checking Security Authorization...</p>
      </div>
    );
  }

  // Redirect to Authentication wall if no active session
  if (!user) {
    return <Login />;
  }

  return <DashboardLayout />;
};

function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}

export default App;
