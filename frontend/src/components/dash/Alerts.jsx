import { useEffect, useRef, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import { Bell, ShieldAlert, MessageCircle, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { api, errMsg, fmtDate } from "../../lib/api";
import { useAuth } from "../../lib/auth";

export function NotificationBell() {
  const [n, setN] = useState(0);
  useEffect(() => {
    const load = () => api.get("/notifications?unread=true").then((r) => setN(r.data.unread)).catch(() => {});
    load();
    const t = setInterval(load, 20000);
    return () => clearInterval(t);
  }, []);
  return (
    <Link to="/dashboard/notifications" className="relative" aria-label="Notifications" data-testid="notification-bell">
      <Bell size={18} />
      {n > 0 && <span className="absolute -top-2 -right-2 bg-[#D4AF37] text-[#0B132B] text-[10px] font-bold rounded-full min-w-[18px] h-[18px] flex items-center justify-center" data-testid="notification-count">{n}</span>}
    </Link>
  );
}

export default function AlertWatcher() {
  const { can } = useAuth();
  const [alerts, setAlerts] = useState([]);
  const seen = useRef(new Set());
  const first = useRef(true);
  const poll = useCallback(async () => {
    try {
      const { data } = await api.get("/notifications?unread=true");
      setAlerts(data.items.filter((i) => i.type === "exam_cancelled"));
      data.items.filter((i) => i.type !== "exam_cancelled" && !seen.current.has(i.id)).forEach((i) => {
        seen.current.add(i.id);
        if (!first.current) toast.info(i.title, { description: i.body });
      });
      first.current = false;
    } catch { /* ignore polling errors */ }
  }, []);
  useEffect(() => {
    poll();
    const t = setInterval(poll, 15000);
    return () => clearInterval(t);
  }, [poll]);

  const dismiss = async (a) => {
    await api.post("/notifications/read", { ids: [a.id] });
    setAlerts((x) => x.filter((y) => y.id !== a.id));
  };
  const restore = async (a) => {
    try {
      await api.post(`/submissions/${a.data.submission_id}/restore`);
      toast.success("Exam restored. The student can attempt it again.");
      dismiss(a);
    } catch (e) { toast.error(errMsg(e)); dismiss(a); }
  };
  if (!alerts.length) return null;
  const a = alerts[0];
  return (
    <div className="fixed inset-0 z-[100] bg-[#2a0606]/95 flex items-center justify-center p-6" role="alertdialog" data-testid="exam-alert-popup">
      <div className="max-w-xl w-full bg-[#1a0b0b] border-2 border-red-500 rounded-md p-8 text-center shadow-2xl">
        <ShieldAlert size={56} className="mx-auto text-red-500" />
        <p className="uppercase tracking-[0.3em] text-xs text-red-300 mt-5">Exam cancelled — rule violation</p>
        <h2 className="font-display text-4xl text-white mt-3">{a.data.student_name}</h2>
        <p className="text-red-100 mt-1">{a.data.student_code}</p>
        <div className="mt-6 text-left text-sm bg-black/30 p-4 rounded-sm space-y-1">
          <p><span className="text-red-300">Test:</span> {a.data.test_title}</p>
          <p><span className="text-red-300">Reason:</span> {a.data.reason}</p>
          <p><span className="text-red-300">Time:</span> {fmtDate(a.created_at)}</p>
        </div>
        <div className="flex flex-wrap justify-center gap-3 mt-7">
          <a href={a.data.teacher_whatsapp_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 px-4 py-2 rounded-sm bg-[#25D366] text-white text-sm" data-testid="alert-wa-teacher"><MessageCircle size={15} /> Send to teacher WhatsApp</a>
          {a.data.parent_whatsapp_url && <a href={a.data.parent_whatsapp_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 px-4 py-2 rounded-sm border border-[#25D366] text-[#25D366] text-sm" data-testid="alert-wa-parent"><MessageCircle size={15} /> WhatsApp parent</a>}
          {can("restore_exams") && <button onClick={() => restore(a)} className="inline-flex items-center gap-2 px-4 py-2 rounded-sm bg-[#D4AF37] text-[#0B132B] text-sm font-medium" data-testid="alert-restore-btn"><RotateCcw size={15} /> Restore & allow retake</button>}
          <button onClick={() => dismiss(a)} className="px-4 py-2 rounded-sm border border-white/20 text-sm text-white" data-testid="alert-dismiss-btn">Acknowledge</button>
        </div>
        {alerts.length > 1 && <p className="text-xs text-red-200 mt-5">{alerts.length - 1} more alert(s) pending</p>}
      </div>
    </div>
  );
}
