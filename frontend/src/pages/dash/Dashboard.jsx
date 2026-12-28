import { useEffect, useState } from "react";
import { NavLink, Route, Routes, Navigate, Link } from "react-router-dom";
import { LayoutDashboard, FileUser, Users, UsersRound, ShieldCheck, ClipboardList, MessageSquare, Bell, BookOpen, Video, Image, Trophy, Award,
  Library, Quote, Palette, ScrollText, DatabaseBackup, KeyRound, LogOut, Menu, FileText, FolderOpen, GraduationCap, ExternalLink, Search, Eye, ShieldAlert, ArrowLeft, Smartphone, Calendar, QrCode, Camera, FlaskConical } from "lucide-react";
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
import PaymentsLedger from "./PaymentsLedger";
import TimetableAdmin from "./TimetableAdmin";
import AdminQRHub from "./AdminQRHub";
import PaperScanner from "./PaperScanner";
import TestingRoom from "./TestingRoom";
import AdminScannerModal from "../../components/dash/AdminScannerModal";
import MasterAccessPanel from "../../components/dash/MasterAccessPanel";
import FestivalLogo from "../../components/FestivalLogo";
import { PasswordForm } from "../ChangePassword";
import { PageTitle, Panel } from "../../components/dash/ui";
import { toast } from "sonner";
import "./DashboardClassic.css";
import { api, errMsg, fileUrl } from "../../lib/api";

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
  const [scannerOpen, setScannerOpen] = useState(false);
  const [menuQuery, setMenuQuery] = useState("");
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
      ["paper-scanner", "Paper & Notes Scanner", Camera, sa || ["admin", "management", "teacher"].includes(user.role)],
      ["timetable", "Timetable", Calendar, sa || ["admin", "management", "teacher"].includes(user.role)],
      ["scorecards", "Scorecards (Top 3)", Trophy, sa || can("manage_tests", "manage_students")],
      ["payments", "Fees AI & Face Lock", ShieldCheck, sa || ["admin", "management", "teacher"].includes(user.role)],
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
      ["testing-room", "Testing Room", FlaskConical, sa && !user._master_access],
      ["admin-hub", "Admin QR & Contacts Hub", QrCode, sa],
      ["app-control", "Download APKs & Control", Smartphone, sa],
      ["logs", "Activity Logs", ScrollText, can("view_logs")],
      ["backup", "Backup & Recovery", DatabaseBackup, sa],
      ["account", "My Account", KeyRound, true],
      ["maintenance", "Maintenance Mode", ShieldCheck, sa],
    ]],
  ];
  const q = menuQuery.trim().toLowerCase();
  const visibleGroups = groups
    .map(([g, items]) => [
      g,
      items.filter((i) => i[3] && (!q || i[1].toLowerCase().includes(q) || g.toLowerCase().includes(q))),
    ])
    .filter(([, items]) => items.length > 0);
  const linkCls = ({ isActive }) =>
    `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13px] transition-all ${
      isActive ? "active bg-[#0f9d8a] text-white font-semibold" : "text-slate-600 hover:bg-white hover:text-[#0f9d8a]"
    }`;
  const side = (
    <aside className="w-64 shrink-0 bg-[#f4f7f9] border-r border-slate-200 h-screen sticky top-0 flex flex-col">
      <div className="px-5 py-4 border-b border-slate-200/80">
        <Link to="/" className="flex items-center gap-3">
          <FestivalLogo src={fileUrl("/brand/logo.png")} alt="Math Empire" className="w-10 h-10" />
          <span>
            <span className="block font-display text-lg font-bold tracking-wide text-[#0f172a]">MATH EMPIRE</span>
            <span className="block text-[10px] font-bold uppercase tracking-[0.18em] text-[#0f9d8a]" data-testid="panel-name">
              {PANEL_NAMES[user.role] || `${user.role_name} Panel`}
            </span>
          </span>
        </Link>
      </div>
      <div className="px-3.5 pt-3.5">
        <Link
          to="/dashboard/account"
          onClick={() => setOpen(false)}
          className="flex items-center gap-3 rounded-2xl bg-white border border-slate-200/90 p-2.5 shadow-2xs hover:border-[#0f9d8a]/50 transition-colors"
        >
          <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#0f9d8a] to-[#0ea5e9] text-white flex items-center justify-center text-sm font-bold shrink-0">
            {(user.name || "A").charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-[#0f172a] truncate">{user.name}</p>
            <p className="text-[10px] font-medium text-slate-500 truncate">{user.role_name || user.role}</p>
          </div>
        </Link>
      </div>
      <nav className="flex-1 overflow-y-auto dash-scroll p-3 space-y-4">
        {visibleGroups.map(([g, items]) => (
          <div key={g}>
            <p className="px-3 mb-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">{g}</p>
            {items.map(([path, label, Icon]) => (
              <NavLink
                key={path}
                to={`/dashboard${path ? `/${path}` : ""}`}
                end
                className={linkCls}
                onClick={() => setOpen(false)}
                data-testid={`side-${path || "overview"}`}
              >
                <Icon size={16} /> {label}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>
      <div className="p-3.5 border-t border-slate-200/80 text-sm">
        <button
          onClick={logout}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:text-red-600 hover:bg-red-50 transition-colors"
          data-testid="logout-btn"
        >
          <LogOut size={14} /> Sign out
        </button>
      </div>
    </aside>
  );
  return (
    <div className="me-dashboard flex min-h-screen bg-[#f3f6fa] text-[#1e293b]">
      <div className="hidden lg:block">{side}</div>
      {open && <div className="fixed inset-0 z-50 lg:hidden flex"><div>{side}</div><div className="flex-1 bg-slate-900/40 backdrop-blur-xs" onClick={() => setOpen(false)} /></div>}
      <div className="flex-1 min-w-0">
        <header className="h-16 border-b border-[#e5ebf3] flex items-center justify-between gap-4 px-5 lg:px-8 bg-white sticky top-0 z-30">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <button
              className="lg:hidden w-9 h-9 rounded-xl border border-slate-200 flex items-center justify-center text-slate-600"
              onClick={() => setOpen(true)}
              aria-label="Open menu"
              data-testid="dash-menu-toggle"
            >
              <Menu size={18} />
            </button>
            <div className="relative w-full max-w-xs hidden sm:block">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={menuQuery}
                onChange={(e) => setMenuQuery(e.target.value)}
                placeholder="Search dashboard tabs…"
                aria-label="Search dashboard menu"
                className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 bg-[#f8fafc] focus:bg-white focus:border-[#0f9d8a] outline-none"
              />
            </div>
          </div>
          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            {sa && !user._master_access && (
              <button
                type="button"
                onClick={() => setScannerOpen(true)}
                className="text-xs px-3 py-2 rounded-xl border border-[#0f9d8a]/35 bg-[#f0fdf9] text-[#0f9d8a] font-semibold hover:bg-[#ccfbf1] flex items-center gap-1.5 whitespace-nowrap"
                data-testid="admin-scanner-open"
              >
                <QrCode size={14} /> Admin Scanner
              </button>
            )}
            <MasterAccessPanel user={user} />
            <Link to="/" target="_blank" rel="noreferrer" className="text-xs font-medium text-slate-600 hover:text-[#0f9d8a] flex items-center gap-1 whitespace-nowrap">
              <ExternalLink size={13} /> View website
            </Link>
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
            <Route path="paper-scanner" element={<PaperScanner />} />
            <Route path="timetable" element={<TimetableAdmin />} />
            <Route path="scorecards" element={<ScorecardsAdmin />} />
            <Route path="payments" element={<PaymentsLedger />} />
            {sa && <Route path="testing-room" element={<TestingRoom />} />}
            {sa && <Route path="admin-hub" element={<AdminQRHub />} />}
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
      <AdminScannerModal open={scannerOpen} onClose={() => setScannerOpen(false)} />
    </div>
  );
}
