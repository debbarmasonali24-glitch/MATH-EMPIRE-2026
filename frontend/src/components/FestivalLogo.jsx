import { useEffect, useState } from "react";
import { api } from "../lib/api";

export const FESTIVAL_EVENTS = {
  1: { name: "New Year & Republic Day", wish: "Happy New Year & Republic Day!", badge: "🇮🇳", color: "#ff9933", glow: "rgba(255,153,51,0.45)", type: "tricolor" },
  2: { name: "Saraswati Puja", wish: "Happy Saraswati Puja!", badge: "🌼", color: "#eab308", glow: "rgba(234,179,8,0.45)", type: "lotus" },
  3: { name: "Holi", wish: "Happy Holi — Festival of Colors!", badge: "🎨", color: "#ec4899", glow: "rgba(236,72,153,0.45)", type: "holi" },
  4: { name: "Poila Baisakh & Baisakhi", wish: "Shubho Noboborsho & Baisakhi!", badge: "🪔", color: "#ef4444", glow: "rgba(239,68,68,0.45)", type: "diya" },
  5: { name: "Buddha Purnima & Rabindra Jayanti", wish: "Warm Festive Wishes!", badge: "☀️", color: "#f59e0b", glow: "rgba(245,158,11,0.45)", type: "sun" },
  6: { name: "Rath Yatra & Monsoon", wish: "Happy Rath Yatra!", badge: "🌿", color: "#16a34a", glow: "rgba(22,163,74,0.45)", type: "leaf" },
  7: { name: "Guru Purnima", wish: "Happy Guru Purnima!", badge: "🙏", color: "#d4af37", glow: "rgba(212,175,55,0.5)", type: "crown" },
  8: { name: "Independence Day & Rakhi", wish: "Happy Independence Day!", badge: "🇮🇳", color: "#15803d", glow: "rgba(22,163,74,0.45)", type: "tricolor" },
  9: { name: "Teachers' Day & Ganesh Chaturthi", wish: "Happy Teachers' Day!", badge: "🎓", color: "#1d4ed8", glow: "rgba(29,78,216,0.45)", type: "gradcap" },
  10: { name: "Durga Puja, Navratri & Diwali", wish: "Shubho Sharodiya & Happy Diwali!", badge: "🪔", color: "#d97706", glow: "rgba(217,119,6,0.55)", type: "diya" },
  11: { name: "Children's Day & Guru Nanak Jayanti", wish: "Happy Children's Day!", badge: "⭐", color: "#7c3aed", glow: "rgba(124,58,237,0.45)", type: "star" },
  12: { name: "Christmas & Winter Fest", wish: "Merry Christmas!", badge: "🎄", color: "#dc2626", glow: "rgba(220,38,38,0.5)", type: "santacap" },
};

let cachedCfg = null;
let cachedAt = 0;

export function useFestivalEvent() {
  const [cfg, setCfg] = useState(cachedCfg || { mode: "auto", month: 0, custom_wish: "" });

  useEffect(() => {
    const now = Date.now();
    if (cachedCfg && now - cachedAt < 60_000) {
      setCfg(cachedCfg);
      return;
    }
    api
      .get("/festival/settings")
      .then((r) => {
        cachedCfg = r.data || { mode: "auto", month: 0, custom_wish: "" };
        cachedAt = Date.now();
        setCfg(cachedCfg);
      })
      .catch(() => {});
  }, []);

  if (cfg.mode === "off") return null;
  const activeMonth = cfg.mode === "override" && cfg.month >= 1 && cfg.month <= 12 ? cfg.month : new Date().getMonth() + 1;
  const ev = FESTIVAL_EVENTS[activeMonth];
  if (!ev) return null;
  return {
    ...ev,
    month: activeMonth,
    wish: cfg.custom_wish || ev.wish,
  };
}

function SantaCap3D() {
  return (
    <svg
      viewBox="0 0 64 42"
      className="absolute -top-3.5 -left-2 w-8 h-6 pointer-events-none -rotate-12"
      style={{ filter: "drop-shadow(0 3px 5px rgba(0,0,0,0.35))" }}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="meSantaRed" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ef4444" />
          <stop offset="60%" stopColor="#dc2626" />
          <stop offset="100%" stopColor="#991b1b" />
        </linearGradient>
        <linearGradient id="meFur" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#e2e8f0" />
        </linearGradient>
      </defs>
      <path d="M8 31 C16 4, 43 3, 53 18 C50 21, 46 21, 44 19 C38 14, 24 16, 20 31 Z" fill="url(#meSantaRed)" />
      <rect x="6" y="27" width="38" height="8" rx="4" fill="url(#meFur)" />
      <circle cx="53" cy="20" r="5.5" fill="url(#meFur)" />
    </svg>
  );
}

