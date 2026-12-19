import { useEffect, useState } from "react";
import { Users, Send } from "lucide-react";
import { toast } from "sonner";
import { api, errMsg } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { PageTitle, Panel, Empty, Loading, Modal, inp, btn, btnGhost } from "../../components/dash/ui";

export default function Groups() {
  const { can } = useAuth();
  const [groups, setGroups] = useState(null);
  const [open, setOpen] = useState(null);
  const [members, setMembers] = useState(null);
  const [courses, setCourses] = useState([]);
  const [msg, setMsg] = useState("");
  const load = () => api.get("/groups").then((r) => setGroups(r.data)).catch((e) => toast.error(errMsg(e)));
  useEffect(() => {
    load();
    api.get("/content/courses").then((r) => setCourses(r.data)).catch(() => {});
  }, []);
  const view = async (g) => {
    setOpen(g); setMembers(null);
    const { data } = await api.get(`/groups/${g.id}/members`);
    setMembers(data);
  };
  const move = async (u, cid) => {
    try { await api.put(`/users/${u.id}`, { course_id: cid }); toast.success("Student moved"); view(open); load(); } catch (e) { toast.error(errMsg(e)); }
  };
  const send = async () => {
    if (!msg.trim()) return;
    try { const { data } = await api.post("/messages", { to_type: "group", to_id: open.id, body: msg, kind: "announcement", subject: "Group announcement" }); toast.success(`Sent to ${data.recipients_count} students`); setMsg(""); } catch (e) { toast.error(errMsg(e)); }
  };
  if (!groups) return <Loading />;
  return (
    <div>
      <PageTitle title="Course Groups" sub="Every course has its own group. Enrolled students are added automatically; groups support any number of students." />
      {groups.length === 0 ? <Empty text="Create a course first — its group appears here." /> : (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {groups.map((g) => (
            <Panel key={g.id} className="p-5">
              <p className="text-xs uppercase tracking-wider text-[#D4AF37]">{g.class_level}</p>
              <p className="font-display text-2xl mt-1">{g.title}</p>
              <p className="text-sm text-[#9AA3B8] mt-2 flex items-center gap-2" data-testid={`group-count-${g.id}`}><Users size={14} /> {g.members} students</p>
              <button className={`${btnGhost} mt-4`} onClick={() => view(g)} data-testid={`open-group-${g.id}`}>Open group</button>
            </Panel>
          ))}
        </div>
      )}
      <Modal open={!!open} onClose={() => setOpen(null)} title={open?.title} wide>
        {open && <div className="space-y-5">
          {can("send_messages") && <div className="flex gap-2">
            <input className={inp} placeholder="Message the whole group…" value={msg} onChange={(e) => setMsg(e.target.value)} data-testid="group-message-input" />
            <button className={btn} onClick={send} data-testid="group-message-send"><Send size={14} /> Send</button></div>}
          {members === null ? <Loading /> : members.length === 0 ? <Empty text="No students in this group yet." /> : (
            <table className="w-full text-sm"><tbody>{members.map((m) => (
              <tr key={m.id} className="border-b border-[#2a3558]/60">
                <td className="py-2 font-mono-me text-[#D4AF37]">{m.student_id}</td><td>{m.name}</td><td className="text-[#9AA3B8]">{m.phone}</td>
                <td className="text-right">{can("manage_groups", "manage_students") && <select className={`${inp} w-44`} value={m.course_id} onChange={(e) => move(m, e.target.value)} aria-label="Move to group">
                  {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</select>}</td>
              </tr>))}</tbody></table>
          )}
        </div>}
      </Modal>
    </div>
  );
}
