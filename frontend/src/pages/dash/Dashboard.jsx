import { useEffect, useState } from "react";
import { NavLink, Route, Routes, Navigate, Link } from "react-router-dom";
import { LayoutDashboard, FileUser, Users, UsersRound, ShieldCheck, ClipboardList, MessageSquare, Bell, BookOpen, Video, Image, Trophy, Award,
  Library, Quote, Palette, ScrollText, DatabaseBackup, KeyRound, LogOut, Menu, FileText, FolderOpen, GraduationCap, ExternalLink, Search, Eye, ShieldAlert, ArrowLeft, Smartphone } from "lucide-react";
import { useAuth, PANEL_NAMES } from "../../lib/auth";
import CrudManager from "../../components/dash/CrudManager";
import { CONTENT } from "../../components/dash/modules";
import AlertWatcher, { NotificationBell } from "../../components/dash/Alerts";
import Overview from "./Overview";
import TeacherOverview from "./TeacherOverview";
import Applications from "./Applications";
import { Students, Staff, Roles } from "./People";
import Groups from "./Groups";
import Tests from "./Tests";
import Messages from "./Messages";
import NotificationsPage from "./NotificationsPage";
import { Logs, Backup } from "./Logs";
import Designer from "./Designer";
import AppControl, { ScorecardsAdmin } from "./AppControl";
import { PasswordForm } from "../ChangePassword";
import { PageTitle, Panel } from "../../components/dash/ui";
import { toast } from "sonner";
import "./DashboardClassic.css";
import { api, errMsg, fileUrl } from "../../lib/api";


