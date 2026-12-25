import { useEffect, useState } from "react";
import { api } from "../lib/api";

export const FESTIVAL_EVENTS = {
  1: { name: "New Year & Republic Day", wish: "Happy New Year!", badge: "🎉", color: "#ff9933", type: "party" },
  2: { name: "Saraswati Puja", wish: "Happy Saraswati Puja!", badge: "🌼", color: "#facc15", type: "flower" },
  3: { name: "Holi", wish: "Happy Holi!", badge: "🎨", color: "#ec4899", type: "holi" },
  4: { name: "Poila Baisakh", wish: "Shubho Noboborsho!", badge: "🪔", color: "#ef4444", type: "diya" },
  5: { name: "Rabindra Jayanti", wish: "Warm Summer Wishes!", badge: "☀️", color: "#f59e0b", type: "sun" },
  6: { name: "Monsoon & Environment", wish: "Go Green & Learn!", badge: "🌿", color: "#22c55e", type: "leaf" },
  7: { name: "Guru Purnima", wish: "Happy Guru Purnima!", badge: "🙏", color: "#d4af37", type: "halo" },
  8: { name: "Independence Day", wish: "Happy Independence Day!", badge: "🇮🇳", color: "#16a34a", type: "tricolor" },
  9: { name: "Teachers' Day", wish: "Happy Teachers' Day!", badge: "🎓", color: "#3b82f6", type: "gradcap" },
  10: { name: "Durga Puja & Diwali", wish: "Shubho Sharodiya & Diwali!", badge: "✨", color: "#fbbf24", type: "diya" },
  11: { name: "Children's Day", wish: "Happy Children's Day!", badge: "⭐", color: "#a855f7", type: "star" },
  12: { name: "Christmas", wish: "Merry Christmas!", badge: "🎄", color: "#dc2626", type: "santacap" },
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

function SantaCapOverlay() {
  return (
    <svg
      viewBox="0 0 64 42"
      className="absolute -top-3.5 -left-2 w-8 h-6 pointer-events-none drop-shadow-md -rotate-12"
      aria-hidden="true"
    >
      <path d="M8 31 C16 6, 42 4, 53 18 C50 21, 46 21, 44 19 C38 14, 24 16, 20 31 Z" fill="#dc2626" />
      <rect x="6" y="27" width="38" height="8" rx="4" fill="#f8fafc" />
      <circle cx="53" cy="20" r="5" fill="#f8fafc" />
    </svg>
  );
}

function GradCapOverlay() {
  return (
    <svg viewBox="0 0 64 36" className="absolute -top-3 left-1/2 -translate-x-1/2 w-8 h-5 pointer-events-none drop-shadow" aria-hidden="true">
      <polygon points="32,2 60,14 32,26 4,14" fill="#1e293b" stroke="#d4af37" strokeWidth="1.5" />
      <line x1="52" y1="18" x2="52" y2="31" stroke="#d4af37" strokeWidth="2" />
      <circle cx="52" cy="31" r="2.5" fill="#d4af37" />
    </svg>
  );
}

export default function FestivalLogo({ src, alt = "Math Empire", className = "h-10", showWish = false }) {
  const ev = useFestivalEvent();

  return (
    <span className="relative inline-flex items-center shrink-0" title={ev ? `${ev.name} — ${ev.wish}` : alt}>
      {ev?.type === "tricolor" && (
        <span className="absolute -top-1.5 inset-x-0 h-1 rounded-full overflow-hidden flex pointer-events-none">
          <span className="flex-1 bg-[#ff9933]" />
          <span className="flex-1 bg-white" />
          <span className="flex-1 bg-[#138808]" />
        </span>
      )}
      {ev?.type === "santacap" && <SantaCapOverlay />}
      {ev?.type === "gradcap" && <GradCapOverlay />}
      {src ? (
        <img
          src={src}
          alt={alt}
          className={className}
          style={{
            width: "auto",
            filter: ev?.type === "holi" ? "drop-shadow(0 0 6px rgba(236,72,153,0.45))" : ev?.type === "diya" ? "drop-shadow(0 0 6px rgba(251,191,36,0.5))" : undefined,
          }}
        />
      ) : (
        <span className="w-9 h-9 border border-[#D4AF37]/60 flex items-center justify-center font-display text-xl text-[#D4AF37]">Σ</span>
      )}
      {ev && ev.type !== "santacap" && ev.type !== "gradcap" && (
        <span className="absolute -top-2 -right-2 text-[11px] leading-none pointer-events-none drop-shadow">{ev.badge}</span>
      )}
      {showWish && ev && (
        <span className="ml-2 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white/10 text-[#D4AF37] border border-[#D4AF37]/30 whitespace-nowrap">
          {ev.badge} {ev.wish}
        </span>
      )}
    </span>
  );
}
