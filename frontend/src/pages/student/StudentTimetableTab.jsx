import { useEffect, useState } from "react";
import { Calendar, Clock, User, MapPin } from "lucide-react";
import { api } from "../../lib/api";
import { Panel, Loading, Empty } from "../../components/dash/ui";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export default function StudentTimetableTab() {
  const [slots, setSlots] = useState(null);

  useEffect(() => {
    api.get("/my/timetable").then((r) => setSlots(r.data || [])).catch(() => setSlots([]));
  }, []);

  if (slots === null) return <Loading />;
  if (slots.length === 0) {
    return (
      <Panel className="p-8 text-center">
        <Empty text="No class timetable has been published for your course yet." />
      </Panel>
    );
  }

  return (
    <div className="space-y-4" data-testid="student-timetable-tab">
      {DAYS.map((day) => {
        const list = slots.filter((s) => (s.day || "").toLowerCase() === day.toLowerCase());
        if (list.length === 0) return null;
        return (
          <Panel key={day} className="p-5 space-y-3">
            <h3 className="font-display text-lg font-bold text-[#0f172a] flex items-center gap-2 border-b border-slate-200 pb-2">
              <Calendar size={18} className="text-[#0f766e]" /> {day}
            </h3>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {list.map((slot) => (
                <div key={slot.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-1.5">
                  <p className="font-semibold text-sm text-[#0f172a]">{slot.subject}</p>
                  <p className="text-xs text-[#0f766e] font-medium flex items-center gap-1.5">
                    <Clock size={12} /> {slot.start_time}{slot.end_time ? ` – ${slot.end_time}` : ""}
                  </p>
                  {slot.teacher && (
                    <p className="text-xs text-slate-600 flex items-center gap-1.5">
                      <User size={12} /> {slot.teacher}
                    </p>
                  )}
                  {slot.room && (
                    <p className="text-xs text-slate-600 flex items-center gap-1.5">
                      <MapPin size={12} /> {slot.room}
                    </p>
                  )}
                  {slot.notes && <p className="text-[11px] text-slate-500">{slot.notes}</p>}
                </div>
              ))}
            </div>
          </Panel>
        );
      })}
    </div>
  );
}