function MasterAccessControl({ user }) {
  const { enterMasterAccess, exitMasterAccess } = useAuth();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [items, setItems] = useState([]);
  const [selected, setSelected] = useState(null);
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);

  const searchUsers = async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/users", { params: { q: query.trim() } });
      setItems((data || []).filter((u) => u.active !== false && u.id !== user.id));
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setLoading(false);
    }
  };

  const enter = async () => {
    if (!selected || !code.trim()) {
      toast.error("Select an account and enter the Master Code.");
      return;
    }
    setBusy(true);
    try {
      await enterMasterAccess(selected.id, code);
      toast.success("Master Access enabled.");
      window.location.hash = selected.role === "student" ? "#/student" : "#/dashboard";
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  if (user._master_access) {
    return (
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-xs px-3 py-2 rounded border border-amber-500/40 bg-amber-500/10 text-amber-300 flex items-center gap-2">
          <ShieldAlert size={14} /> Master Access active · Temporary session
        </span>
        <button
          onClick={exitMasterAccess}
          className="text-xs px-3 py-2 rounded border border-amber-500/50 text-amber-200 hover:bg-amber-500/10 flex items-center gap-2"
        >
          <ArrowLeft size={14} /> Exit Master Access
        </button>
      </div>
    );
  }

  if (user.role !== "super_admin") return null;

  return (
    <>
      <button
        onClick={() => { setOpen(true); setItems([]); setSelected(null); setCode(""); }}
        className="text-xs px-3 py-2 rounded border border-amber-500/40 text-amber-300 hover:bg-amber-500/10 flex items-center gap-2"
        data-testid="master-access-open"
      >
        <Eye size={14} /> Master Access
      </button>

      {open && (
        <div className="fixed inset-0 z-[100] bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-xl bg-[#1C2541] border border-[#39476d] rounded-lg p-5 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg text-[#FFFFF0] font-semibold">Master Access</h2>
                <p className="text-xs text-[#9AA3B8] mt-1">Find an account and temporarily enter it without its password.</p>
              </div>
              <button onClick={() => setOpen(false)} className="text-[#9AA3B8] hover:text-white">✕</button>
            </div>

            <div className="flex gap-2">
              <input
                className="flex-1 min-w-0 bg-[#0B132B] border border-[#39476d] rounded px-3 py-2 text-sm text-white"
                placeholder="Search name, email or Student ID"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") searchUsers(); }}
              />
              <button onClick={searchUsers} disabled={loading} className="px-4 py-2 rounded bg-[#D4AF37] text-[#0B132B] text-sm font-semibold disabled:opacity-50">
                <Search size={15} />
              </button>
            </div>

            <div className="max-h-56 overflow-y-auto space-y-2">
              {loading && <p className="text-sm text-[#9AA3B8]">Searching accounts…</p>}
              {!loading && items.length === 0 && <p className="text-xs text-[#9AA3B8]">Search to display matching active accounts.</p>}
              {items.map((u) => (
                <button
                  key={u.id}
                  onClick={() => setSelected(u)}
                  className={`w-full text-left p-3 rounded border text-sm ${
                    selected?.id === u.id
                      ? "border-[#D4AF37] bg-[#D4AF37]/10"
                      : "border-[#39476d] hover:bg-white/5"
                  }`}
                >
                  <span className="block text-[#FFFFF0]">{u.name}</span>
                  <span className="block text-xs text-[#9AA3B8]">{u.email || u.student_id || u.id} · {u.role_name || u.role}</span>
                </button>
              ))}
            </div>

            {selected && (
              <div className="space-y-2 border-t border-[#39476d] pt-3">
                <p className="text-sm text-[#D4AF37]">Selected: {selected.name} ({selected.role_name || selected.role})</p>
                <input
                  type="password"
                  autoComplete="off"
                  className="w-full bg-[#0B132B] border border-[#39476d] rounded px-3 py-2 text-sm text-white"
                  placeholder="Enter your Master Code"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                />
                <button
                  onClick={enter}
                  disabled={busy || !code.trim()}
                  className="w-full px-4 py-2 rounded bg-[#D4AF37] text-[#0B132B] text-sm font-semibold disabled:opacity-50"
                >
                  {busy ? "Entering account…" : "Enter Selected Account"}
                </button>
              </div>
            )}
            <p className="text-[11px] text-[#9AA3B8]">Access expires after 30 minutes. Master Access is recorded in Activity Logs.</p>
          </div>
        </div>
      )}
    </>
  );
}

const ICONS = { courses: GraduationCap, videos: Video, questionPapers: FileText, materials: FolderOpen, gallery: Image, toppers: Trophy, achievers: Trophy, achievements: Award, books: Library, testimonials: Quote };

function Account() {
  const { user } = useAuth();
  return (
    <div>
      <PageTitle title="My Account" sub={`${user.name} · ${user.email} · ${user.role_name}`} />
      <Panel className="p-6 space-y-6">
        <p className="text-sm text-[#9AA3B8]">Your student-facing address: <span className="text-[#D4AF37] font-mono-me">{user.support_alias || "—"}</span></p>
        <PasswordForm />
      </Panel>
    </div>
  );
}

function MaintenanceControl() {
  const [enabled, setEnabled] = useState(false);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get("/maintenance/status")
      .then(({ data }) => {
        setEnabled(data.enabled);
        setMessage(data.message || "");
      })
      .catch((e) => toast.error(errMsg(e)))
      .finally(() => setLoading(false));
  }, []);

  const save = async (nextEnabled) => {
    setSaving(true);
    try {
      const { data } = await api.put("/maintenance/status", {
        enabled: nextEnabled,
        message
      });

      setEnabled(data.enabled);
      setMessage(data.message);
      toast.success(
        data.enabled ? "Maintenance Mode ON" : "Maintenance Mode OFF"
      );
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <p>Loading maintenance settings...</p>;

  return (
    <div>
      <PageTitle
        title="Website Maintenance"
        sub="Control maintenance mode for your website."
      />

      <Panel className="p-6 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg text-[#FFFFF0]">
              Maintenance Mode
            </h3>
            <p className="text-sm text-[#9AA3B8]">
              Current status: {enabled ? "ON" : "OFF"}
            </p>
          </div>

          <span className={enabled ? "text-red-400" : "text-green-400"}>
            {enabled ? "● ENABLED" : "● DISABLED"}
          </span>
        </div>

        <div>
          <label className="block text-sm mb-2">
            Maintenance Message
          </label>
          <textarea
            className="w-full bg-[#0B132B] border border-[#2a3558] rounded p-3"
            rows={4}
            maxLength={1000}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Enter maintenance message..."
          />
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            className="me-btn"
            disabled={saving}
            onClick={() => save(true)}
          >
            {saving ? "Saving..." : "Enable Maintenance"}
          </button>

          <button
            className="me-btn me-btn-ghost"
            disabled={saving}
            onClick={() => save(false)}
          >
            {saving ? "Saving..." : "Disable Maintenance"}
          </button>
        </div>
      </Panel>
    </div>
  );
}

function MediaLibrary() {
  const [files, setFiles] = useState(null);
  const load = () => api.get("/files").then((r) => setFiles(r.data)).catch((e) => { toast.error(errMsg(e)); setFiles([]); });
  useEffect(() => { load(); }, []);
  const remove = async (f) => {
    if (!window.confirm(`Delete "${f.original_filename || f.id}"?`)) return;
    try { await api.delete(`/files/${f.id}`); toast.success("Media deleted"); load(); } catch (e) { toast.error(errMsg(e)); }
  };
  return (
    <div data-testid="media-library">
      <PageTitle title="Media Library" sub="Manage uploaded thumbnails, course covers, student photos, certificates, and videos." />
      <Panel className="p-5">
        {!files ? <p className="text-sm text-[#9AA3B8]">Loading media…</p> : files.length === 0 ? <p className="text-sm text-[#9AA3B8]">No uploaded files yet.</p> : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {files.map((f) => (
              <div key={f.id} className="border border-[#dbe3ec] rounded-md p-3 flex flex-col gap-2">
                {f.content_type?.startsWith("image/") && f.public ? (
                  <img src={fileUrl(`/api/files/${f.id}`)} alt={f.original_filename || ""} className="w-full h-36 object-cover rounded" />
                ) : (
                  <div className="w-full h-36 bg-[#f1f5f9] rounded flex items-center justify-center text-xs text-[#64748b] uppercase">
                    {f.content_type || "file"}
                  </div>
                )}
                <p className="text-xs font-medium truncate">{f.original_filename || f.id}</p>
                <p className="text-[11px] text-[#64748b]">{((f.size || 0) / 1024).toFixed(1)} KB · {f.public ? "Public" : "Private"}</p>
                <button type="button" onClick={() => remove(f)} className="text-xs text-red-600 hover:underline self-start">Delete</button>
              </div>
            ))}
          </div>
        )}
      </Panel>
    </div>
  );
}

