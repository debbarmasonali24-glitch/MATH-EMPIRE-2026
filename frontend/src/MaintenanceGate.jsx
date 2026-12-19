
import React, { useEffect, useState } from "react";
import MaintenancePage from "./MaintenancePage";
import { api } from "./lib/api";

export default function MaintenanceGate({ children }) {
  const [settings, setSettings] = useState(null);

  useEffect(() => {
    let active = true;

    const checkMaintenance = async () => {
      try {
        const { data } = await api.get("/maintenance/status");

        if (active) {
          setSettings(data);
        }
      } catch (error) {
        console.error("Maintenance check failed:", error);

        if (active) {
          setSettings({ enabled: false, message: "" });
        }
      }
    };

    checkMaintenance();

    return () => {
      active = false;
    };
  }, []);

  if (settings === null) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        Loading...
      </div>
    );
  }

  if (settings.enabled) {
    return <MaintenancePage message={settings.message} />;
  }

  return children;
}
