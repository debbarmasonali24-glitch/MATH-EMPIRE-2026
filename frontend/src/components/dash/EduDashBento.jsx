import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon, Bell } from "lucide-react";
import { fileUrl } from "../../lib/api";

const TONE_MAP = {
  lavender: {
    wrap: "bg-[#f3ebff] border-[#e6d6ff] hover:border-[#c4b5fd]",
    iconBg: "bg-[#8b5cf6]",
    num: "text-[#0f172a]",
  },
  mint: {
    wrap: "bg-[#e7faef] border-[#c8f2dc] hover:border-[#6ee7b7]",
    iconBg: "bg-[#10b981]",
    num: "text-[#0f172a]",
  },
  sky: {
    wrap: "bg-[#e7f5fb] border-[#cdeaf6] hover:border-[#7dd3fc]",
    iconBg: "bg-[#0ea5e9]",
    num: "text-[#0f172a]",
  },
  peach: {
    wrap: "bg-[#ffefe8] border-[#fdd8c9] hover:border-[#fda4af]",
    iconBg: "bg-[#ef4444]",
    num: "text-[#0f172a]",
  },
};

export function EduProfileCard({ user, subtitle, badgeText, ctaTo = "/dashboard/account", ctaLabel = "Edit Profile" }) {
  const initial = (user?.name || "S").trim().charAt(0).toUpperCase();
  return (
    <div
      className="me-edu-violet rounded-[22px] p-6 flex flex-col items-center justify-center text-center shadow-lg relative overflow-hidden"
      style={{
        background: "linear-gradient(155deg, #7c5dfa 0%, #6366f1 55%, #4f46e5 100%)",
      }}
    >
      <div
        className="absolute -top-10 -right-10 w-36 h-36 rounded-full opacity-20 pointer-events-none"
        style={{ background: "radial-gradient(circle, #ffffff 0%, transparent 70%)" }}
      />
      <div className="relative w-20 h-20 rounded-full bg-white p-1 shadow-md mb-3.5">
        {user?.photo_file_id ? (
          <img
            src={fileUrl(`/api/files/${user.photo_file_id}`)}
            alt={user.name}
            className="w-full h-full rounded-full object-cover"
          />
        ) : (
          <div className="w-full h-full rounded-full bg-[#ede9fe] flex items-center justify-center text-2xl font-bold text-[#5b47e0]">
            {initial}
          </div>
        )}
      </div>
      <h2 className="font-display text-xl font-bold text-white leading-tight">{user?.name || "Staff Member"}</h2>
      <p className="text-xs text-white/85 mt-1">{subtitle || user?.role_name || user?.role}</p>
      {badgeText && <p className="text-[11px] text-white/80 font-medium mt-0.5">{badgeText}</p>}
      <Link
        to={ctaTo}
        className="me-edu-edit-btn mt-4 inline-flex items-center justify-center rounded-xl px-4 py-2 text-xs font-semibold text-white bg-white/20 hover:bg-white/30 border border-white/25 backdrop-blur transition-all"
      >
        {ctaLabel}
      </Link>
    </div>
  );
}

export function EduStatTile({ label, value, icon: Icon, tone = "lavender", to }) {
  const t = TONE_MAP[tone] || TONE_MAP.lavender;
  const content = (
    <div className={`rounded-[20px] border p-4 sm:p-5 flex flex-col items-center justify-center text-center gap-2 transition-all h-full ${t.wrap}`}>
      <div className={`w-10 h-10 rounded-full ${t.iconBg} flex items-center justify-center text-white shadow-sm`}>
        <Icon size={18} />
      </div>
      <p className="text-xs font-semibold text-slate-600">{label}</p>
      <p className={`font-display text-2xl sm:text-3xl font-bold tabular-nums leading-none ${t.num}`}>{value}</p>
    </div>
  );
  return to ? <Link to={to} className="block h-full">{content}</Link> : content;
}

