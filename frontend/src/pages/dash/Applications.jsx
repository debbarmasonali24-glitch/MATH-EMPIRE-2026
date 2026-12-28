import { useEffect, useState, useCallback } from "react";
import { Search, Eye, MessageCircle, Check, X, Copy } from "lucide-react";
import { toast } from "sonner";
import { api, errMsg, fmtDate, privateUrl, waLink } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { PageTitle, Panel, Empty, Loading, Modal, DeleteButton, Badge, statusTone, inp, btn, btnGhost } from "../../components/dash/ui";

export function CredentialsCard({ cred, onClose }) {
  return (
    <Modal open={!!cred} onClose={onClose} title="Student login created">
      {cred && (
        <div className="space-y-4 text-sm" data-testid="credentials-popup">
          <p className="text-[#9AA3B8]">Share these with the student. The temporary password is shown only once and must be changed on first login.</p>
          <div className="bg-[#0B132B] border border-[#D4AF37]/30 p-4 font-mono-me space-y-2">
            <p>Student ID: <b className="text-[#D4AF37]" data-testid="cred-student-id">{cred.student_id}</b></p>
            <p>Temporary password: <b className="text-[#D4AF37]" data-testid="cred-temp-password">{cred.temp_password}</b></p>
          </div>
          <p className={cred.credentials_emailed ? "text-emerald-300" : "text-amber-300"} data-testid="cred-email-status">
            {cred.credentials_emailed ? "A welcome email with the Student ID and a secure set-password link was sent." : "Email could not be sent — share the credentials manually."}
          </p>
          <div className="flex flex-wrap gap-2">
            <button className={btnGhost} onClick={() => { navigator.clipboard.writeText(`Student ID: ${cred.student_id}\nTemporary password: ${cred.temp_password}`); toast.success("Copied"); }}><Copy size={13} /> Copy</button>
            {cred.phone && <a className={btnGhost} target="_blank" rel="noreferrer" href={waLink(cred.phone, `Welcome to Math Empire! Student ID: ${cred.student_id}\nTemporary password: ${cred.temp_password}\nLogin: ${window.location.href.split("#")[0]}#/login (change password on first login)`)}><MessageCircle size={13} /> Send on WhatsApp</a>}
          </div>
        </div>
      )}
    </Modal>
  );
}

