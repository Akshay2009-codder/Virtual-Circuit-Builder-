import { createContext, useContext, useEffect, useState, useMemo, useCallback } from "react";
import client from "../api/client";

const AuthContext = createContext(null);
const USER_CACHE_KEY = "cl_user";

function readCachedUser() {
  try {
    const token = localStorage.getItem("cl_token");
    if (!token) return null;
    const raw = localStorage.getItem(USER_CACHE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveCachedUser(u) {
  try {
    if (u) localStorage.setItem(USER_CACHE_KEY, JSON.stringify(u));
    else localStorage.removeItem(USER_CACHE_KEY);
  } catch {
    // ignore
  }
}

export function AuthProvider({ children }) {
  const cachedUser = useMemo(() => readCachedUser(), []);
  const [user, setUser] = useState(cachedUser);
  // Only block rendering when we have a token but no cached user yet
  const [loading, setLoading] = useState(() => {
    const token = localStorage.getItem("cl_token");
    return Boolean(token && !cachedUser);
  });

  useEffect(() => {
    const token = localStorage.getItem("cl_token");
    if (!token) {
      setUser(null);
      saveCachedUser(null);
      setLoading(false);
      return;
    }
    let active = true;
    client
      .get("/auth/me")
      .then((res) => {
        if (!active) return;
        setUser(res.data.user);
        saveCachedUser(res.data.user);
      })
      .catch((err) => {
        if (!active) return;
        // Only clear session on explicit 401 so transient offline/cold-start keeps UI snappy
        if (err?.response?.status === 401) {
          localStorage.removeItem("cl_token");
          saveCachedUser(null);
          setUser(null);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (username, password) => {
    const res = await client.post("/auth/login", { username, password });
    localStorage.setItem("cl_token", res.data.token);
    saveCachedUser(res.data.user);
    setUser(res.data.user);
    return res.data;
  }, []);

  const adminLogin = useCallback(async (username, password) => {
    const res = await client.post("/admin/login", { username, password });
    localStorage.setItem("cl_token", res.data.token);
    saveCachedUser(res.data.user);
    setUser(res.data.user);
    return res.data;
  }, []);

  const register = useCallback(async (name, username, password) => {
    const res = await client.post("/auth/register", { name, username, password });
    localStorage.setItem("cl_token", res.data.token);
    saveCachedUser(res.data.user);
    setUser(res.data.user);
    return res.data;
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem("cl_token");
    saveCachedUser(null);
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({ user, loading, login, adminLogin, register, logout }),
    [user, loading, login, adminLogin, register, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
