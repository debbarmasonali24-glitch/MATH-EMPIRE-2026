import { useEffect, useState } from "react";
import { api } from "../lib/api";

export const FESTIVAL_EVENTS = {
  1: { name: "New Year & Republic Day", wish: "Happy New Year & Republic Day!", badge: "🇮🇳", color: "#ea580c", glow: "rgba(255,153,51,0.55)", type: "tricolor" },
  2: { name: "Saraswati Puja", wish: "Happy Saraswati Puja!", badge: "🌼", color: "#ca8a04", glow: "rgba(234,179,8,0.55)", type: "lotus" },
  3: { name: "Holi", wish: "Happy Holi — Festival of Colors!", badge: "🎨", color: "#db2777", glow: "rgba(236,72,153,0.55)", type: "holi" },
  4: { name: "Poila Baisakh & Baisakhi", wish: "Shubho Noboborsho & Baisakhi!", badge: "🪔", color: "#dc2626", glow: "rgba(239,68,68,0.55)", type: "diya" },
  5: { name: "Buddha Purnima & Rabindra Jayanti", wish: "Warm Festive Wishes!", badge: "☀️", color: "#d97706", glow: "rgba(245,158,11,0.55)", type: "sun" },
  6: { name: "Rath Yatra & Monsoon", wish: "Happy Rath Yatra!", badge: "🌿", color: "#15803d", glow: "rgba(22,163,74,0.55)", type: "leaf" },
  7: { name: "Guru Purnima", wish: "Happy Guru Purnima!", badge: "🙏", color: "#b45309", glow: "rgba(212,175,55,0.65)", type: "crown" },
  8: { name: "Independence Day & Rakhi", wish: "Happy Independence Day!", badge: "🇮🇳", color: "#15803d", glow: "rgba(22,163,74,0.55)", type: "tricolor" },
  9: { name: "Teachers' Day & Ganesh Chaturthi", wish: "Happy Teachers' Day!", badge: "🎓", color: "#1d4ed8", glow: "rgba(29,78,216,0.55)", type: "gradcap" },
  10: { name: "Durga Puja, Navratri & Diwali", wish: "Shubho Sharodiya & Happy Diwali!", badge: "🪔", color: "#b45309", glow: "rgba(245,158,11,0.65)", type: "diya" },
  11: { name: "Children's Day & Guru Nanak Jayanti", wish: "Happy Children's Day!", badge: "⭐", color: "#6d28d9", glow: "rgba(124,58,237,0.55)", type: "star" },
  12: { name: "Christmas & Winter Fest", wish: "Merry Christmas!", badge: "🎄", color: "#b91c1c", glow: "rgba(220,38,38,0.6)", type: "santacap" },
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
      viewBox="0 0 72 48"
      className="absolute -top-4 -left-2.5 w-9 h-7 pointer-events-none -rotate-12"
      style={{ filter: "drop-shadow(0 5px 6px rgba(153,27,27,0.45))" }}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="meSantaRed3d" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ff6b6b" />
          <stop offset="45%" stopColor="#dc2626" />
          <stop offset="100%" stopColor="#7f1d1d" />
        </linearGradient>
        <radialGradient id="mePom3d" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#cbd5e1" />
        </radialGradient>
        <linearGradient id="meFur3d" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#e2e8f0" />
        </linearGradient>
      </defs>
      <path d="M9 35 C18 3, 47 2, 58 20 C55 24, 50 24, 47 21 C41 15, 27 17, 22 35 Z" fill="url(#meSantaRed3d)" />
      <path d="M18 24 C22 12, 34 9, 44 13" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="2.5" strokeLinecap="round" />
      <rect x="6" y="30" width="42" height="10" rx="5" fill="url(#meFur3d)" stroke="#e2e8f0" strokeWidth="0.6" />
      <circle cx="59" cy="22" r="6.5" fill="url(#mePom3d)" />
    </svg>
  );
}

function GradCap3D() {
  return (
    <svg viewBox="0 0 68 38" className="absolute -top-3.5 left-1/2 -translate-x-1/2 w-9 h-6 pointer-events-none" style={{ filter: "drop-shadow(0 4px 5px rgba(15,23,42,0.4))" }} aria-hidden="true">
      <defs>
        <linearGradient id="meGradTop" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#334155" />
          <stop offset="100%" stopColor="#0f172a" />
        </linearGradient>
      </defs>
      <polygon points="34,2 64,15 34,28 4,15" fill="url(#meGradTop)" stroke="#facc15" strokeWidth="1.8" />
      <line x1="55" y1="19" x2="55" y2="33" stroke="#eab308" strokeWidth="2.5" />
      <circle cx="55" cy="33" r="3.2" fill="#fde047" />
    </svg>
  );
}

