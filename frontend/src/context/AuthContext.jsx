import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, clearStoredSession, expireSession } from "../lib/api.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const handleExpiredSession = () => {
      setUser(null);
      navigate("/login?session=expired", { replace: true });
    };
    window.addEventListener("alint:auth-expired", handleExpiredSession);
    return () => {
      window.removeEventListener("alint:auth-expired", handleExpiredSession);
    };
  }, [navigate]);

  useEffect(() => {
    let active = true;
    const restoreSession = async () => {
      const accessToken = localStorage.getItem("alint.access_token");
      const refreshToken = localStorage.getItem("alint.refresh_token");
      if (!accessToken && !refreshToken) {
        setLoading(false);
        return;
      }

      try {
        let currentAccessToken = accessToken;
        if (!currentAccessToken) {
          const session = await api("/auth/refresh", {
            method: "POST",
            body: { refresh_token: refreshToken },
            token: null,
          });
          localStorage.setItem("alint.access_token", session.access_token);
          localStorage.setItem("alint.refresh_token", session.refresh_token);
          currentAccessToken = session.access_token;
        }
        const profile = await api("/auth/me", { token: currentAccessToken });
        if (active) setUser(profile);
      } catch {
        expireSession();
      } finally {
        if (active) setLoading(false);
      }
    };

    restoreSession();
    return () => {
      active = false;
    };
  }, []);

  const saveSession = useCallback((session, profile) => {
    if (!session?.access_token || !session?.refresh_token) {
      throw new Error("Server tidak mengirim token sesi yang valid. Silakan coba lagi.");
    }
    if (!profile?.id) {
      throw new Error("Server tidak mengirim data user yang valid. Silakan coba lagi.");
    }

    localStorage.setItem("alint.access_token", session.access_token);
    localStorage.setItem("alint.refresh_token", session.refresh_token);
    setUser(profile);
  }, []);

  const login = useCallback(async (identifier, password) => {
    const result = await api("/auth/login", {
      method: "POST",
      body: { identifier, password },
      token: null,
    });
    saveSession(result.session, result.user);
    return result.user;
  }, [saveSession]);

  const loginWithGoogle = useCallback(async (credential) => {
    const result = await api("/auth/google", {
      method: "POST",
      body: { credential },
      token: null,
    });
    saveSession(result.session, result.user);
    return result.user;
  }, [saveSession]);

  const register = useCallback(async ({ name, email, password }) => {
    const result = await api("/auth/register", {
      method: "POST",
      body: { name, email, password },
      token: null,
    });
    saveSession(result.session, result.user);
    return result.user;
  }, [saveSession]);

  const updateProfile = useCallback(async (changes) => {
    const profile = await api("/auth/me", { method: "PUT", body: changes });
    setUser(profile);
    return profile;
  }, []);

  const logout = useCallback(async () => {
    const refreshToken = localStorage.getItem("alint.refresh_token");
    try {
      if (refreshToken) {
        await api("/auth/logout", {
          method: "POST",
          body: { refresh_token: refreshToken },
          token: null,
        });
      }
    } finally {
      clearStoredSession();
      setUser(null);
    }
  }, []);

  const value = useMemo(
    () => ({ user, loading, login, loginWithGoogle, register, logout, updateProfile }),
    [user, loading, login, loginWithGoogle, register, logout, updateProfile],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth harus digunakan di dalam AuthProvider.");
  return context;
}