export function EduAnalyticsDonut({ title = "Institute Overview", subtitle = "Live distribution", segments = [] }) {
  const total = segments.reduce((sum, s) => sum + (Number(s.value) || 0), 0) || 1;
  const radius = 52;
  const circumference = 2 * Math.PI * radius;

  let accumulated = 0;
  const arcs = segments.map((s) => {
    const val = Math.max(0, Number(s.value) || 0);
    const pct = val / total;
    const len = pct * circumference;
    const offset = circumference - accumulated * circumference;
    accumulated += pct;
    return { ...s, len, offset };
  });

  return (
    <div className="bg-white rounded-[22px] border border-[#e5ebf3] p-5 sm:p-6 shadow-xs flex flex-col justify-between">
      <div className="flex items-center justify-between gap-2 mb-4">
        <div>
          <h3 className="font-display text-base font-bold text-[#0f172a]">{title}</h3>
          <p className="text-xs text-slate-500">{subtitle}</p>
        </div>
        <span className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600">
          Live
        </span>
      </div>
      <div className="flex flex-col sm:flex-row items-center justify-between gap-5">
        <div className="space-y-3 w-full sm:w-auto">
          {segments.map((s) => (
            <div key={s.label} className="flex items-center gap-3">
              <span
                className="w-3.5 h-3.5 rounded-full border-[3px] shrink-0"
                style={{ borderColor: s.color, backgroundColor: "#ffffff" }}
              />
              <div>
                <p className="text-sm font-bold text-[#0f172a] leading-none tabular-nums">{s.value}</p>
                <p className="text-[11px] text-slate-500 mt-0.5">{s.label}</p>
              </div>
            </div>
          ))}
        </div>
        <div className="relative w-36 h-36 shrink-0 flex items-center justify-center">
          <svg viewBox="0 0 140 140" className="w-full h-full -rotate-90">
            <circle cx="70" cy="70" r={radius} fill="none" stroke="#f1f5f9" strokeWidth="18" />
            {arcs.map((a) =>
              a.len > 0 ? (
                <circle
                  key={a.label}
                  cx="70"
                  cy="70"
                  r={radius}
                  fill="none"
                  stroke={a.color}
                  strokeWidth="18"
                  strokeDasharray={`${a.len} ${circumference - a.len}`}
                  strokeDashoffset={a.offset}
                  strokeLinecap="butt"
                />
              ) : null
            )}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="font-display text-lg font-bold text-[#0f172a] tabular-nums">{total}</span>
            <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Total</span>
          </div>
        </div>
      </div>
    </div>
  );
}

const AVATAR_BG = ["bg-[#e0f2fe] text-[#0284c7]", "bg-[#ede9fe] text-[#7c3aed]", "bg-[#dcfce7] text-[#15803d]", "bg-[#ffedd5] text-[#ea580c]"];

