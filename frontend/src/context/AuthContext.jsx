import { createContext, useCallback, useContext, useEffect, useState } from "react";
import api from "../api/client";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [lecturer, setLecturer] = useState(null);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [loading, setLoading] = useState(true);

  const refreshSession = useCallback(async () => {
    setLoading(true);
    try {
      const setupRes = await api.get("/auth/setup-status");
      const setupRequired = Boolean(setupRes.data?.needs_setup);
      setNeedsSetup(setupRequired);

      if (setupRequired) {
        setLecturer(null);
        return;
      }

      try {
        const meRes = await api.get("/auth/me");
        setLecturer(meRes.data?.lecturer || null);
      } catch {
        setLecturer(null);
      }
    } catch {
      setLecturer(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshSession();
  }, [refreshSession]);

  const login = async (email, password, remember = true) => {
    const res = await api.post("/auth/login", { email, password, remember });
    setLecturer(res.data.lecturer);
    setNeedsSetup(false);
    return res.data;
  };

  const setupInitialLecturer = async (name, email, password) => {
    const res = await api.post("/auth/setup", { name, email, password });
    setLecturer(res.data.lecturer);
    setNeedsSetup(false);
    return res.data;
  };

  const logout = async () => {
    try {
      await api.post("/auth/logout");
    } finally {
      setLecturer(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        lecturer,
        needsSetup,
        loading,
        login,
        setupInitialLecturer,
        logout,
        refreshSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
