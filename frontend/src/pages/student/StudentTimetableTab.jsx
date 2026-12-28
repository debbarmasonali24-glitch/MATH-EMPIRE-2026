import { useEffect, useState } from "react";
import { Calendar, Clock, User, MapPin } from "lucide-react";
import { api } from "../../lib/api";
import { Panel, Loading, Empty } from "../../components/dash/ui";

const DAYS = [
  { full: "Monday", short: "Mon", num: 1 },
  { full: "Tuesday", short: "Tue", num: 2 },
  { full: "Wednesday", short: "Wed", num: 3 },
  { full: "Thursday", short: "Thu", num: 4 },
  { full: "Friday", short: "Fri", num: 5 },
  { full: "Saturday", short: "Sat", num: 6 },
  { full: "Sunday", short: "Sun", num: 0 },
];

const getTodayName = () => {
  const idx = new Date().getDay();
  return (DAYS.find((d) => d.num === idx) || DAYS[0]).full;
};

const getWeekDates = () => {
  const now = new Date();
  const jsDay = now.getDay(); // 0=Sun..6=Sat
  const diffToMon = jsDay === 0 ? -6 : 1 - jsDay;
  const monday = new Date(now);
  monday.setDate(now.getDate() + diffToMon);
  return DAYS.map((d, i) => {
    const dt = new Date(monday);
    dt.setDate(monday.getDate() + i);
    return { ...d, dateNum: dt.getDate() };
  });
};

export default function StudentTimetableTab() {
  const [slots, setSlots] = useState(null);
  const todayName = getTodayName();
  const [selectedDay, setSelectedDay] = useState(todayName);

  useEffect(() => {
    api.get("/my/timetable").then((r) => setSlots(r.data || [])).catch(() => setSlots([]));
  }, []);

  if (slots === null) return <Loading />;
  if (slots.length === 0) {
    return (
      <Panel className="p-8 text-center rounded-3xl">
        <Empty text="No class timetable has been published for your course yet." />
      </Panel>
    );
  }

  const weekDates = getWeekDates();
  const daySlots = slots.filter((s) => (s.day || "").toLowerCase() === selectedDay.toLowerCase());
  const isTodaySelected = selectedDay.toLowerCase() === todayName.toLowerCase();

  return (
    <div className="space-y-5" data-testid="student-timetable-tab">
      {/* Header + Week Strip (matches modern Screen 2 design) */}
      <div className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 shadow-sm space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#0f172a]">My schedule</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Tap a day to view live classes & timings
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSelectedDay(todayName)}
            className="inline-flex items-center gap-1.5 rounded-2xl bg-[#f5f3ff] hover:bg-[#ede9fe] px-3.5 py-2 text-xs font-semibold text-[#5b47e0] border border-[#ddd6fe]"
            title="Jump to Today"
          >
            <Calendar size={15} /> Today
          </button>
        </div>

        {/* Mon - Sun Pill Strip */}
        <div className="grid grid-cols-7 gap-1.5 sm:gap-2.5">
          {weekDates.map((d) => {
            const active = selectedDay === d.full;
            const hasClasses = slots.some((s) => (s.day || "").toLowerCase() === d.full.toLowerCase());
            return (
              <button
                key={d.full}
                type="button"
                onClick={() => setSelectedDay(d.full)}
                className={`flex flex-col items-center justify-center rounded-2xl py-2.5 sm:py-3 px-1 transition-all ${
                  active
                    ? "bg-[#7c6dfa] text-white shadow-lg shadow-[#7c6dfa]/30"
                    : "bg-[#f8fafc] text-slate-600 hover:bg-[#f5f3ff] hover:text-[#5b47e0]"
                }`}
              >
                <span className={`text-[11px] font-medium ${active ? "text-white/90" : "text-slate-400"}`}>
                  {d.short}
                </span>
                <span className="text-sm sm:text-base font-bold mt-0.5">{d.dateNum}</span>
                <span
                  className={`mt-1 w-1.5 h-1.5 rounded-full ${
                    active ? "bg-white" : hasClasses ? "bg-[#7c6dfa]/60" : "bg-transparent"
                  }`}
                />
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Day Schedule Timeline */}
      {daySlots.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200/80 p-8 text-center">
          <p className="text-sm font-medium text-slate-500">
            No classes scheduled for {selectedDay}.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {daySlots.map((slot, idx) => {
            const highlightNow = isTodaySelected && idx === 0;
            return (
              <div key={slot.id} className="space-y-1.5">
                {highlightNow && (
                  <div className="px-1 flex items-center gap-2">
                    <span className="text-xs font-bold text-[#059669] uppercase tracking-wider">Now / Next Up</span>
                    <span className="flex-1 h-px bg-emerald-200" />
                  </div>
                )}
                <div
                  className={`rounded-3xl p-4 sm:p-5 border transition-all flex gap-4 items-stretch ${
                    highlightNow
                      ? "bg-[#98f5b1] border-[#6ee7b7] text-[#064e3b] shadow-md shadow-emerald-200/60"
                      : "bg-white border-slate-200/80 text-[#0f172a] shadow-sm hover:border-[#c4b5fd]"
                  }`}
                >
                  {/* Left Time Rail */}
                  <div className="w-20 sm:w-24 shrink-0 flex flex-col items-start justify-between border-r border-black/10 pr-3">
                    <span
                      className={`inline-flex items-center justify-center w-6 h-6 rounded-full ${
                        highlightNow ? "bg-[#065f46]/15 text-[#064e3b]" : "bg-[#f5f3ff] text-[#6d5ce8]"
                      }`}
                    >
                      <Clock size={12} />
                    </span>
                    <div className="my-2 space-y-1">
                      <p className="text-xs font-bold leading-tight">{slot.start_time || "—"}</p>
                      <div className="w-0.5 h-3 border-l-2 border-dotted border-current opacity-35 ml-2" />
                      <p className="text-[11px] opacity-75 leading-tight">{slot.end_time || "Batch"}</p>
                    </div>
                  </div>

                  {/* Right Content */}
                  <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="font-display text-base sm:text-lg font-bold leading-snug">
                          {slot.subject}
                        </h3>
                        {slot.course_title && (
                          <span
                            className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
                              highlightNow ? "bg-white/75 text-[#065f46]" : "bg-[#f5f3ff] text-[#5b47e0]"
                            }`}
                          >
                            {slot.course_title}
                          </span>
                        )}
                      </div>
                      {slot.room && (
                        <p className="text-xs opacity-80 flex items-center gap-1.5 mt-1">
                          <MapPin size={12} /> {slot.room}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      {slot.teacher ? (
                        <span className="inline-flex items-center gap-2 text-xs font-semibold">
                          <span
                            className={`w-6 h-6 rounded-full inline-flex items-center justify-center text-[11px] font-bold ${
                              highlightNow ? "bg-[#065f46] text-white" : "bg-[#7c6dfa] text-white"
                            }`}
                          >
                            {slot.teacher.charAt(0).toUpperCase()}
                          </span>
                          <User size={12} className="opacity-70 hidden sm:inline" />
                          {slot.teacher}
                        </span>
                      ) : (
                        <span className="text-xs opacity-70">Math Empire Faculty</span>
                      )}
                      {slot.notes && <span className="text-[11px] opacity-80">{slot.notes}</span>}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
