import { useEffect, useState, useCallback } from "react";
import { Plus, Pencil, KeyRound, Search, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { api, errMsg, waLink } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { PageTitle, Panel, Empty, Loading, Modal, DeleteButton, Badge, inp, btn, btnGhost } from "../../components/dash/ui";
import { CredentialsCard } from "./Applications";

const STUDENT_FIELDS = [["name", "Full name"], ["student_id", "Student ID (editable when updating)"], ["email", "Email"], ["phone", "Phone"], ["course_id", "Course / class group", "course"], ["approval_status", "Approval status", "approval"], ["approval_remarks", "Approval / rejection remarks"], ["class_level", "Class"],
  ["school", "School"], ["parent_name", "Parent name"], ["parent_phone", "Parent phone"], ["parent_email", "Parent email"]];
const STAFF_FIELDS = [["name", "Full name"], ["email", "Login email"], ["phone", "Phone"], ["role", "Role", "role"]];

function UserForm({ initial, fields, roles, courses, onSaved, onClose }) {
  const [f, setF] = useState(initial);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (!f.name) return toast.error("Name is required");
    setBusy(true);
    try {
      const payload = { ...f };
      let data;
      if (f.id) ({ data } = await api.put(`/users/${f.id}`, payload));
      else ({ data } = await api.post("/users", payload));
      toast.success("Saved");
      onSaved(f.id ? null : data);
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  return (
    <div className="space-y-3">
      {fields.filter(([k]) => f.id || k !== "student_id").map(([k, l, type]) => (
        <label key={k} className="block"><span className="text-xs uppercase tracking-wider text-[#9AA3B8]">{l}</span>
          {type === "course" ? <select className={`${inp} mt-1`} value={f[k] || ""} onChange={(e) => setF({ ...f, [k]: e.target.value })} data-testid={`user-${k}`}><option value="">No course</option>{courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</select>
            : type === "approval" ? (
              <select className={`${inp} mt-1`} value={f[k] || "APPROVED"} onChange={(e) => setF({ ...f, [k]: e.target.value })} data-testid={`user-${k}`}>
                <option value="PENDING">PENDING</option>
                <option value="APPROVED">APPROVED</option>
                <option value="COMPLETED">COMPLETED</option>
                <option value="REJECTED">REJECTED</option>
              </select>
            )
            : type === "role" ? <select className={`${inp} mt-1`} value={f[k] || ""} onChange={(e) => setF({ ...f, [k]: e.target.value })} data-testid={`user-${k}`}>{roles.filter((r) => r.key !== "student").map((r) => <option key={r.key} value={r.key}>{r.name}</option>)}</select>
              : <input className={`${inp} mt-1`} value={f[k] || ""} onChange={(e) => setF({ ...f, [k]: e.target.value })} data-testid={`user-${k}`} />}
        </label>
      ))}
      {!f.id && <label className="block"><span className="text-xs uppercase tracking-wider text-[#9AA3B8]">Temporary password (leave blank to auto-generate)</span>
        <input className={`${inp} mt-1`} value={f.password || ""} onChange={(e) => setF({ ...f, password: e.target.value })} data-testid="user-password" /></label>}
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.active !== false} onChange={(e) => setF({ ...f, active: e.target.checked })} data-testid="user-active" /> Account active</label>
      <div className="flex justify-end gap-2 pt-2"><button className={btnGhost} onClick={onClose}>Cancel</button><button className={btn} onClick={save} disabled={busy} data-testid="user-save-btn">{busy ? "Saving…" : "Save"}</button></div>
    </div>
  );
}

function UsersTable({ role, title, sub, fields }) {
  const { can } = useAuth();
  const [items, setItems] = useState(null);
  const [roles, setRoles] = useState([]);
  const [courses, setCourses] = useState([]);
  const [q, setQ] = useState("");
  const [course, setCourse] = useState("");
  const [approvalFilter, setApprovalFilter] = useState("");
  const [edit, setEdit] = useState(null);
  const [cred, setCred] = useState(null);
  const load = useCallback(async () => {
    try { const { data } = await api.get("/users", { params: { role, q, course_id: course, approval_status: approvalFilter } }); setItems(data); } catch (e) { toast.error(errMsg(e)); setItems([]); }
  }, [role, q, course, approvalFilter]);
  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);
  useEffect(() => {
    api.get("/roles").then((r) => setRoles(r.data)).catch(() => {});
    api.get("/content/courses").then((r) => setCourses(r.data)).catch(() => {});
  }, []);
  const reset = async (u) => {
    try { const { data } = await api.post(`/users/${u.id}/reset-password`); setCred({ ...data, student_id: u.student_id || u.email, phone: u.phone }); } catch (e) { toast.error(errMsg(e)); }
  };
  const canCred = role !== "student" || can("create_student_credentials", "manage_users");
  return (
    <div>
      <PageTitle title={title} sub={sub}>
        <div className="relative"><Search size={14} className="absolute left-3 top-2.5 text-[#9AA3B8]" /><input className={`${inp} pl-8 w-52`} placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} data-testid={`${role}-search`} /></div>
        {role === "student" && <select className={`${inp} w-44`} value={course} onChange={(e) => setCourse(e.target.value)} data-testid="student-course-filter"><option value="">All courses</option>{courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</select>}
        {role === "student" && (
          <select className={`${inp} w-40`} value={approvalFilter} onChange={(e) => setApprovalFilter(e.target.value)} data-testid="student-status-filter">
            <option value="">All statuses</option>
            <option value="PENDING">PENDING</option>
            <option value="APPROVED">APPROVED</option>
            <option value="COMPLETED">COMPLETED</option>
            <option value="REJECTED">REJECTED</option>
          </select>
        )}
        {canCred && <button className={btn} onClick={() => setEdit({ role: role === "student" ? "student" : "teacher", active: true })} data-testid={`add-${role}-btn`}><Plus size={15} /> {role === "student" ? "Create student login" : "Add staff user"}</button>}
      </PageTitle>
      <Panel className="overflow-x-auto dash-scroll">
        {items === null ? <Loading /> : items.length === 0 ? <Empty text="No accounts found." /> : (
          <table className="w-full text-sm">
            <thead><tr className="text-left text-xs uppercase tracking-wider text-[#9AA3B8] border-b border-[#2a3558]">
              {[role === "student" ? "Student ID" : "Role", "Name", "Email", role === "student" ? "Course" : "Student-facing ID", "Status", ""].map((h) => <th key={h} className="px-4 py-3 font-medium">{h}</th>)}</tr></thead>
            <tbody>{items.map((u) => (
              <tr key={u.id} className="border-b border-[#2a3558]/60" data-testid={`user-row-${u.id}`}>
                <td className="px-4 py-3 font-mono-me text-[#D4AF37]">{role === "student" ? u.student_id : roles.find((r) => r.key === u.role)?.name || u.role}</td>
                <td className="px-4 py-3">{u.name}</td><td className="px-4 py-3 text-[#9AA3B8]">{u.email || "—"}</td>
                <td className="px-4 py-3">{role === "student" ? courses.find((c) => c.id === u.course_id)?.title || "—" : u.support_alias}</td>
                <td className="px-4 py-3">
                  {u.active === false ? <Badge tone="red">Suspended</Badge> : <Badge tone="green">Active</Badge>}
                  {role === "student" && (
                    <span className="ml-2">
                      <Badge
                        tone={
                          (u.approval_status || "APPROVED") === "COMPLETED"
                            ? "blue"
                            : (u.approval_status || "APPROVED") === "APPROVED"
                            ? "green"
                            : u.approval_status === "REJECTED"
                            ? "red"
                            : "gold"
                        }
                      >
                        {u.approval_status || "APPROVED"}
                      </Badge>
                    </span>
                  )}
                  {u.must_change_password && <span className="ml-2"><Badge tone="gray">Temp password</Badge></span>}
                </td>
                <td className="px-4 py-3"><div className="flex justify-end gap-2 flex-wrap">
                  {u.phone && <a className={btnGhost} href={waLink(u.phone, `Hello ${u.name}, this is Math Empire.`)} target="_blank" rel="noreferrer" aria-label="WhatsApp"><MessageCircle size={13} /></a>}
                  <button className={btnGhost} onClick={() => setEdit(u)} data-testid={`edit-user-${u.id}`}><Pencil size={13} /> Edit</button>
                  {canCred && <button className={btnGhost} onClick={() => reset(u)} data-testid={`reset-user-${u.id}`}><KeyRound size={13} /> Reset password</button>}
                  {u.role !== "super_admin" && <DeleteButton what={u.name} onConfirm={async () => { await api.delete(`/users/${u.id}`); load(); }} testid={`delete-user-${u.id}`} />}
                </div></td>
              </tr>))}</tbody>
          </table>
        )}
      </Panel>
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? `Edit ${edit.name}` : role === "student" ? "Create student login" : "Add staff user"}>
        {edit && <UserForm initial={edit} fields={fields} roles={roles} courses={courses} onClose={() => setEdit(null)}
          onSaved={(created) => { setEdit(null); load(); if (created) setCred({ ...created, student_id: created.student_id || created.email }); }} />}
      </Modal>
      <CredentialsCard cred={cred} onClose={() => setCred(null)} />
    </div>
  );
}

