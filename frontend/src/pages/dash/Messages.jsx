import { useEffect, useState, useCallback } from "react";
import { Send, Reply } from "lucide-react";
import { toast } from "sonner";
import { api, errMsg, fmtDate, privateUrl } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { PageTitle, Panel, Empty, Loading, DeleteButton, Badge, FileInput, inp, btn, btnGhost } from "../../components/dash/ui";

export default function Messages() {
  const { can } = useAuth();
  const [items, setItems] = useState(null);
  const [courses, setCourses] = useState([]);
  const [students, setStudents] = useState([]);
  const [f, setF] = useState({ to_type: "group", to_id: "", kind: "message", subject: "", body: "", attachment_url: "" });
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => api.get("/messages").then((r) => setItems(r.data)).catch((e) => { toast.error(errMsg(e)); setItems([]); }), []);
  useEffect(() => {
    load();
    api.get("/content/courses").then((r) => setCourses(r.data)).catch(() => {});
    api.get("/users", { params: { role: "student" } }).then((r) => setStudents(r.data)).catch(() => {});
  }, [load]);
  const send = async () => {
    if (!f.body.trim()) return toast.error("Write a message");
    if (["group", "student"].includes(f.to_type) && !f.to_id) return toast.error("Choose a recipient");
    setBusy(true);
    try { const { data } = await api.post("/messages", f); toast.success(`Sent to ${data.recipients_count} recipient(s)`); setF({ ...f, body: "", subject: "", attachment_url: "" }); load(); }
    catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  return (
    <div>
      <PageTitle title="Messages" sub="Message individual students, whole course groups or everyone. Students see your student-facing ID (mathempire<role>@support.in)." />
      <div className="grid xl:grid-cols-[380px_1fr] gap-6">
        <Panel className="p-5 space-y-3 h-fit">
          <p className="font-display text-2xl">Compose</p>
          <select className={inp} value={f.to_type} onChange={(e) => setF({ ...f, to_type: e.target.value, to_id: "" })} data-testid="msg-to-type">
            <option value="group">Course group</option><option value="student">Individual student</option><option value="all_students">All students</option></select>
          {f.to_type === "group" && <select className={inp} value={f.to_id} onChange={(e) => setF({ ...f, to_id: e.target.value })} data-testid="msg-to-group"><option value="">Select group…</option>{courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</select>}
          {f.to_type === "student" && <select className={inp} value={f.to_id} onChange={(e) => setF({ ...f, to_id: e.target.value })} data-testid="msg-to-student"><option value="">Select student…</option>{students.map((s) => <option key={s.id} value={s.id}>{s.name} · {s.student_id}</option>)}</select>}
          <select className={inp} value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })} data-testid="msg-kind">
            <option value="message">Message</option><option value="announcement">Announcement</option><option value="material">Study material</option><option value="test">Test notification</option></select>
          <input className={inp} placeholder="Subject (optional)" value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value })} data-testid="msg-subject" />
          <textarea className={inp} rows={5} placeholder="Write your message…" value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} data-testid="msg-body" />
          <FileInput value={f.attachment_url} onChange={(v) => setF({ ...f, attachment_url: v })} accept="application/pdf,image/*" isPrivate testid="msg-attachment" />
          <button className={btn} onClick={send} disabled={busy} data-testid="msg-send-btn"><Send size={14} /> {busy ? "Sending…" : "Send"}</button>
        </Panel>
        <Panel className="p-5">
          <p className="font-display text-2xl mb-4">History</p>
          {items === null ? <Loading /> : items.length === 0 ? <Empty text="No messages yet." /> : items.map((m) => (
            <div key={m.id} className="py-4 border-b border-[#2a3558]/60" data-testid={`message-${m.id}`}>
              <div className="flex flex-wrap justify-between gap-2">
                <p className="text-sm"><b className="text-[#FFFFF0]">{m.from_name}</b> <span className="text-[#9AA3B8] font-mono-me text-xs">{m.from_alias}</span> → {m.to_name} <Badge tone={m.from_role === "student" ? "blue" : "gold"}>{m.kind}</Badge></p>
                <span className="text-xs text-[#9AA3B8]">{fmtDate(m.created_at)}</span>
              </div>
              {m.subject && <p className="text-sm mt-1 text-[#D4AF37]">{m.subject}</p>}
              <p className="text-sm mt-1 whitespace-pre-wrap">{m.body}</p>
              {m.attachment_url && <a href={privateUrl(m.attachment_url)} target="_blank" rel="noreferrer" className="text-xs text-[#D4AF37] underline">Attachment</a>}
              <div className="flex gap-2 mt-2">
                {m.from_role === "student" && <button className={btnGhost} onClick={() => setF({ ...f, to_type: "student", to_id: m.from_id, subject: `Re: ${m.subject || "your message"}` })} data-testid={`reply-${m.id}`}><Reply size={13} /> Reply</button>}
                {can("delete_messages") && <DeleteButton what="this message" onConfirm={async () => { await api.delete(`/messages/${m.id}`); load(); }} testid={`delete-message-${m.id}`} />}
              </div>
            </div>
          ))}
        </Panel>
      </div>
    </div>
  );
}
