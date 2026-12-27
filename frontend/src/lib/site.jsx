import { createContext, useContext, useEffect, useState, useCallback } from "react";
import { api } from "./api";

const SiteCtx = createContext(null);

export function themeVars(theme = {}) {
  return {
    "--me-navy": theme.navy,
    "--me-charcoal": theme.charcoal,
    "--me-ivory": theme.ivory,
    "--me-gold": theme.gold,
    "--me-text": theme.text,
    "--me-muted": theme.muted,
    "--me-heading-font": `"${theme.headingFont || "Cinzel"}", serif`,
    "--me-body-font": `"${theme.bodyFont || "Plus Jakarta Sans"}", sans-serif`,
    "--me-btn-radius": `${theme.buttonRadius ?? 999}px`,
    "--me-card-radius": `${theme.cardRadius ?? 6}px`,
    "--me-btn-hover": theme.buttonHover,
  };
}

export const FONT_OPTIONS = ["Cinzel", "Plus Jakarta Sans", "Cormorant Garamond", "Playfair Display", "Libre Baskerville", "Fraunces", "EB Garamond",
  "IBM Plex Sans", "Manrope", "Outfit", "Source Sans 3", "Lora", "Spectral", "DM Serif Display"];

export function loadFont(name) {
  if (!name) return;
  const id = `font-${name.replace(/\s/g, "-")}`;
  if (document.getElementById(id)) return;
  const l = document.createElement("link");
  l.id = id;
  l.rel = "stylesheet";
  l.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(name)}:wght@400;500;600;700&display=swap`;
  document.head.appendChild(l);
}

export function SiteProvider({ children }) {
  const [site, setSite] = useState(() => {
    try {
      const raw = sessionStorage.getItem("me_site_cache");
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [error, setError] = useState(false);
  const load = useCallback(async () => {
    try {
      const { data } = await api.get("/site/public");
      setSite(data);
      try { sessionStorage.setItem("me_site_cache", JSON.stringify(data)); } catch {}
      loadFont(data.settings.theme?.headingFont);
      loadFont(data.settings.theme?.bodyFont);
    } catch {
      setError(true);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);
  return <SiteCtx.Provider value={{ site, error, reload: load }}>{children}</SiteCtx.Provider>;
}

export const useSite = () => useContext(SiteCtx);