export default function Dashboard() {
  const { user, can, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const sa = user.role === "super_admin";
  const groups = [
    ["Overview", [["", "Dashboard", LayoutDashboard, true]]],
    ["Admissions & People", [
      ["applications", "Applications", FileUser, can("view_admissions", "approve_admissions")],
      ["students", "Students", Users, can("manage_students", "create_student_credentials")],
      ["groups", "Course Groups", UsersRound, can("manage_groups", "send_messages", "manage_students")],
      ["staff", "Staff Users", ShieldCheck, can("manage_users")],
      ["roles", "Roles & Permissions", KeyRound, can("manage_roles")],
    ]],
    ["Academics", [
      ["tests", "Online Tests", ClipboardList, can("manage_tests", "restore_exams")],
      ["scorecards", "Scorecards (Top 3)", Trophy, sa || can("manage_tests", "manage_students")],
      ...["courses", "videos", "questionPapers", "materials"].map((k) => [k, CONTENT[k].title, ICONS[k], can(CONTENT[k].perm)]),
    ]],
    ["Communication", [
      ["messages", "Messages", MessageSquare, can("send_messages")],
      ["notifications", "Notifications", Bell, true],
    ]],
    ["Website", [
      ["designer", "Website Designer", Palette, can("manage_website")],
      ...["toppers", "achievements", "gallery", "books", "testimonials"].map((k) => [k, CONTENT[k].title, ICONS[k], can(CONTENT[k].perm)]),
      ["media", "Media Library", Image, can("manage_videos", "manage_gallery", "manage_courses", "manage_toppers", "manage_achievements")],
    ]],
   ["System", [
  ["app-control", "App & APK Control", Smartphone, sa],
  ["logs", "Activity Logs", ScrollText, can("view_logs")],
  ["backup", "Backup & Recovery", DatabaseBackup, sa],
  ["account", "My Account", KeyRound, true],
  ["maintenance", "Maintenance Mode", ShieldCheck, sa],
]],
  ];
  const linkCls = ({ isActive }) => `flex items-center gap-3 px-3 py-2 rounded-sm text-sm transition-colors ${isActive ? "bg-[#D4AF37]/15 text-[#D4AF37]" : "text-[#C9CCD6] hover:bg-white/5"}`;
  const side = (
    <aside className="w-64 shrink-0 bg-[#1C2541] border-r border-[#2a3558] h-screen sticky top-0 flex flex-col">
      <div className="p-5 border-b border-[#2a3558]">
        <Link to="/" className="flex items-center gap-3"><img src={fileUrl("/brand/logo.png")} alt="Math Empire" className="w-10 h-10" />
          <span><span className="block font-display text-lg tracking-widest text-[#FFFFF0]">MATH EMPIRE</span>
            <span className="block text-[10px] uppercase tracking-[0.2em] text-[#D4AF37]" data-testid="panel-name">{PANEL_NAMES[user.role] || `${user.role_name} Panel`}</span></span></Link>
      </div>
      <nav className="flex-1 overflow-y-auto dash-scroll p-3 space-y-5">
        {groups.map(([g, items]) => items.some((i) => i[3]) && (
          <div key={g}>
            <p className="px-3 mb-1 text-[10px] uppercase tracking-[0.2em] text-[#6b7491]">{g}</p>
            {items.filter((i) => i[3]).map(([path, label, Icon]) => (
              <NavLink key={path} to={`/dashboard${path ? `/${path}` : ""}`} end className={linkCls} onClick={() => setOpen(false)} data-testid={`side-${path || "overview"}`}><Icon size={16} /> {label}</NavLink>
            ))}
          </div>
        ))}
      </nav>
      <div className="p-4 border-t border-[#2a3558] text-sm">
        <p className="text-[#FFFFF0] truncate">{user.name}</p>
        <p className="text-xs text-[#9AA3B8] truncate">{user.email}</p>
        <button onClick={logout} className="mt-3 flex items-center gap-2 text-[#9AA3B8] hover:text-red-300" data-testid="logout-btn"><LogOut size={14} /> Sign out</button>
      </div>
    </aside>
  );
  return (
    <div className="me-dashboard flex min-h-screen bg-[#f3f6fa] text-[#334155]">
      <div className="hidden lg:block">{side}</div>
      {open && <div className="fixed inset-0 z-50 lg:hidden flex"><div>{side}</div><div className="flex-1 bg-black/60" onClick={() => setOpen(false)} /></div>}
      <div className="flex-1 min-w-0">
        <header className="h-16 border-b border-[#2a3558] flex items-center justify-between px-5 lg:px-8 bg-[#0B132B]/95 backdrop-blur sticky top-0 z-30">
          <button className="lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu" data-testid="dash-menu-toggle"><Menu /></button>
          <p className="hidden lg:block text-xs uppercase tracking-[0.25em] text-[#9AA3B8]">{PANEL_NAMES[user.role] || `${user.role_name} Panel`}</p>
          <div className="flex items-center gap-3">
            <MasterAccessControl user={user} />
            <Link to="/" target="_blank" rel="noreferrer" className="text-xs text-[#9AA3B8] hover:text-[#D4AF37] flex items-center gap-1"><ExternalLink size={13} /> View website</Link>
            <NotificationBell />
          </div>
        </header>
        <main className="p-5 lg:p-8">
          <Routes>
           <Route
  index
  element={
    user.role === "teacher"
      ? <TeacherOverview />
      : <Overview />
  }
/>
            {can("view_admissions", "approve_admissions") && <Route path="applications" element={<Applications />} />}
            <Route path="students" element={<Students />} />
            <Route path="staff" element={<Staff />} />
            <Route path="roles" element={<Roles />} />
            <Route path="groups" element={<Groups />} />
            <Route path="tests" element={<Tests />} />
            <Route path="scorecards" element={<ScorecardsAdmin />} />
            {sa && <Route path="app-control" element={<AppControl />} />}
            <Route path="messages" element={<Messages />} />
            <Route path="notifications" element={<NotificationsPage />} />
            {Object.values(CONTENT).map((c) => <Route key={c.kind} path={c.kind} element={<CrudManager key={c.kind} config={c} />} />)}
            <Route path="designer" element={<Designer />} />
            <Route path="media" element={<MediaLibrary />} />
            <Route path="logs" element={<Logs />} />
            <Route path="backup" element={<Backup />} />
            {sa && (
  <Route
    path="maintenance"
    element={<MaintenanceControl />}
  />
)}
            <Route path="account" element={<Account />} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </main>
      </div>
      <AlertWatcher />
    </div>
  );
}
