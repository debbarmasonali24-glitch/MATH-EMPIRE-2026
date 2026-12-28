import { createContext, useContext, useEffect, useState, useCallback } from "react";
import { api, getToken } from "./api";

const AuthCtx = createContext(null);
const ADMIN_BACKUP_KEY = "me_admin_token";

export function AuthProvider({ children }) {
  const [user, setUser] = useState(getToken() ? null : false);

  const refresh = useCallback(async () => {
    if (!getToken()) {
      setUser(false);
      return;
    }
    try {
      const { data } = await api.get("/auth/me");
      setUser(data);
    } catch {
      const adminToken = localStorage.getItem(ADMIN_BACKUP_KEY);
      if (adminToken) {
        localStorage.setItem("me_token", adminToken);
        localStorage.removeItem(ADMIN_BACKUP_KEY);
        try {
          const { data } = await api.get("/auth/me");
          setUser(data);
          return;
        } catch {}
      }
      localStorage.removeItem("me_token");
      setUser(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const login = async (identifier, password) => {
    const { data } = await api.post("/auth/login", { identifier, password });
    localStorage.removeItem(ADMIN_BACKUP_KEY);
    localStorage.setItem("me_token", data.token);
    setUser(data.user);
    return data.user;
  };

  const enterMasterAccess = async (targetUserId, masterCode) => {
    if (!user || user.role !== "super_admin" || user._master_access) {
      throw new Error("Only the original Advanced Admin can use Master Access.");
    }
    const { data } = await api.post("/master-access", {
      target_user_id: targetUserId,
      master_code: masterCode
    });

    // Preserve the original Advanced Admin token before switching.
    if (!localStorage.getItem(ADMIN_BACKUP_KEY)) {
      localStorage.setItem(ADMIN_BACKUP_KEY, getToken());
    }
    localStorage.setItem("me_token", data.token);
    setUser({
      ...data.user,
      _master_access: true,
      _master_actor_id: user.id
    });
    return data;
  };

  const exitMasterAccess = async () => {
    const returnToScanner = sessionStorage.getItem("me_return_to_scanner") === "1";
    sessionStorage.removeItem("me_return_to_scanner");
    const adminToken = localStorage.getItem(ADMIN_BACKUP_KEY);
    if (!adminToken) {
      localStorage.removeItem("me_token");
      setUser(false);
      window.location.hash = "#/login";
      return;
    }
    localStorage.setItem("me_token", adminToken);
    localStorage.removeItem(ADMIN_BACKUP_KEY);
    try {
      const { data } = await api.get("/auth/me");
      setUser(data);
      window.location.hash = returnToScanner ? "#/admin-scanner-app" : "#/dashboard";
    } catch {
      localStorage.removeItem("me_token");
      setUser(false);
      window.location.hash = "#/login";
    }
  };

  const logout = () => {
    localStorage.removeItem("me_token");
    localStorage.removeItem(ADMIN_BACKUP_KEY);
    setUser(false);
  };

  const can = (...perms) =>
    !!user && (user.role === "super_admin" || perms.some((p) => user.permissions?.includes(p)));

  return (
    <AuthCtx.Provider value={{
      user, setUser, login, logout, refresh, can,
      enterMasterAccess, exitMasterAccess
    }}>
      {children}
    </AuthCtx.Provider>
  );
}

export const useAuth = () => useContext(AuthCtx);

export const PANEL_NAMES = {
  super_admin: "Advanced Admin Panel",
  admin: "Admin Panel",
  management: "Management Team Panel",
  teacher: "Teacher Panel",
};
