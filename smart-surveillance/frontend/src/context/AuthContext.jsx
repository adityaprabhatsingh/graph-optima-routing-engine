import React, { createContext, useContext, useState, useEffect } from "react";
import api from "../services/api";

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Check user authentication status on mount (silent login verification)
  const checkAuth = async () => {
    try {
      setLoading(true);
      const res = await api.get("/auth/me");
      setUser(res.data);
      setError(null);
    } catch (err) {
      setUser(null);
      // Silence typical 401 warnings on boot before user logs in
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    checkAuth();
  }, []);

  const login = async (username, password) => {
    try {
      setError(null);
      setLoading(true);
      
      // Make login request
      await api.post("/auth/login", { username, password });
      
      // Fetch user profile info on successful login
      const profileRes = await api.get("/auth/me");
      setUser(profileRes.data);
      return profileRes.data;
    } catch (err) {
      const msg = err.response?.data?.detail || "Authentication failed. Check credentials.";
      setError(msg);
      throw new Error(msg);
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    try {
      setLoading(true);
      await api.post("/auth/logout");
    } catch (err) {
      console.error("Logout error on server side:", err);
    } finally {
      setUser(null);
      setError(null);
      setLoading(false);
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, error, login, logout, checkAuth }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