export const Students = () => <UsersTable role="student" title="Students" sub="Student IDs are generated automatically. Students must change the temporary password on first login." fields={STUDENT_FIELDS} />;
export const Staff = () => <UsersTable role="staff" title="Staff Users" sub="Admins, Management, Teachers and custom roles." fields={STAFF_FIELDS} />;

export function Roles() {
  const [roles, setRoles] = useState(null);
  const [perms, setPerms] = useState([]);
  const [edit, setEdit] = useState(null);
  const load = () => api.get("/roles").then((r) => setRoles(r.data)).catch((e) => toast.error(errMsg(e)));
  useEffect(() => {
    load();
    api.get("/permissions").then((r) => setPerms(r.data)).catch(() => {});
  }, []);
  const save = async () => {
    try {
      if (edit.isNew) await api.post("/roles", edit); else await api.put(`/roles/${edit.key}`, edit);
      toast.success("Role saved"); setEdit(null); load();
    } catch (e) { toast.error(errMsg(e)); }
  };
  if (!roles) return <Loading />;
  return (
    <div>
      <PageTitle title="Roles & Permissions" sub="Advanced Admin decides what every role can do. New roles work immediately — no code changes needed.">
        <button className={btn} onClick={() => setEdit({ isNew: true, name: "", permissions: [] })} data-testid="add-role-btn"><Plus size={15} /> New role</button>
      </PageTitle>
      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
        {roles.map((r) => (
          <Panel key={r.key} className="p-5" data-testid={`role-card-${r.key}`}>
            <div className="flex justify-between items-start"><div><p className="font-display text-2xl">{r.name}</p><p className="text-xs font-mono-me text-[#9AA3B8]">{r.key}</p></div>
              {r.builtin && <Badge tone="gray">Built-in</Badge>}</div>
            <p className="text-sm text-[#9AA3B8] mt-3">{r.key === "super_admin" ? "Unrestricted access" : `${r.permissions.length} permissions`}</p>
            {r.key !== "super_admin" && r.key !== "student" && <div className="flex gap-2 mt-4">
              <button className={btnGhost} onClick={() => setEdit({ ...r })} data-testid={`edit-role-${r.key}`}><Pencil size={13} /> Edit permissions</button>
              {!r.builtin && <DeleteButton what={`role ${r.name}`} onConfirm={async () => { await api.delete(`/roles/${r.key}`); load(); }} testid={`delete-role-${r.key}`} />}
            </div>}
          </Panel>
        ))}
      </div>
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.isNew ? "New role" : `Permissions: ${edit?.name}`} wide>
        {edit && <div className="space-y-4">
          <input className={inp} placeholder="Role name" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} data-testid="role-name-input" />
          <div className="grid sm:grid-cols-2 gap-2">
            {perms.map((p) => (
              <label key={p.key} className="flex gap-2 items-start text-sm p-2 border border-[#2a3558] rounded-sm">
                <input type="checkbox" className="mt-1" checked={edit.permissions.includes(p.key)} data-testid={`perm-${p.key}`}
                  onChange={(e) => setEdit({ ...edit, permissions: e.target.checked ? [...edit.permissions, p.key] : edit.permissions.filter((x) => x !== p.key) })} />
                <span><span className="block">{p.label}</span><span className="text-[10px] font-mono-me text-[#6b7491]">{p.key}</span></span>
              </label>
            ))}
          </div>
          <div className="flex justify-end gap-2"><button className={btnGhost} onClick={() => setEdit(null)}>Cancel</button><button className={btn} onClick={save} data-testid="role-save-btn">Save role</button></div>
        </div>}
      </Modal>
    </div>
  );
}