function Detail({ app, onDone, onClose }) {
  const { can } = useAuth();
  const [remarks, setRemarks] = useState(app.remarks || "");
  const [busy, setBusy] = useState(false);
  const decide = async (decision) => {
    setBusy(true);
    try {
      const { data } = await api.post(`/applications/${app.id}/decision`, { decision, remarks });
      toast.success(`Application ${data.status.toLowerCase()}`);
      onDone(data.status === "Approved" && data.temp_password ? { ...data, phone: app.phone } : null);
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  const saveRemark = async () => {
    try { await api.post(`/applications/${app.id}/remark`, { remarks }); toast.success("Remark saved"); onDone(null, true); } catch (e) { toast.error(errMsg(e)); }
  };
  const rows = [["Date of birth", app.dob], ["Gender", app.gender], ["Phone", app.phone], ["Email", app.email], ["Parent / guardian", app.parent_name],
    ["Parent phone", app.parent_phone], ["Parent email", app.parent_email], ["School", app.school], ["Class", app.class_level], ["Board", app.board],
    ["Course", app.course_title], ["Address", app.address], ["Academic info", app.academic_info]];
  return (
    <div className="space-y-5" data-testid="application-detail">
      <div className="flex flex-wrap gap-3 items-center"><span className="font-mono-me text-[#D4AF37]">{app.application_id}</span><Badge tone={statusTone(app.status)}>{app.status}</Badge>
        {app.student_id && <Badge tone="green">Student ID {app.student_id}</Badge>}</div>
      <div className="grid sm:grid-cols-2 gap-x-6 gap-y-2 text-sm">{rows.map(([l, v]) => <p key={l}><span className="text-[#9AA3B8]">{l}: </span>{v || "—"}</p>)}</div>
      {app.documents?.length > 0 && <div className="text-sm"><p className="text-[#9AA3B8] mb-1">Documents</p>{app.documents.map((d) => <a key={d.id} className="block text-[#D4AF37] underline" href={privateUrl(d.url)} target="_blank" rel="noreferrer">{d.name}</a>)}</div>}
      <div>
        <p className="text-xs uppercase tracking-wider text-[#9AA3B8] mb-1">Remarks</p>
        <textarea className={inp} rows={2} value={remarks} onChange={(e) => setRemarks(e.target.value)} data-testid="application-remarks" />
        <button className={`${btnGhost} mt-2`} onClick={saveRemark} data-testid="save-remark-btn">Save remark</button>
      </div>
      <div>
        <p className="text-xs uppercase tracking-wider text-[#9AA3B8] mb-2">History</p>
        {(app.history || []).map((h, i) => <p key={i} className="text-xs text-[#C9CCD6]">{fmtDate(h.at)} · {h.by} · {h.action}{h.remarks && ` — ${h.remarks}`}</p>)}
      </div>
      <div className="flex flex-wrap gap-2 pt-3 border-t border-[#2a3558]">
        <a className={btnGhost} href={waLink(app.phone, `Hello ${app.full_name}, this is Math Empire regarding your application ${app.application_id}.`)} target="_blank" rel="noreferrer"><MessageCircle size={13} /> WhatsApp applicant</a>
        {app.status === "Pending Review" && can("approve_admissions") && <>
          <button className={btn} disabled={busy} onClick={() => decide("approved")} data-testid="approve-application-btn"><Check size={14} /> Approve &amp; create login</button>
          <button className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-50" disabled={busy} onClick={() => decide("completed")} data-testid="complete-application-btn"><Check size={14} /> Completed</button>
          <button className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold bg-red-600 hover:bg-red-700 text-white disabled:opacity-50" disabled={busy} onClick={() => decide("rejected")} data-testid="reject-application-btn"><X size={14} /> Reject</button>
        </>}
        {app.status === "Approved" && can("approve_admissions") && (
          <button className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-50" disabled={busy} onClick={() => decide("completed")} data-testid="complete-application-btn">
            <Check size={14} /> Mark Completed
          </button>
        )}
        <button className={btnGhost} onClick={onClose}>Close</button>
      </div>
    </div>
  );
}

export default function Applications() {
  const { can } = useAuth();
  const [items, setItems] = useState(null);
  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(null);
  const [cred, setCred] = useState(null);
  const load = useCallback(async () => {
    try { const { data } = await api.get("/applications", { params: { status, q } }); setItems(data); } catch (e) { toast.error(errMsg(e)); setItems([]); }
  }, [status, q]);
  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);
  return (
    <div>
      <PageTitle title="Admission Applications" sub="Approving creates the student login, enrols them in the course group and emails their Student ID.">
        <div className="relative"><Search size={14} className="absolute left-3 top-2.5 text-[#9AA3B8]" />
          <input className={`${inp} pl-8 w-56`} placeholder="Search name, ID, phone…" value={q} onChange={(e) => setQ(e.target.value)} data-testid="applications-search" /></div>
        <select className={`${inp} w-44`} value={status} onChange={(e) => setStatus(e.target.value)} data-testid="applications-status-filter">
          <option value="">All statuses</option><option>Pending Review</option><option>Approved</option><option>Completed</option><option>Rejected</option></select>
      </PageTitle>
      <Panel className="overflow-x-auto dash-scroll">
        {items === null ? <Loading /> : items.length === 0 ? <Empty text="No applications found." /> : (
          <table className="w-full text-sm">
            <thead><tr className="text-left text-xs uppercase tracking-wider text-[#9AA3B8] border-b border-[#2a3558]">
              {["Application ID", "Student", "Course", "Phone", "Submitted", "Status", ""].map((h) => <th key={h} className="px-4 py-3 font-medium">{h}</th>)}</tr></thead>
            <tbody>{items.map((a) => (
              <tr key={a.id} className="border-b border-[#2a3558]/60" data-testid={`application-row-${a.application_id}`}>
                <td className="px-4 py-3 font-mono-me text-[#D4AF37]">{a.application_id}</td><td className="px-4 py-3">{a.full_name}</td>
                <td className="px-4 py-3">{a.course_title}</td><td className="px-4 py-3">{a.phone}</td><td className="px-4 py-3 text-[#9AA3B8]">{fmtDate(a.created_at)}</td>
                <td className="px-4 py-3"><Badge tone={statusTone(a.status)}>{a.status}</Badge></td>
                <td className="px-4 py-3"><div className="flex justify-end gap-2">
                  <button className={btnGhost} onClick={() => setOpen(a)} data-testid={`view-application-${a.application_id}`}><Eye size={13} /> View</button>
                  {can("delete_admissions") && <DeleteButton what={`application ${a.application_id}`} onConfirm={async () => { await api.delete(`/applications/${a.id}`); load(); }} testid={`delete-application-${a.application_id}`} />}
                </div></td>
              </tr>))}</tbody>
          </table>
        )}
      </Panel>
      <Modal open={!!open} onClose={() => setOpen(null)} title={open?.full_name} wide>
        {open && <Detail app={open} onClose={() => setOpen(null)} onDone={(c, keep) => { if (!keep) setOpen(null); if (c) setCred(c); load(); }} />}
      </Modal>
      <CredentialsCard cred={cred} onClose={() => setCred(null)} />
    </div>
  );
}
