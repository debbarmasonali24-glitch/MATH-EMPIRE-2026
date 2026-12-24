import { useEffect, useState, useCallback, useMemo } from "react";
import { createPortal } from "react-dom";
import axios from "axios";
import {
  Eye,
  Search,
  ShieldAlert,
  ArrowLeft,
  X,
  Minimize2,
  Maximize2,
  ExternalLink,
  User,
  Trophy,
  FolderOpen,
  MessageSquare,
  CheckCircle2,
  Clock,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { api, BACKEND, errMsg, fileUrl, fmtDate } from "../../lib/api";
import { useAuth } from "../../lib/auth";

function Avatar({ photo, name, size = "w-8 h-8", ring = "border-slate-300" }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => { setFailed(false); }, [photo]);
  if (photo && !failed) {
    return (
      <img
        src={fileUrl(photo)}
        alt=""
        onError={() => setFailed(true)}
        className={`${size} rounded-full object-cover border ${ring} shrink-0`}
      />
    );
  }
  return (
    <span className={`${size} rounded-full bg-slate-200 text-slate-700 flex items-center justify-center text-xs font-bold shrink-0`}>
      {(name || "U").slice(0, 1).toUpperCase()}
    </span>
  );
}

function statusMeta(u) {
  const st = (u.approval_status || (u.active === false ? "SUSPENDED" : "APPROVED")).toUpperCase();
  if (st === "PENDING") return { label: "PENDING", cls: "bg-amber-100 text-amber-800 border-amber-300", Icon: Clock };
  if (st === "REJECTED") return { label: "REJECTED", cls: "bg-red-100 text-red-700 border-red-300", Icon: XCircle };
  if (st === "SUSPENDED" || u.active === false) return { label: "SUSPENDED", cls: "bg-slate-200 text-slate-700 border-slate-300", Icon: ShieldAlert };
  return { label: "APPROVED", cls: "bg-emerald-100 text-emerald-800 border-emerald-300", Icon: CheckCircle2 };
}

