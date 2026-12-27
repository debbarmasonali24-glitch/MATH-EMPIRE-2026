import { useEffect, useState } from "react";
import { Trophy, Medal, Award } from "lucide-react";
import { api, fileUrl } from "../../lib/api";

const RANK_META = {
  1: { label: "1st Place", icon: Trophy, ring: "border-[#D4AF37]", badge: "bg-[#D4AF37] text-[#0B132B]", glow: "from-[#D4AF37]/20" },
  2: { label: "2nd Place", icon: Medal, ring: "border-slate-300", badge: "bg-slate-200 text-slate-900", glow: "from-slate-300/15" },
  3: { label: "3rd Place", icon: Award, ring: "border-amber-600", badge: "bg-amber-600 text-white", glow: "from-amber-600/15" },
};

export function RankCard({ entry, light = false }) {
  const rank = Number(entry.rank) || 1;
  const meta = RANK_META[rank] || RANK_META[3];
  const Icon = meta.icon;
  return (
    <div
      className={`relative rounded-xl border ${meta.ring} p-5 transition-transform hover:-translate-y-1 ${
        light
          ? "bg-white text-[#0f172a] shadow-sm"
          : `bg-gradient-to-b ${meta.glow} to-[#141B18] text-[#FFFFF0]`
      }`}
      data-testid={`scorecard-rank-${rank}`}
    >
      <div className="flex items-center justify-between gap-2 mb-4">
        <span className={`inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full ${meta.badge}`}>
          <Icon size={13} /> {meta.label}
        </span>
        {entry.percentage != null && (
          <span className={`font-mono-me text-sm font-bold ${light ? "text-[#1d4ed8]" : "text-[#D4AF37]"}`}>
            {entry.percentage}%
          </span>
        )}
      </div>
      <div className="flex items-center gap-3">
        {entry.photo ? (
          <img
            src={fileUrl(entry.photo)}
            alt={entry.student_name}
            className={`w-12 h-12 rounded-full object-cover border ${meta.ring}`}
          />
        ) : (
          <div className={`w-12 h-12 rounded-full flex items-center justify-center font-display text-lg font-bold border ${meta.ring} ${light ? "bg-slate-100 text-[#0f172a]" : "bg-[#0B132B] text-[#D4AF37]"}`}>
            {(entry.student_name || "S").slice(0, 1).toUpperCase()}
          </div>
        )}
        <div className="min-w-0">
          <p className="font-display text-lg font-semibold truncate">{entry.student_name}</p>
          <p className={`text-xs truncate ${light ? "text-[#64748b]" : "text-[#9AA3B8]"}`}>
            {entry.student_code || entry.exam_title || "Top Performer"}
          </p>
        </div>
      </div>
      <div className={`mt-4 pt-3 border-t ${light ? "border-slate-200" : "border-white/10"} flex items-center justify-between text-xs`}>
        <span className={light ? "text-[#475569]" : "text-[#A3ABA6]"}>{entry.exam_title || "Overall"}</span>
        <b className="font-mono-me">{entry.score} / {entry.total}</b>
      </div>
      {entry.remarks && (
        <p className={`mt-2 text-[11px] ${light ? "text-[#64748b]" : "text-[#9AA3B8]"}`}>{entry.remarks}</p>
      )}
    </div>
  );
}

export default function ScorecardSection() {
  const [boards, setBoards] = useState([]);
  const [selected, setSelected] = useState("");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    api
      .get("/scorecards")
      .then((r) => {
        const list = (r.data || []).filter((b) => b.winners && b.winners.length > 0);
        setBoards(list);
        if (list.length) setSelected(list[0].course_id);
      })
      .catch(() => setBoards([]))
      .finally(() => setLoaded(true));
  }, []);

  if (!loaded || boards.length === 0) return null;

  const active = boards.find((b) => b.course_id === selected) || boards[0];

  return (
    <section id="scorecards" className="relative py-20 md:py-24 border-y border-slate-200 bg-white" data-testid="public-scorecards">
      <div className="max-w-[1200px] mx-auto px-6 md:px-10">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <p className="uppercase tracking-[0.24em] text-xs font-semibold text-[#0f766e] mb-3">Course Leaderboards</p>
          <h2 className="font-display text-4xl sm:text-5xl text-[#0f172a]">Scorecards · 1st, 2nd & 3rd</h2>
          <p className="mt-4 text-sm md:text-base text-[#475569]">
            Celebrating the top three performers across every Math Empire course.
          </p>
        </div>

        <div className="flex flex-wrap justify-center gap-2 mb-10">
          {boards.map((b) => (
            <button
              key={b.course_id}
              type="button"
              onClick={() => setSelected(b.course_id)}
              className={`px-4 py-2 text-xs uppercase tracking-wider rounded-full border transition-colors ${
                active.course_id === b.course_id
                  ? "bg-[#0f766e] text-white border-[#0f766e] font-semibold"
                  : "bg-white border-slate-300 text-slate-700 hover:border-[#0f766e]"
              }`}
              data-testid={`scorecard-tab-${b.course_id}`}
            >
              {b.course_title}
            </button>
          ))}
        </div>

        <div className="grid md:grid-cols-3 gap-5">
          {active.winners.map((w, i) => (
            <RankCard key={w.id || `${active.course_id}-${w.rank}-${i}`} entry={w} light />
          ))}
        </div>
      </div>
    </section>
  );
}