export function EduNoticeBoard({ items = [], to = "/dashboard/notifications" }) {
  return (
    <div className="bg-white rounded-[22px] border border-[#e5ebf3] p-5 shadow-xs flex flex-col">
      <div className="flex items-center justify-between gap-2 mb-4">
        <h3 className="font-display text-base font-bold text-[#0f172a]">Notice Board</h3>
        <Link to={to} className="text-xs font-semibold text-[#0f9d8a] hover:underline">
          View all
        </Link>
      </div>
      {items.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center py-8 text-center text-slate-400 text-xs">
          <Bell size={22} className="mb-2 opacity-60" />
          No recent notices yet.
        </div>
      ) : (
        <div className="space-y-3.5 flex-1">
          {items.slice(0, 4).map((n, idx) => (
            <div key={n.id || idx} className="flex items-start gap-3 pb-3 border-b border-slate-100 last:border-0 last:pb-0">
              <div className={`w-9 h-9 rounded-full shrink-0 flex items-center justify-center text-xs font-bold ${AVATAR_BG[idx % AVATAR_BG.length]}`}>
                {(n.title || "N").charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-[#0f172a] truncate">{n.title || "Notice"}</p>
                <p className="text-[11px] text-slate-500 line-clamp-2 mt-0.5">{n.message || n.body || "Update from institute"}</p>
                <p className="text-[10px] text-slate-400 mt-1">
                  {n.created_at ? new Date(n.created_at).toLocaleDateString() : "Recent"}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const RAIL_COLORS = ["border-[#7c5dfa]", "border-[#0ea5e9]", "border-[#10b981]", "border-[#f97316]"];

export function EduUpcomingSchedule({ slots = [], to = "/dashboard/timetable" }) {
  return (
    <div className="bg-white rounded-[22px] border border-[#e5ebf3] p-5 shadow-xs flex flex-col">
      <div className="flex items-center justify-between gap-2 mb-4">
        <h3 className="font-display text-base font-bold text-[#0f172a]">Upcoming Schedule</h3>
        <Link to={to} className="text-xs font-semibold text-[#0f9d8a] hover:underline">
          Timetable
        </Link>
      </div>
      {slots.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center py-8 text-center text-slate-400 text-xs">
          <CalendarIcon size={22} className="mb-2 opacity-60" />
          No classes scheduled yet.
        </div>
      ) : (
        <div className="space-y-3 flex-1">
          {slots.slice(0, 5).map((s, idx) => (
            <div key={s.id || idx} className="flex items-center justify-between gap-3 py-1.5 border-b border-slate-100 last:border-0">
              <div className={`pl-3 border-l-[3px] ${RAIL_COLORS[idx % RAIL_COLORS.length]} min-w-0`}>
                <p className="text-xs font-bold text-[#0f172a] tabular-nums">
                  {s.start_time || "TBA"} {s.end_time ? `- ${s.end_time}` : ""} · {s.day}
                </p>
                <p className="text-xs font-medium text-slate-700 truncate mt-0.5">{s.subject}</p>
                <p className="text-[11px] text-[#0f9d8a] truncate">
                  {s.teacher ? `By ${s.teacher}` : s.course_title || "Math Empire"}
                </p>
              </div>
              <Link
                to={to}
                className="shrink-0 rounded-lg border border-slate-200 bg-slate-50 hover:bg-[#e6faf6] hover:border-[#99f6e4] hover:text-[#0f9d8a] px-3 py-1 text-[11px] font-semibold text-slate-600 transition-colors"
              >
                View
              </Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function EduCalendarCard() {
  const now = new Date();
  const [cursor, setCursor] = useState(() => new Date(now.getFullYear(), now.getMonth(), 1));

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const monthLabel = cursor.toLocaleDateString("en-US", { month: "long", year: "numeric" });

  const cells = useMemo(() => {
    const firstDay = new Date(year, month, 1).getDay();
    const totalDays = new Date(year, month + 1, 0).getDate();
    const list = [];
    for (let i = 0; i < firstDay; i += 1) list.push(null);
    for (let d = 1; d <= totalDays; d += 1) list.push(d);
    return list;
  }, [year, month]);

  const isCurrentMonth = now.getFullYear() === year && now.getMonth() === month;

  return (
    <div className="bg-white rounded-[22px] border border-[#e5ebf3] p-5 shadow-xs flex flex-col">
      <div className="flex items-center justify-between gap-2 mb-3">
        <h3 className="font-display text-base font-bold text-[#0f172a]">Calendar</h3>
      </div>
      <div className="flex items-center justify-between bg-[#f4f7f9] rounded-xl px-3 py-2 mb-3">
        <button
          type="button"
          onClick={() => setCursor(new Date(year, month - 1, 1))}
          className="w-6 h-6 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-slate-600 hover:text-[#0f9d8a]"
          aria-label="Previous month"
        >
          <ChevronLeft size={14} />
        </button>
        <span className="text-xs font-bold text-[#0f172a]">{monthLabel}</span>
        <button
          type="button"
          onClick={() => setCursor(new Date(year, month + 1, 1))}
          className="w-6 h-6 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-slate-600 hover:text-[#0f9d8a]"
          aria-label="Next month"
        >
          <ChevronRight size={14} />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-slate-400 mb-1.5">
        {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => (
          <div key={d} className="py-1">{d}</div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs flex-1 items-center">
        {cells.map((day, idx) => {
          const isToday = isCurrentMonth && day === now.getDate();
          return (
            <div
              key={`${idx}-${day || "empty"}`}
              className={`h-8 flex items-center justify-center rounded-lg font-medium ${
                day
                  ? isToday
                    ? "bg-[#0f9d8a] text-white font-bold shadow-sm"
                    : "text-slate-700 hover:bg-slate-100"
                  : ""
              }`}
            >
              {day || ""}
            </div>
          );
        })}
      </div>
    </div>
  );
}

const BADGE_STYLE = {
  APPROVED: "bg-[#dcfce7] text-[#15803d]",
  COMPLETED: "bg-[#dbeafe] text-[#1d4ed8]",
  PENDING: "bg-[#ffedd5] text-[#c2410c]",
  REJECTED: "bg-[#fee2e2] text-[#b91c1c]",
  PUBLISHED: "bg-[#dcfce7] text-[#15803d]",
  DRAFT: "bg-[#e0f2fe] text-[#0369a1]",
};

export function EduRecordsTable({ title = "Students Overview", rows = [], to = "/dashboard/students" }) {
  return (
    <div className="bg-white rounded-[22px] border border-[#e5ebf3] p-5 shadow-xs overflow-hidden">
      <div className="flex items-center justify-between gap-3 mb-4">
        <h3 className="font-display text-base font-bold text-[#0f172a]">{title}</h3>
        <Link to={to} className="text-xs font-semibold text-[#0f9d8a] hover:underline">
          View all
        </Link>
      </div>
      {rows.length === 0 ? (
        <p className="text-xs text-slate-400 py-8 text-center">No records available yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr>
                <th className="py-2.5 px-3">Student ID</th>
                <th className="py-2.5 px-3">Name</th>
                <th className="py-2.5 px-3">Class / Course</th>
                <th className="py-2.5 px-3 text-right">Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, 6).map((s, idx) => {
                const status = (s.approval_status || "PENDING").toUpperCase();
                return (
                  <tr key={s.id || idx}>
                    <td className="py-2.5 px-3 text-xs font-mono-me font-semibold text-[#0f9d8a]">
                      {s.student_id || "—"}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-2.5">
                        <span className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${AVATAR_BG[idx % AVATAR_BG.length]}`}>
                          {(s.name || "S").charAt(0).toUpperCase()}
                        </span>
                        <span className="text-xs font-semibold text-[#0f172a] truncate max-w-[160px]">{s.name}</span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-xs text-slate-600 truncate max-w-[160px]">
                      {s.class_level || s.course_title || "Mathematics"}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <span className={`inline-block rounded-lg px-2.5 py-0.5 text-[11px] font-semibold ${BADGE_STYLE[status] || "bg-slate-100 text-slate-700"}`}>
                        {status}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function EduPendingFeed({ title = "Application Status", items = [], to = "/dashboard/applications" }) {
  return (
    <div className="bg-white rounded-[22px] border border-[#e5ebf3] p-5 shadow-xs flex flex-col">
      <div className="flex items-center justify-between gap-2 mb-4">
        <h3 className="font-display text-base font-bold text-[#0f172a]">{title}</h3>
        <Link to={to} className="text-xs font-semibold text-[#0f9d8a] hover:underline">
          Manage
        </Link>
      </div>
      {items.length === 0 ? (
        <p className="text-xs text-slate-400 py-8 text-center">No recent items.</p>
      ) : (
        <div className="space-y-3 flex-1">
          {items.slice(0, 6).map((a, idx) => {
            const st = a.status || "Pending Review";
            const approved = /approved/i.test(st);
            const completed = /completed/i.test(st);
            const rejected = /rejected/i.test(st);
            const pillCls = completed
              ? "bg-[#dbeafe] text-[#1d4ed8]"
              : approved
              ? "bg-[#dcfce7] text-[#15803d]"
              : rejected
              ? "bg-[#fee2e2] text-[#b91c1c]"
              : "bg-[#ffedd5] text-[#c2410c]";
            return (
              <div key={a.id || idx} className="flex items-center justify-between gap-3 py-1.5 border-b border-slate-100 last:border-0">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#0f172a] truncate">{a.full_name || a.title || "Item"}</p>
                  <p className="text-[11px] text-slate-500 truncate">{a.course_title || a.sub || "Admission"}</p>
                </div>
                <span className={`shrink-0 rounded-lg px-2.5 py-0.5 text-[11px] font-semibold ${pillCls}`}>
                  {completed ? "Completed" : approved ? "Approved" : rejected ? "Rejected" : "Pending"}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
