// Who is signed in, as confirmed by the server (F3).
//
// The UI never trusts localStorage for identity or role: on load it restores
// the session from the httpOnly refresh cookie and asks /users/me. Hiding
// admin pages is cosmetic; the backend enforces every permission.

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api, loginFlow, refreshSession, setAccessToken, setAuthLostHandler } from "../lib/apiClient";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState("loading"); // loading | authenticated | anonymous

  const loadProfile = useCallback(async () => {
    const me = await api.me();
    setUser(me);
    setStatus("authenticated");
    return me;
  }, []);

  useEffect(() => {
    let cancelled = false;
    setAuthLostHandler(() => {
      setAccessToken(null);
      setUser(null);
      setStatus("anonymous");
    });
    refreshSession()
      .then((session) => (session && !cancelled ? loadProfile() : null))
      .catch(() => null)
      .finally(() => {
        if (!cancelled) setStatus((s) => (s === "loading" ? "anonymous" : s));
      });
    return () => {
      cancelled = true;
    };
  }, [loadProfile]);

  // Called with the response of any endpoint that creates a session
  const completeLogin = useCallback(
    async (session) => {
      loginFlow.clear();
      setAccessToken(session.access_token);
      return loadProfile();
    },
    [loadProfile],
  );

  const logout = useCallback(async () => {
    try {
      await api.logout(); // revoke the session server-side (F15)
    } catch {
      // already expired: nothing to revoke
    }
    setAccessToken(null);
    loginFlow.clear();
    setUser(null);
    setStatus("anonymous");
  }, []);

  const value = useMemo(
    () => ({
      user,
      status,
      isAdmin: user?.role === "ADMIN",
      canOperate: user?.role === "ADMIN" || user?.role === "OPERATOR",
      completeLogin,
      logout,
      reload: loadProfile,
    }),
    [user, status, completeLogin, logout, loadProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  return useContext(AuthContext);
}
