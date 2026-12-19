import { useEffect, useState, useCallback } from "react";
import { Send, CheckCheck } from "lucide-react";
import { toast } from "sonner";
import { api, errMsg, fmtDate } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { PageTitle, Panel, Empty, Loading, DeleteButton, Badge, inp, btn, btnGhost } from "../../components/dash/ui";

export function NotificationList({ items, reload }) {
  if (items === null) return <Loading />;
  if (!items.length) return <Empty text="No notifications." />;
  return items.map((n) => (
    <div key={n.id} className={`py-3 border-b border-[#2a3558]/60 flex justify-between gap-4 ${n.read ? "opacity-60" : ""}`} data-testid={`notification-${n.id}`}>
      <div>
        <p className="text-sm"><Badge tone={n.type.includes("cancel") || n.type.includes("warning") ? "red" : "gold"}>{n.type.replace(/_/g, " ")}</Badge> <b className="ml-1">{n.title}</b></p>
        {n.body && <p className="text-sm text-[#C9CCD6] mt-1">{n.body}</p>}
        <p className="text-xs text-[#9AA3B8] mt-1">{fmtDate(n.created_at)}</p>
      </div>
      <DeleteButton what="notification" onConfirm={async () => { await api.delete(`/notifications/${n.id}`); reload(); }} testid={`delete-notification-${n.id}`} />
    </div>
  ));
}

export default function NotificationsPage() {
  const { can } = useAuth();
  const [items, setItems] = useState(null);
  const [courses, setCourses] = useState([]);
  const [f, setF] = useState({ title: "", body: "", target: "all_students", important: false });
  const load = useCallback(() => api.get("/notifications").then((r) => setItems(r.data.items)).catch(() => setItems([])), []);
  useEffect(() => {
    load();
    api.get("/content/courses").then((r) => setCourses(r.data)).catch(() => {});
  }, [load]);
  const send = async () => {
    if (!f.title.trim()) return toast.error("Title is required");
    try { const { data } = await api.post("/notifications/broadcast", f); toast.success(`Sent to ${data.sent} people`); setF({ ...f, title: "", body: "" }); } catch (e) { toast.error(errMsg(e)); }
  };
  return (
    <div>
      <PageTitle title="Notifications"><button className={btnGhost} onClick={async () => { await api.post("/notifications/read", { all: true }); load(); }} data-testid="mark-all-read"><CheckCheck size={14} /> Mark all read</button></PageTitle>
      <div className={`grid gap-6 ${can("send_notifications") ? "xl:grid-cols-[360px_1fr]" : ""}`}>
        {can("send_notifications") && (
          <Panel className="p-5 space-y-3 h-fit">
            <p className="font-display text-2xl">Send announcement</p>
            <select className={inp} value={f.target} onChange={(e) => setF({ ...f, target: e.target.value })} data-testid="broadcast-target">
              <option value="all_students">All students</option><option value="all_staff">All staff</option>
              {courses.map((c) => <option key={c.id} value={`course:${c.id}`}>{c.title} group</option>)}</select>
            <input className={inp} placeholder="Title" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} data-testid="broadcast-title" />
            <textarea className={inp} rows={4} placeholder="Details" value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} data-testid="broadcast-body" />
            <label className="flex gap-2 text-sm items-center"><input type="checkbox" checked={f.important} onChange={(e) => setF({ ...f, important: e.target.checked })} /> Important institute announcement</label>
            <button className={btn} onClick={send} data-testid="broadcast-send"><Send size={14} /> Send</button>
          </Panel>
        )}
        <Panel className="p-5"><NotificationList items={items} reload={load} /></Panel>
      </div>
    </div>
  );
}