function EmbeddedAccessRoom({ session, onClose, onFullOpen }) {
  const [minimized, setMinimized] = useState(false);
  const [tab, setTab] = useState("profile");
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState(null);
  const [results, setResults] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [tests, setTests] = useState([]);
  const [messages, setMessages] = useState([]);
  const [restrictedNote, setRestrictedNote] = useState("");

  const target = session.user;
  const isStudent = target.role === "student";
  const st = statusMeta(target);

  useEffect(() => {
    let alive = true;
    const client = axios.create({
      baseURL: `${BACKEND}/api`,
      headers: { Authorization: `Bearer ${session.token}` },
    });

    async function loadRoom() {
      setLoading(true);
      setRestrictedNote("");
      try {
        if (isStudent) {
          const pRes = await client.get("/my/profile").catch(() => null);
          if (!alive) return;
          setProfile(pRes?.data || null);

          const [rRes, mRes, tRes, msgRes] = await Promise.allSettled([
            client.get("/my/results"),
            client.get("/content/materials"),
            client.get("/tests"),
            client.get("/messages"),
          ]);
          if (!alive) return;
          if (rRes.status === "fulfilled") setResults(rRes.value.data || []);
          else if (rRes.reason?.response?.status === 403) setRestrictedNote("Student is PENDING/REJECTED approval — academic resources are locked until approved.");
          if (mRes.status === "fulfilled") setMaterials(mRes.value.data || []);
          if (tRes.status === "fulfilled") setTests(tRes.value.data || []);
          if (msgRes.status === "fulfilled") setMessages(msgRes.value.data || []);
        } else {
          const meRes = await client.get("/auth/me").catch(() => null);
          if (!alive) return;
          setProfile(meRes?.data ? { user: meRes.data } : null);
        }
      } finally {
        if (alive) setLoading(false);
      }
    }

    loadRoom();
    return () => {
      alive = false;
    };
  }, [session.token, isStudent]);

  if (minimized) {
    return (
      <div
        className="fixed bottom-4 right-4 z-[990] bg-[#0f172a] text-white border border-[#D4AF37]/60 rounded-xl shadow-2xl px-4 py-2.5 flex items-center gap-3"
        data-testid="master-access-room-minimized"
      >
        <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
        <span className="text-xs font-semibold">Access Room: {target.name}</span>
        <button
          type="button"
          onClick={() => setMinimized(false)}
          className="p-1 hover:bg-white/10 rounded"
          title="Expand Access Room"
        >
          <Maximize2 size={14} />
        </button>
        <button
          type="button"
          onClick={onClose}
          className="p-1 hover:bg-red-500/30 rounded text-red-300"
          title="Close Access Room"
        >
          <X size={14} />
        </button>
      </div>
    );
  }

  return (
    <div
      className="fixed bottom-4 right-4 z-[990] w-[min(94vw,660px)] h-[min(78vh,620px)] bg-white text-[#0f172a] border-2 border-[#0f766e] rounded-2xl shadow-2xl flex flex-col overflow-hidden"
      data-testid="master-access-room"
    >
      {/* Header */}
      <div className="bg-[#0f172a] text-white px-4 py-3 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <Avatar photo={target.photo} name={target.name} size="w-9 h-9" ring="border-[#D4AF37]" />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <p className="text-sm font-semibold truncate">{target.name}</p>
              <span className={`text-[10px] px-2 py-0.5 rounded-full border font-semibold ${st.cls}`}>{st.label}</span>
            </div>
            <p className="text-[11px] text-slate-300 truncate">
              Master Access Room · {target.student_id || target.email || target.role_name || target.role} · 30 min session
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onFullOpen}
            className="text-[11px] px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 inline-flex items-center gap-1"
            title="Switch to full portal view"
          >
            <ExternalLink size={12} /> Full
          </button>
          <button
            type="button"
            onClick={() => setMinimized(true)}
            className="p-1.5 hover:bg-white/10 rounded"
            title="Minimize (keep working in Admin)"
          >
            <Minimize2 size={14} />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 hover:bg-red-500/30 rounded text-red-300"
            title="Close Access Room"
          >
            <X size={14} />
          </button>
        </div>
      </div>

      {/* Tabs */}
      {isStudent && (
        <div className="px-3 py-2 bg-slate-100 border-b border-slate-200 flex gap-1.5 overflow-x-auto shrink-0">
          {[
            ["profile", "Profile", User],
            ["results", `Results (${results.length})`, Trophy],
            ["academic", `Materials (${materials.length}) & Tests (${tests.length})`, FolderOpen],
            ["messages", `Messages (${messages.length})`, MessageSquare],
          ].map(([k, label, Icon]) => (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap inline-flex items-center gap-1.5 ${
                tab === k ? "bg-[#0f766e] text-white" : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-50"
              }`}
            >
              <Icon size={13} /> {label}
            </button>
          ))}
        </div>
      )}

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3 text-sm bg-slate-50">
        {loading ? (
          <p className="text-slate-500 text-xs">Loading account view inside Advanced Admin…</p>
        ) : (
          <>
            {restrictedNote && (
              <div className="p-3 rounded-lg border border-amber-300 bg-amber-50 text-amber-900 text-xs">
                {restrictedNote}
              </div>
            )}

            {(tab === "profile" || !isStudent) && (
              <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2">
                {[
                  ["Name", profile?.user?.name || target.name],
                  ["Role", target.role_name || target.role],
                  ["Student ID", profile?.user?.student_id || target.student_id || "—"],
                  ["Approval Status", st.label],
                  ["Email", profile?.user?.email || target.email || "—"],
                  ["Phone", profile?.user?.phone || target.phone || "—"],
                  ["Course", profile?.course?.title || "Not assigned"],
                  ["Class", profile?.user?.class_level || target.class_level || "—"],
                  ["School", profile?.user?.school || target.school || "—"],
                  ["Parent", profile?.user?.parent_name || "—"],
                ].map(([l, v]) => (
                  <div key={l} className="flex justify-between gap-3 py-1.5 border-b border-slate-100 last:border-0 text-xs">
                    <span className="text-slate-500">{l}</span>
                    <span className="font-medium text-slate-900 text-right">{v}</span>
                  </div>
                ))}
                {profile?.application && (
                  <div className="mt-3 pt-2 border-t border-slate-200 text-xs text-slate-600">
                    Application <b>{profile.application.application_id}</b> · Status: <b>{profile.application.status}</b>
                    {profile.application.remarks ? ` · Remarks: ${profile.application.remarks}` : ""}
                  </div>
                )}
              </div>
            )}

            {isStudent && tab === "results" && (
              <div className="space-y-2">
                {results.length === 0 ? (
                  <p className="text-xs text-slate-500 bg-white border border-slate-200 rounded-xl p-4">No published results yet.</p>
                ) : (
                  results.map((r) => (
                    <div key={r.id} className="bg-white border border-slate-200 rounded-xl p-3 flex justify-between items-center text-xs">
                      <div>
                        <p className="font-semibold text-slate-900">{r.test_title || "Test"}</p>
                        <p className="text-slate-500">{fmtDate(r.submitted_at)}</p>
                      </div>
                      <span className="font-mono-me font-bold text-[#0f766e]">{r.score} / {r.total}</span>
                    </div>
                  ))
                )}
              </div>
            )}

            {isStudent && tab === "academic" && (
              <div className="space-y-3">
                <div className="bg-white border border-slate-200 rounded-xl p-3">
                  <p className="text-xs font-semibold text-slate-900 mb-2">Study Materials ({materials.length})</p>
                  {materials.length === 0 ? (
                    <p className="text-xs text-slate-500">None accessible.</p>
                  ) : (
                    materials.map((m) => (
                      <p key={m.id} className="text-xs py-1 border-b border-slate-100 last:border-0">{m.title}</p>
                    ))
                  )}
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-3">
                  <p className="text-xs font-semibold text-slate-900 mb-2">Online Tests ({tests.length})</p>
                  {tests.length === 0 ? (
                    <p className="text-xs text-slate-500">None accessible.</p>
                  ) : (
                    tests.map((t) => (
                      <p key={t.id} className="text-xs py-1 border-b border-slate-100 last:border-0">{t.title}</p>
                    ))
                  )}
                </div>
              </div>
            )}

            {isStudent && tab === "messages" && (
              <div className="space-y-2">
                {messages.length === 0 ? (
                  <p className="text-xs text-slate-500 bg-white border border-slate-200 rounded-xl p-4">No messages yet.</p>
                ) : (
                  messages.slice(0, 20).map((m) => (
                    <div key={m.id} className="bg-white border border-slate-200 rounded-xl p-3 text-xs">
                      <p className="font-semibold text-slate-900">{m.sender_name || "User"} <span className="font-normal text-slate-400">· {fmtDate(m.created_at)}</span></p>
                      <p className="text-slate-700 mt-1">{m.body}</p>
                    </div>
                  ))
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* Footer */}
      <div className="px-4 py-2.5 bg-white border-t border-slate-200 flex items-center justify-between gap-2 text-[11px] text-slate-500 shrink-0">
        <span>You are still inside Advanced Admin.</span>
        <button
          type="button"
          onClick={onClose}
          className="px-3 py-1 rounded-md bg-slate-900 text-white font-medium hover:bg-slate-800"
        >
          Close Access Room
        </button>
      </div>
    </div>
  );
}

export default function MasterAccessPanel({ user }) {
  const { enterMasterAccess, exitMasterAccess } = useAuth();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all"); // all | students | pending | staff
  const [items, setItems] = useState([]);
  const [selected, setSelected] = useState(null);
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [roomSession, setRoomSession] = useState(null);

  const loadAllUsers = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/users");
      setItems((data || []).filter((u) => u.id !== user.id));
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setLoading(false);
    }
  }, [user.id]);

  useEffect(() => {
    if (open) loadAllUsers();
  }, [open, loadAllUsers]);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return items.filter((u) => {
      const st = (u.approval_status || "APPROVED").toUpperCase();
      if (filter === "students" && u.role !== "student") return false;
      if (filter === "pending" && !(u.role === "student" && st !== "APPROVED")) return false;
      if (filter === "staff" && u.role === "student") return false;
      if (!term) return true;
      return [u.name, u.student_id, u.email, u.phone, u.role_name, u.role, st]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(term));
    });
  }, [items, query, filter]);

  const pendingCount = useMemo(
    () => items.filter((u) => u.role === "student" && (u.approval_status || "APPROVED").toUpperCase() !== "APPROVED").length,
    [items]
  );

  const openRoom = async () => {
    if (!selected || !code.trim()) {
      toast.error("Select a student/account and enter the Master Pass Code.");
      return;
    }
    setBusy(true);
    try {
      const { data } = await api.post("/master-access", {
        target_user_id: selected.id,
        master_code: code.trim(),
      });
      setRoomSession({ token: data.token, user: data.user, masterCode: code.trim() });
      setOpen(false);
      setCode("");
      toast.success(`Access Room opened inside Advanced Admin for ${data.user.name}`);
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  const openFullPortal = async () => {
    if (!roomSession) return;
    try {
      await enterMasterAccess(roomSession.user.id, roomSession.masterCode);
      setRoomSession(null);
      window.location.hash = roomSession.user.role === "student" ? "#/student" : "#/dashboard";
    } catch (e) {
      toast.error(errMsg(e));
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
        onClick={() => {
          setOpen(true);
          setSelected(null);
          setCode("");
        }}
        className="text-xs px-3 py-2 rounded border border-amber-500/40 text-amber-300 hover:bg-amber-500/10 flex items-center gap-2 whitespace-nowrap"
        data-testid="master-access-open"
      >
        <Eye size={14} /> Master Access
      </button>

      {open &&
        createPortal(
          <div className="fixed inset-0 z-[1000] bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-4" onClick={() => setOpen(false)}>
            <div
              className="w-full max-w-2xl max-h-[88vh] flex flex-col bg-white text-[#0f172a] border border-slate-300 rounded-2xl p-5 space-y-4 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
              data-testid="master-access-modal"
            >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold flex items-center gap-2">
                  <Eye size={18} className="text-[#0f766e]" /> Master Access — All Students & Accounts
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Includes approved, pending / not approved students, and staff. Opens inside Advanced Admin (not full screen).
                </p>
              </div>
              <button onClick={() => setOpen(false)} className="text-slate-400 hover:text-slate-700 p-1">
                <X size={18} />
              </button>
            </div>

            {/* Search bar */}
            <div className="relative">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                className="w-full bg-slate-50 border border-slate-300 rounded-lg pl-9 pr-3 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-[#0f766e]"
                placeholder="Search any student name, Student ID, email, phone, or status…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                autoFocus
              />
            </div>

            {/* Quick filter pills */}
            <div className="flex flex-wrap gap-2">
              {[
                ["all", `All (${items.length})`],
                ["students", `Students (${items.filter((u) => u.role === "student").length})`],
                ["pending", `Not Approved (${pendingCount})`],
                ["staff", `Staff (${items.filter((u) => u.role !== "student").length})`],
              ].map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setFilter(k)}
                  className={`px-3 py-1 rounded-full text-xs font-medium border ${
                    filter === k
                      ? "bg-[#0f766e] text-white border-[#0f766e]"
                      : "bg-white text-slate-600 border-slate-300 hover:bg-slate-100"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Account list */}
            <div className="max-h-64 overflow-y-auto space-y-1.5 pr-1">
              {loading && <p className="text-xs text-slate-500 p-3">Loading all students and accounts…</p>}
              {!loading && filtered.length === 0 && (
                <p className="text-xs text-slate-500 p-3">No matching accounts found.</p>
              )}
              {!loading &&
                filtered.map((u) => {
                  const meta = statusMeta(u);
                  const isSel = selected?.id === u.id;
                  return (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => setSelected(u)}
                      className={`w-full text-left p-2.5 rounded-lg border text-sm flex items-center justify-between gap-3 transition-colors ${
                        isSel
                          ? "border-[#0f766e] bg-teal-50"
                          : "border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Avatar photo={u.photo} name={u.name} size="w-8 h-8" ring="border-slate-300" />
                        <div className="min-w-0">
                          <span className="block font-medium text-slate-900 truncate">{u.name}</span>
                          <span className="block text-[11px] text-slate-500 truncate">
                            {u.student_id || u.email || u.phone || u.id} · {u.role_name || u.role}
                          </span>
                        </div>
                      </div>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full border font-semibold shrink-0 ${meta.cls}`}>
                        {meta.label}
                      </span>
                    </button>
                  );
                })}
            </div>

            {selected && (
              <div className="space-y-2.5 border-t border-slate-200 pt-3">
                <p className="text-xs font-semibold text-[#0f766e]">
                  Selected: {selected.name} ({selected.student_id || selected.role_name || selected.role})
                </p>
                <div className="flex gap-2">
                  <input
                    type="password"
                    autoComplete="off"
                    className="flex-1 bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#0f766e]"
                    placeholder="Enter Master Pass Code"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") openRoom(); }}
                  />
                  <button
                    type="button"
                    onClick={openRoom}
                    disabled={busy || !code.trim()}
                    className="px-4 py-2 rounded-lg bg-[#0f766e] text-white text-sm font-semibold hover:bg-[#0d655e] disabled:opacity-50 whitespace-nowrap"
                  >
                    {busy ? "Opening…" : "Get Access"}
                  </button>
                </div>
              </div>
            )}
            </div>
          </div>,
          document.body
        )}

      {roomSession &&
        createPortal(
          <EmbeddedAccessRoom
            session={roomSession}
            onClose={() => setRoomSession(null)}
            onFullOpen={openFullPortal}
          />,
          document.body
        )}
    </>
  );
}
