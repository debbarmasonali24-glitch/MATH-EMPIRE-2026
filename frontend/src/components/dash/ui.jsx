import { useState } from "react";
import { Loader2, Trash2, Upload, FileText } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../../components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "../../components/ui/alert-dialog";
import { uploadFile, errMsg, fileUrl } from "../../lib/api";

export const inp = "w-full bg-[#f8fafc] border border-[#dbe3ec] focus:border-[#2563eb] outline-none px-3 py-2 rounded-sm text-sm text-[#0f172a]";
export const btn = "inline-flex items-center gap-2 px-4 py-2 rounded-sm text-sm font-medium bg-[#2563eb] text-white hover:bg-[#1d4ed8] transition-colors disabled:opacity-50";
export const btnGhost = "inline-flex items-center gap-2 px-3 py-2 rounded-sm text-sm border border-[#dbe3ec] hover:border-[#2563eb] hover:text-[#2563eb] transition-colors";
export const btnDanger = "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm text-xs font-medium bg-red-600/15 text-red-300 border border-red-500/30 hover:bg-red-600 hover:text-white transition-colors";

export function PageTitle({ title, sub, children }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
      <div>
        <h1 className="font-display text-4xl text-[#0f172a]" data-testid="page-title">{title}</h1>
        {sub && <p className="text-sm text-[#64748b] mt-1">{sub}</p>}
      </div>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

export const Panel = ({ children, className = "", ...rest }) => <div {...rest} className={`bg-white border border-[#dbe3ec] rounded-md ${className}`}>{children}</div>;
export const Empty = ({ text, testid }) => <p className="text-center text-[#64748b] py-14 text-sm" data-testid={testid || "empty-state"}>{text}</p>;
export const Loading = () => <div className="flex justify-center py-14" data-testid="loading-state"><Loader2 className="animate-spin text-[#2563eb]" /></div>;

export function Modal({ open, onClose, title, children, wide }) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className={`bg-white border-[#dbe3ec] text-[#334155] max-h-[90vh] overflow-y-auto dash-scroll ${wide ? "max-w-4xl" : "max-w-xl"}`}>
        <DialogHeader><DialogTitle className="font-display text-2xl text-[#0f172a]">{title}</DialogTitle></DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}

export function DeleteButton({ onConfirm, label = "Delete", what = "this item", testid }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    try { await onConfirm(); toast.success("Deleted"); setOpen(false); } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  return (
    <>
      <button className={btnDanger} onClick={() => setOpen(true)} data-testid={testid || "delete-btn"}><Trash2 size={13} /> {label}</button>
      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent className="bg-white border-[#dbe3ec] text-[#334155]">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {what}?</AlertDialogTitle>
            <AlertDialogDescription className="text-[#64748b]">This action cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="bg-transparent border-[#dbe3ec]" data-testid="confirm-cancel-btn">Cancel</AlertDialogCancel>
            <AlertDialogAction className="bg-red-600 hover:bg-red-700" onClick={(e) => { e.preventDefault(); go(); }} disabled={busy} data-testid="confirm-delete-btn">
              {busy ? "Deleting…" : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

export function FileInput({ value, onChange, accept = "image/*", isPrivate = false, testid }) {
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const pick = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setBusy(true);
    setProgress(1);
    try {
      const d = await uploadFile(f, { isPrivate, onProgress: (pct) => setProgress(pct) });
      onChange(d.url);
      toast.success("Uploaded smoothly!");
    } catch (er) {
      toast.error(errMsg(er));
    } finally {
      setBusy(false);
      setProgress(0);
      e.target.value = "";
    }
  };
  const isImg = value && !/pdf|mp4|webm/i.test(accept);
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-3 flex-wrap">
        {value && isImg && !isPrivate && <img src={fileUrl(value)} alt="" className="w-14 h-14 object-cover rounded-sm border border-[#dbe3ec]" />}
        {value && (!isImg || isPrivate) && <span className="text-xs flex items-center gap-1 text-[#64748b]"><FileText size={13} /> attached</span>}
        <label className={`${btnGhost} cursor-pointer ${busy ? "opacity-60 pointer-events-none" : ""}`} data-testid={testid}>
          {busy ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
          {busy ? `Uploading ${progress}%…` : value ? "Replace" : "Upload"}
          <input type="file" accept={accept} className="hidden" onChange={pick} />
        </label>
        {value && <button type="button" className="text-xs text-[#64748b] hover:text-red-500" onClick={() => onChange("")}>Remove</button>}
      </div>
      {busy && (
        <div className="w-full max-w-xs bg-slate-200 rounded-full h-2 overflow-hidden">
          <div
            className="bg-[#2563eb] h-2 rounded-full transition-all duration-200"
            style={{ width: `${Math.max(4, progress)}%` }}
          />
        </div>
      )}
    </div>
  );
}

export function Badge({ children, tone = "gold" }) {
  const tones = {
    gold: "bg-amber-100 text-amber-900 border border-amber-200 font-semibold",
    green: "bg-emerald-100 text-emerald-800 border border-emerald-200 font-semibold",
    red: "bg-red-100 text-red-800 border border-red-200 font-semibold",
    gray: "bg-slate-100 text-slate-700 border border-slate-200 font-semibold",
    blue: "bg-blue-100 text-blue-800 border border-blue-200 font-semibold",
  };
  return <span className={`inline-block text-[11px] px-2.5 py-0.5 rounded-full ${tones[tone] || tones.gray}`}>{children}</span>;
}

export const statusTone = (s) => ({
  "Pending Review": "gold",
  PENDING: "gold",
  Approved: "green",
  APPROVED: "green",
  Completed: "blue",
  COMPLETED: "blue",
  Rejected: "red",
  REJECTED: "red",
  cancelled: "red",
  graded: "green",
  pending_review: "gold",
  in_progress: "blue",
  restored: "blue",
  submitted: "green",
}[s] || "gray");
