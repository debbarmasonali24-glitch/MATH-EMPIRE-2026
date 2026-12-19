import { useEffect, useState, useCallback } from "react";
import { Plus, Pencil, Search } from "lucide-react";
import { toast } from "sonner";
import { api, errMsg, fileUrl, ytThumb } from "../../lib/api";
import { PageTitle, Panel, Empty, Loading, Modal, DeleteButton, FileInput, inp, btn, btnGhost } from "./ui";

function FieldInput({ f, value, set, courses }) {
  const v = value ?? "";
  if (f.type === "textarea") return <textarea rows={4} className={inp} value={v} onChange={(e) => set(e.target.value)} data-testid={`field-${f.key}`} />;
  if (f.type === "select") return <select className={inp} value={v} onChange={(e) => set(e.target.value)} data-testid={`field-${f.key}`}><option value="">—</option>{f.options.map((o) => <option key={o}>{o}</option>)}</select>;
  if (f.type === "course") return <select className={inp} value={v} onChange={(e) => set(e.target.value)} data-testid={`field-${f.key}`}><option value="">All courses</option>{courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</select>;
  if (f.type === "bool") return <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={v !== false && v !== ""} onChange={(e) => set(e.target.checked)} data-testid={`field-${f.key}`} /> {f.hint || "Yes"}</label>;
  if (f.type === "image") return <FileInput value={v} onChange={set} testid={`field-${f.key}`} />;
  if (f.type === "file") return <FileInput value={v} onChange={set} accept={f.accept || "application/pdf,image/*"} isPrivate={f.private} testid={`field-${f.key}`} />;
  return <input type={f.type === "number" ? "number" : "text"} className={inp} value={v} placeholder={f.placeholder} onChange={(e) => set(e.target.value)} data-testid={`field-${f.key}`} />;
}

function cell(col, it, courses) {
  const v = it[col.key];
  if (col.type === "image") {
    const src = fileUrl(v) || (col.key === "thumbnail" ? ytThumb(it.youtube_url) : "");
    return src ? <img src={src} alt="" className="w-12 h-12 object-cover rounded-sm" /> : <span className="text-[#9AA3B8]">—</span>;
  }
  if (col.type === "course") return courses.find((c) => c.id === v)?.title || "All";
  if (col.type === "bool") return v === false ? "No" : "Yes";
  return <span className="line-clamp-2">{String(v ?? "") || "—"}</span>;
}

export default function CrudManager({ config }) {
  const { kind, title, sub, fields, columns, defaults = {} } = config;
  const [items, setItems] = useState(null);
  const [courses, setCourses] = useState([]);
  const [edit, setEdit] = useState(null);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    try { const { data } = await api.get(`/content/${kind}`); setItems(data); } catch (e) { toast.error(errMsg(e)); setItems([]); }
  }, [kind]);
  useEffect(() => {
    setItems(null);
    load();
    api.get("/content/courses").then((r) => setCourses(r.data)).catch(() => {});
  }, [load]);

  const save = async () => {
    const missing = fields.filter((f) => f.required && !String(edit[f.key] ?? "").trim());
    if (missing.length) return toast.error(`Required: ${missing.map((m) => m.label).join(", ")}`);
    setBusy(true);
    try {
      if (edit.id) await api.put(`/content/${kind}/${edit.id}`, edit);
      else await api.post(`/content/${kind}`, edit);
      toast.success("Saved");
      setEdit(null);
      load();
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  const list = (items || []).filter((i) => !q || JSON.stringify(i).toLowerCase().includes(q.toLowerCase()));

  return (
    <div data-testid={`crud-${kind}`}>
      <PageTitle title={title} sub={sub}>
        <div className="relative"><Search size={14} className="absolute left-3 top-2.5 text-[#9AA3B8]" />
          <input className={`${inp} pl-8 w-56`} placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} data-testid={`search-${kind}`} /></div>
        <button className={btn} onClick={() => setEdit({ ...defaults })} data-testid={`add-${kind}-btn`}><Plus size={15} /> Add new</button>
      </PageTitle>
      <Panel className="overflow-x-auto dash-scroll">
        {items === null ? <Loading /> : list.length === 0 ? <Empty text={`No ${title.toLowerCase()} yet. Click "Add new" to create one.`} /> : (
          <table className="w-full text-sm">
            <thead><tr className="text-left text-xs uppercase tracking-wider text-[#9AA3B8] border-b border-[#2a3558]">
              {columns.map((c) => <th key={c.key} className="px-4 py-3 font-medium">{c.label}</th>)}<th className="px-4 py-3 text-right">Actions</th></tr></thead>
            <tbody>
              {list.map((it) => (
                <tr key={it.id} className="border-b border-[#2a3558]/60 hover:bg-white/[0.02]" data-testid={`row-${kind}-${it.id}`}>
                  {columns.map((c) => <td key={c.key} className="px-4 py-3 max-w-[260px]">{cell(c, it, courses)}</td>)}
                  <td className="px-4 py-3"><div className="flex justify-end gap-2">
                    <button className={btnGhost} onClick={() => setEdit({ ...it })} data-testid={`edit-${kind}-${it.id}`}><Pencil size={13} /> Edit</button>
                    <DeleteButton what={it.title || it.name || "item"} onConfirm={async () => { await api.delete(`/content/${kind}/${it.id}`); load(); }} testid={`delete-${kind}-${it.id}`} />
                  </div></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Panel>
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? `Edit ${config.single}` : `New ${config.single}`}>
        {edit && (
          <div className="space-y-4">
            {fields.map((f) => (
              <label key={f.key} className="block">
                <span className="text-xs uppercase tracking-wider text-[#9AA3B8]">{f.label}{f.required && " *"}</span>
                <div className="mt-1.5"><FieldInput f={f} value={edit[f.key]} set={(v) => setEdit((e) => ({ ...e, [f.key]: v }))} courses={courses} /></div>
              </label>
            ))}
            <div className="flex justify-end gap-2 pt-2">
              <button className={btnGhost} onClick={() => setEdit(null)}>Cancel</button>
              <button className={btn} onClick={save} disabled={busy} data-testid="crud-save-btn">{busy ? "Saving…" : "Save"}</button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
