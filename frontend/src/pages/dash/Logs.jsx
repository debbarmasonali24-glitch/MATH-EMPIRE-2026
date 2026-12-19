import { useEffect, useState } from "react";
import { Download, Upload } from "lucide-react";
import { toast } from "sonner";
import { api, errMsg, fmtDate } from "../../lib/api";
import { PageTitle, Panel, Empty, Loading, inp, btn, btnGhost } from "../../components/dash/ui";

export function Logs() {
  const [items, setItems] = useState(null);
  const [q, setQ] = useState("");
  useEffect(() => {
    const t = setTimeout(() => api.get("/logs", { params: { q } }).then((r) => setItems(r.data)).catch((e) => { toast.error(errMsg(e)); setItems([]); }), 250);
    return () => clearTimeout(t);
  }, [q]);
  return (
    <div>
      <PageTitle title="Activity Logs" sub="Every administrative action is recorded."><input className={`${inp} w-60`} placeholder="Filter…" value={q} onChange={(e) => setQ(e.target.value)} data-testid="logs-search" /></PageTitle>
      <Panel className="overflow-x-auto dash-scroll">
        {items === null ? <Loading /> : items.length === 0 ? <Empty text="No activity yet." /> : (
          <table className="w-full text-sm"><tbody>{items.map((l) => (
            <tr key={l.id} className="border-b border-[#2a3558]/60"><td className="px-4 py-2 text-[#9AA3B8] whitespace-nowrap">{fmtDate(l.created_at)}</td>
              <td className="px-4 py-2">{l.user_name} <span className="text-xs text-[#6b7491]">({l.role})</span></td>
              <td className="px-4 py-2 font-mono-me text-xs text-[#D4AF37]">{l.action}</td><td className="px-4 py-2">{l.detail}</td></tr>))}</tbody></table>
        )}
      </Panel>
    </div>
  );
}

export function Backup() {
  const [busy, setBusy] = useState(false);
  const download = async () => {
    setBusy(true);
    try {
      const { data } = await api.get("/admin/backup");
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `math-empire-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      toast.success("Backup downloaded");
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  const restore = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!window.confirm("Restore will replace website content, courses, tests, applications and messages with the backup. Continue?")) return;
    try {
      const json = JSON.parse(await file.text());
      const { data } = await api.post("/admin/restore", { collections: json.collections || {} });
      toast.success(`Restored: ${data.restored.join(", ")}`);
    } catch (er) { toast.error(errMsg(er)); } finally { e.target.value = ""; }
  };
  return (
    <div>
      <PageTitle title="Backup & Recovery" sub="Download a full JSON backup. Passwords are never included." />
      <Panel className="p-6 space-y-6 max-w-2xl">
        <button className={btn} onClick={download} disabled={busy} data-testid="backup-download-btn"><Download size={15} /> {busy ? "Preparing…" : "Download backup"}</button>
        <div>
          <p className="text-sm text-[#9AA3B8] mb-2">Restore content from a backup file (user accounts are not overwritten).</p>
          <label className={`${btnGhost} cursor-pointer`} data-testid="backup-restore-btn"><Upload size={14} /> Restore from file<input type="file" accept="application/json" className="hidden" onChange={restore} /></label>
        </div>
      </Panel>
    </div>
  );
}