function GradCap3D() {
  return (
    <svg viewBox="0 0 64 36" className="absolute -top-3 left-1/2 -translate-x-1/2 w-8 h-5 pointer-events-none" style={{ filter: "drop-shadow(0 3px 4px rgba(0,0,0,0.35))" }} aria-hidden="true">
      <polygon points="32,2 60,14 32,26 4,14" fill="#0f172a" stroke="#eab308" strokeWidth="1.6" />
      <line x1="52" y1="18" x2="52" y2="31" stroke="#eab308" strokeWidth="2.2" />
      <circle cx="52" cy="31" r="2.8" fill="#facc15" />
    </svg>
  );
}

function Crown3D() {
  return (
    <svg viewBox="0 0 64 34" className="absolute -top-3 left-1/2 -translate-x-1/2 w-7 h-4 pointer-events-none" style={{ filter: "drop-shadow(0 2px 4px rgba(217,119,6,0.55))" }} aria-hidden="true">
      <path d="M6 28 L12 8 L24 18 L32 4 L40 18 L52 8 L58 28 Z" fill="#f59e0b" stroke="#fef3c7" strokeWidth="1.5" />
      <rect x="6" y="26" width="52" height="5" rx="2" fill="#b45309" />
    </svg>
  );
}

export default function FestivalLogo({ src, alt = "Math Empire", className = "h-10", showWish = false }) {
  const ev = useFestivalEvent();

  return (
    <span
      className="relative inline-flex items-center shrink-0"
      title={ev ? `${ev.name} — ${ev.wish}` : alt}
      style={{ perspective: "400px" }}
    >
      <span
        className="relative inline-flex items-center justify-center rounded-full transition-transform duration-500 hover:scale-105"
        style={{
          transformStyle: "preserve-3d",
          boxShadow: ev
            ? `0 8px 20px -6px ${ev.glow}, inset 0 1px 0 rgba(255,255,255,0.6)`
            : "0 6px 14px -6px rgba(15,23,42,0.35)",
          background: ev
            ? `radial-gradient(circle at 30% 30%, rgba(255,255,255,0.9), rgba(248,250,252,0.95) 70%)`
            : "transparent",
          padding: ev ? "2px" : "0",
          border: ev ? `1.5px solid ${ev.color}66` : "none",
        }}
      >
        {ev?.type === "tricolor" && (
          <span className="absolute -top-2 inset-x-1 h-1.5 rounded-full overflow-hidden flex pointer-events-none shadow-sm">
            <span className="flex-1 bg-[#ff9933]" />
            <span className="flex-1 bg-white" />
            <span className="flex-1 bg-[#138808]" />
          </span>
        )}
        {ev?.type === "santacap" && <SantaCap3D />}
        {ev?.type === "gradcap" && <GradCap3D />}
        {ev?.type === "crown" && <Crown3D />}
        {src ? (
          <img
            src={src}
            alt={alt}
            className={`${className} rounded-full object-contain`}
            style={{ width: "auto" }}
          />
        ) : (
          <span className="w-9 h-9 rounded-full border border-[#b45309]/50 bg-[#fffbeb] flex items-center justify-center font-display text-xl font-bold text-[#b45309]">Σ</span>
        )}
        {ev && !["santacap", "gradcap", "crown", "tricolor"].includes(ev.type) && (
          <span className="absolute -top-2 -right-2 text-[12px] leading-none pointer-events-none drop-shadow-md">
            {ev.badge}
          </span>
        )}
      </span>
      {showWish && ev && (
        <span
          className="ml-2.5 text-[11px] font-semibold px-2.5 py-0.5 rounded-full border whitespace-nowrap shadow-sm"
          style={{
            background: `${ev.color}18`,
            borderColor: `${ev.color}55`,
            color: ev.color,
          }}
        >
          {ev.badge} {ev.wish}
        </span>
      )}
    </span>
  );
}