function Crown3D() {
  return (
    <svg viewBox="0 0 68 38" className="absolute -top-3.5 left-1/2 -translate-x-1/2 w-8 h-5 pointer-events-none" style={{ filter: "drop-shadow(0 4px 6px rgba(180,83,9,0.55))" }} aria-hidden="true">
      <defs>
        <linearGradient id="meCrown3d" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="55%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#b45309" />
        </linearGradient>
      </defs>
      <path d="M6 31 L12 8 L25 19 L34 3 L43 19 L56 8 L62 31 Z" fill="url(#meCrown3d)" stroke="#fffbeb" strokeWidth="1.5" />
      <rect x="6" y="28" width="56" height="6" rx="3" fill="#92400e" />
      <circle cx="34" cy="6" r="2.2" fill="#ffffff" />
    </svg>
  );
}

export default function FestivalLogo({ src, alt = "Math Empire", className = "h-10", showWish = false }) {
  const ev = useFestivalEvent();

  return (
    <span
      className="me-fest-wrap relative inline-flex items-center shrink-0"
      title={ev ? `${ev.name} — ${ev.wish}` : alt}
      style={{ perspective: "600px" }}
    >
      <style>{`
        @keyframes me3dFloat {
          0%, 100% { transform: perspective(600px) rotateY(-5deg) rotateX(2deg) translateY(0); }
          50% { transform: perspective(600px) rotateY(6deg) rotateX(-2deg) translateY(-2px); }
        }
        @keyframes meSparkle {
          0%, 100% { opacity: 0.3; transform: scale(0.75); }
          50% { opacity: 1; transform: scale(1.25); }
        }
      `}</style>
      <span
        className="relative inline-flex items-center justify-center rounded-full"
        style={{
          transformStyle: "preserve-3d",
          animation: ev ? "me3dFloat 4.5s ease-in-out infinite" : undefined,
          boxShadow: ev
            ? `0 10px 22px -6px ${ev.glow}, 0 2px 6px rgba(15,23,42,0.2), inset 0 2px 3px rgba(255,255,255,0.85)`
            : "0 6px 14px -6px rgba(15,23,42,0.3)",
          background: ev
            ? "linear-gradient(145deg, #ffffff 0%, #f8fafc 60%, #e2e8f0 100%)"
            : "transparent",
          padding: ev ? "3px" : "0",
          border: ev ? `2px solid ${ev.color}88` : "none",
        }}
      >
        {ev && (
          <>
            <span
              className="absolute -bottom-1 -left-1 w-2 h-2 rounded-full pointer-events-none"
              style={{ background: "#fde047", boxShadow: "0 0 8px #facc15", animation: "meSparkle 2.4s ease-in-out infinite" }}
            />
            <span
              className="absolute -bottom-0.5 -right-1 w-1.5 h-1.5 rounded-full pointer-events-none"
              style={{ background: "#ffffff", boxShadow: `0 0 6px ${ev.color}`, animation: "meSparkle 2.8s 0.8s ease-in-out infinite" }}
            />
          </>
        )}
        {ev?.type === "tricolor" && (
          <span className="absolute -top-2.5 inset-x-0.5 h-2 rounded-full overflow-hidden flex pointer-events-none shadow-md border border-white">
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
          <span className="w-9 h-9 rounded-full border-2 border-[#b45309]/50 bg-[#fffbeb] flex items-center justify-center font-display text-xl font-bold text-[#b45309]">Σ</span>
        )}
        {ev && !["santacap", "gradcap", "crown", "tricolor"].includes(ev.type) && (
          <span
            className="absolute -top-2.5 -right-2.5 text-[14px] leading-none pointer-events-none"
            style={{ filter: `drop-shadow(0 3px 5px ${ev.glow})` }}
          >
            {ev.badge}
          </span>
        )}
      </span>
      {showWish && ev && (
        <span
          className="ml-3 text-[11px] font-bold px-3 py-1 rounded-full border whitespace-nowrap shadow-sm"
          style={{
            background: `${ev.color}14`,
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
