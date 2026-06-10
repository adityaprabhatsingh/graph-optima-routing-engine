import React, { useState } from "react";
import { ShieldAlert, Lock, User, Terminal } from "lucide-react";
import { useAuth } from "../context/AuthContext";

const Login = () => {
  const { login, error: authError } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!username || !password) {
      setError("Please enter both username and password.");
      return;
    }

    try {
      setError(null);
      setLoading(true);
      await login(username, password);
    } catch (err) {
      setError(err.message || "Invalid credentials. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleQuickFill = (u, p) => {
    setUsername(u);
    setPassword(p);
  };

  return (
    <div className="min-h-screen bg-bg-dark flex items-center justify-center relative overflow-hidden px-4">
      {/* Visual background decorations */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-accent-cyan/5 rounded-full blur-3xl pointer-events-none"></div>
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-accent-purple/5 rounded-full blur-3xl pointer-events-none"></div>

      <div className="max-w-md w-full">
        {/* Logo and Brand */}
        <div className="text-center mb-8">
          <div className="inline-flex w-16 h-16 rounded-2xl bg-gradient-to-tr from-accent-cyan to-accent-purple items-center justify-center shadow-glow-cyan mb-4">
            <ShieldAlert className="text-white w-9 h-9" />
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-white">OptimaGuard Live</h1>
          <p className="text-sm text-slate-400 mt-2">
            Secure Smart Surveillance & Threat Detection Console
          </p>
        </div>

        {/* Login Card */}
        <div className="bg-bg-panel border border-border-subtle p-8 rounded-2xl shadow-2xl relative">
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Input Username */}
            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                Username
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <User className="text-slate-500 w-5 h-5" />
                </span>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="block w-full pl-10 pr-4 py-3 bg-bg-dark border border-border-subtle focus:border-accent-cyan rounded-xl text-white placeholder-slate-500 text-sm focus:outline-none transition-all duration-200"
                  placeholder="admin"
                />
              </div>
            </div>

            {/* Input Password */}
            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                Password
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Lock className="text-slate-500 w-5 h-5" />
                </span>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="block w-full pl-10 pr-4 py-3 bg-bg-dark border border-border-subtle focus:border-accent-cyan rounded-xl text-white placeholder-slate-500 text-sm focus:outline-none transition-all duration-200"
                  placeholder="••••••••"
                />
              </div>
            </div>

            {/* Error Message Display */}
            {(error || authError) && (
              <div className="p-3 bg-red-950/30 border border-accent-red/30 rounded-xl flex items-start space-x-2 text-accent-red text-xs">
                <span>⚠️</span>
                <span>{error || authError}</span>
              </div>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 px-4 bg-gradient-to-r from-accent-cyan to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white rounded-xl font-bold tracking-wide shadow-glow-cyan transition-all duration-300 disabled:opacity-50 flex justify-center items-center space-x-2"
            >
              {loading ? (
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
              ) : (
                <>
                  <ShieldAlert className="w-5 h-5" />
                  <span>Authorize & Access Console</span>
                </>
              )}
            </button>
          </form>

          {/* Quick-fill helper badges */}
          <div className="mt-8 pt-6 border-t border-border-subtle">
            <div className="flex items-center space-x-2 mb-3 text-slate-400 text-xs font-semibold uppercase tracking-wider">
              <Terminal className="w-4 h-4 text-accent-cyan" />
              <span>Developer Sandbox Credentials</span>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => handleQuickFill("admin", "admin123")}
                className="p-2.5 bg-bg-dark hover:bg-bg-subtle border border-border-subtle hover:border-accent-cyan/50 text-left rounded-lg text-xs transition-all duration-200"
              >
                <div className="font-bold text-white text-xxs">ADMIN ACCOUNT</div>
                <div className="text-slate-400 mt-1">u: admin | p: admin123</div>
              </button>
              <button
                type="button"
                onClick={() => handleQuickFill("viewer", "viewer123")}
                className="p-2.5 bg-bg-dark hover:bg-bg-subtle border border-border-subtle hover:border-accent-purple/50 text-left rounded-lg text-xs transition-all duration-200"
              >
                <div className="font-bold text-white text-xxs">VIEWER ACCOUNT</div>
                <div className="text-slate-400 mt-1">u: viewer | p: viewer123</div>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
