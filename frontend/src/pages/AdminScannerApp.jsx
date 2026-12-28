import { useState } from "react";
import { QrCode, LogOut, ArrowLeft, User, Bell, MessageSquare } from "lucide-react";
import { useAuth } from "../lib/auth";
import { fileUrl } from "../lib/api";
import AdminQRHub from "./dash/AdminQRHub";
import StudentPanel from "./student/StudentPanel";
import TeacherOverview from "./dash/TeacherOverview";

/**
 * Standalone mobile-first Admin Scanner App (no full Dashboard sidebar/header).
 * Opens directly from MathEmpire-Admin-Scanner.apk (#/admin-scanner-app).
 * Pressing Back or Return ALWAYS returns to the Scanning Page, never main Dashboard.
 */
export default function AdminScannerApp() {
  const { user, logout, login, exitMasterAccess } = useAuth();
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    setErr("");
    setBusy(true);
    try {
      await login(email.trim(), pw);
    } catch (er) {
      setErr(er?.response?.data?.detail || "Invalid credentials");
    } finally {
      setBusy(false);
    }
  };

  if (!user) {
    return (
      <div className="min-h-screen bg-[#f4f5fb] flex items-center justify-center p-4">
        <div className="w-full max-w-sm bg-white border border-slate-200 rounded-3xl p-6 shadow-lg space-y-4">
          <div className="text-center space-y-2">
            <img src={fileUrl("/brand/logo.png")} alt="Math Empire" className="w-16 h-16 mx-auto rounded-full" />
            <h1 className="font-display text-2xl font-bold text-slate-900">ME Admin Scanner</h1>
            <p className="text-xs text-slate-500">Sign in with Advanced Admin account</p>
          </div>
          {err && <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg p-2.5">{err}</p>}
          <form onSubmit={handleLogin} className="space-y-3">
            <input
              type="email"
              className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-900"
              placeholder="Admin email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <input
              type="password"
              className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-900"
              placeholder="Password"
              value={pw}
              onChange={(e) => setPw(e.target.value)}
              required
            />
            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 rounded-xl bg-[#0f9d8a] hover:bg-[#0c8575] text-white text-sm font-semibold"
            >
              {busy ? "Signing in…" : "Open Admin Scanner"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // If Admin just scanned into a Student or Staff account, stay inside the Scanner App frame
  // and provide an explicit Return to Scanner button (never jumps to main Dashboard).
  if (user._master_access) {
    return (
      <div className="min-h-screen bg-[#f4f5fb] text-slate-900">
        <header className="sticky top-0 z-50 h-14 bg-white border-b border-slate-200 px-4 flex items-center justify-between gap-3 shadow-sm">
          <button
            type="button"
            onClick={exitMasterAccess}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#7c6dfa] text-white text-xs font-semibold hover:bg-[#6a5af5]"
          >
            <ArrowLeft size={14} /> Return to Scanner
          </button>
          <span className="text-xs font-semibold text-slate-600 truncate">
            Viewing: {user.name} ({user.role_name || user.role})
          </span>
        </header>
        {user.role === "student" ? (
          <StudentPanel />
        ) : (
          <main className="p-4 max-w-4xl mx-auto space-y-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-violet-100 text-violet-700 flex items-center justify-center font-bold text-lg">
                  <User size={22} />
                </div>
                <div>
                  <h2 className="font-bold text-lg text-slate-900">{user.name}</h2>
                  <p className="text-xs text-slate-500">{user.role_name || user.role} · {user.email || user.phone || "Staff"}</p>
                </div>
              </div>
              <div className="grid sm:grid-cols-2 gap-2 text-xs text-slate-600 pt-2 border-t border-slate-100">
                <p><b>Support Alias:</b> {user.support_alias || "—"}</p>
                <p><b>Phone:</b> {user.phone || "—"}</p>
                <p><b>Status:</b> {user.active === false ? "Disabled" : "Active"}</p>
                <p><b>Permissions:</b> {(user.permissions || []).length} assigned</p>
              </div>
              <div className="flex flex-wrap gap-2 pt-2">
                <span className="inline-flex items-center gap-1 text-xs px-3 py-1 rounded-full bg-teal-50 text-teal-700 border border-teal-200">
                  <Bell size={12} /> Notifications synced
                </span>
                <span className="inline-flex items-center gap-1 text-xs px-3 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                  <MessageSquare size={12} /> Messaging active
                </span>
              </div>
            </div>
            <div className="me-dashboard">
              <TeacherOverview />
            </div>
          </main>
        )}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f4f5fb] text-slate-900">
      <header className="sticky top-0 z-40 h-14 bg-white border-b border-slate-200 px-4 flex items-center justify-between gap-3 shadow-sm">
        <div className="flex items-center gap-2.5 min-w-0">
          <img src={fileUrl("/brand/logo.png")} alt="Math Empire" className="w-8 h-8 rounded-full" />
          <span className="font-bold text-sm truncate flex items-center gap-1.5">
            <QrCode size={15} className="text-[#0f9d8a]" /> ME Admin Scanner
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={logout} className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100" title="Sign out">
            <LogOut size={16} />
          </button>
        </div>
      </header>
      <main className="p-4 max-w-5xl mx-auto">
        <AdminQRHub initialTab="scanner" />
      </main>
    </div>
  );
}
