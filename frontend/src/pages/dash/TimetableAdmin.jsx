import { useEffect, useState, useCallback } from "react";
import { Calendar, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { api, errMsg } from "../../lib/api";
import { PageTitle, Panel, Loading, Empty, inp, btn } from "../../components/dash/ui";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export default function TimetableAdmin() {
  const [courses, setCourses] = useState([]);
  const [slots, setSlots] = useState(null);
  const [form, setForm] = useState({
    course_id: "",
    day: "Monday",
    start_time: "04:00 PM",
    end_time: "05:30 PM",
    subject: "",
    teacher: "",
    room: "",
    notes: "",
  });
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    Promise.all([api.get("/content/courses"), api.get("/timetable")])
      .then(([c, t]) => {
        setCourses(c.data || []);
        setSlots(t.data || []);
      })
      .catch((e) => {
        toast.error(errMsg(e));
        setSlots([]);
      });
  }, []);

  useEffect(() => { load(); }, [load]);

  const save = async (e) => {
    e.preventDefault();
    if (!form.subject.trim()) return toast.error("Enter a subject / topic.");
    setBusy(true);
    try {
      await api.post("/timetable", form);
      toast.success("Timetable slot added!");
      setForm((f) => ({ ...f, subject: "", notes: "" }));
      load();
    } catch (er) {
      toast.error(errMsg(er));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id) => {
    if (!window.confirm("Remove this timetable slot?")) return;
    try {
      await api.delete(`/timetable/${id}`);
      toast.success("Removed");
      load();
    } catch (er) {
      toast.error(errMsg(er));
    }
  };

  if (slots === null) return <Loading />;

  return (
    <div className="space-y-6" data-testid="timetable-admin">
      <PageTitle title="Class Timetable Manager" sub="Create weekly schedules for each course. Students see them live inside the Student Portal & App." />

      <Panel className="p-6">
        <form onSubmit={save} className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <label className="text-xs font-medium text-slate-600">
            Course
            <select className={`${inp} mt-1`} value={form.course_id} onChange={(e) => setForm({ ...form, course_id: e.target.value })}>
              <option value="">All Courses</option>
              {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
            </select>
          </label>
          <label className="text-xs font-medium text-slate-600">
            Day
            <select className={`${inp} mt-1`} value={form.day} onChange={(e) => setForm({ ...form, day: e.target.value })}>
              {DAYS.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </label>
          <label className="text-xs font-medium text-slate-600">
            Start Time
            <input className={`${inp} mt-1`} value={form.start_time} onChange={(e) => setForm({ ...form, start_time: e.target.value })} placeholder="04:00 PM" required />
          </label>
          <label className="text-xs font-medium text-slate-600">
            End Time
            <input className={`${inp} mt-1`} value={form.end_time} onChange={(e) => setForm({ ...form, end_time: e.target.value })} placeholder="05:30 PM" />
          </label>
          <label className="text-xs font-medium text-slate-600">
            Subject *
            <input className={`${inp} mt-1`} value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} placeholder="Calculus / Algebra" required />
          </label>
          <label className="text-xs font-medium text-slate-600">
            Teacher
            <input className={`${inp} mt-1`} value={form.teacher} onChange={(e) => setForm({ ...form, teacher: e.target.value })} placeholder="Dr. Subrata Saha" />
          </label>
          <label className="text-xs font-medium text-slate-600">
            Room / Mode
            <input className={`${inp} mt-1`} value={form.room} onChange={(e) => setForm({ ...form, room: e.target.value })} placeholder="Room 1 / Live" />
          </label>
          <div className="flex items-end">
            <button type="submit" disabled={busy} className={`${btn} w-full justify-center`}><Plus size={15} /> Add Class</button>
          </div>
        </form>
      </Panel>

      {slots.length === 0 ? (
        <Panel className="p-6"><Empty text="No timetable slots added yet." /></Panel>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {slots.map((s) => (
            <Panel key={s.id} className="p-4 flex justify-between items-start gap-3">
              <div className="space-y-1 text-xs">
                <p className="font-semibold text-sm text-[#0f172a] flex items-center gap-1.5"><Calendar size={14} className="text-[#0f766e]" /> {s.day} · {s.subject}</p>
                <p className="text-slate-600">{s.start_time}{s.end_time ? ` – ${s.end_time}` : ""} · {s.course_title || "All Courses"}</p>
                {(s.teacher || s.room) && <p className="text-slate-500">{[s.teacher, s.room].filter(Boolean).join(" · ")}</p>}
              </div>
              <button type="button" onClick={() => remove(s.id)} className="p-1.5 text-red-600 hover:bg-red-50 rounded"><Trash2 size={14} /></button>
            </Panel>
          ))}
        </div>
      )}
    </div>
  );
}
