import { useEffect, useState, useMemo } from "react";
import { QrCode, Phone, MessageCircle, Fingerprint, Search, Bell, ShieldCheck, Users, X, Camera } from "lucide-react";
import { toast } from "sonner";
import { api, errMsg, waLink } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { verifyAdminBiometric } from "../../lib/biometric";
import { PageTitle, Panel, Loading, inp, btn } from "../../components/dash/ui";
import { NotificationList } from "./NotificationsPage";
import FaceId3DOverlay from "../../components/FaceId3DOverlay";
import QrCameraScanner from "../../components/QrCameraScanner";

export default function AdminQRHub({ initialTab = "directory" }) {
  const { user, refresh } = useAuth();
  const [tab, setTab] = useState(initialTab); // directory | scanner | notifications
  const [showCamera, setShowCamera] = useState(initialTab === "scanner");
  const [users, setUsers] = useState(null);
  const [filter, setFilter] = useState("all"); // all | student | staff
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(null);
  const [notes, setNotes] = useState(null);

  // Scanner state
  const [scannedId, setScannedId] = useState("");
  const [masterCode, setMasterCode] = useState("");
  const [fpOverlay, setFpOverlay] = useState(false);
  const [fpStatus, setFpStatus] = useState("scanning");
  const [fpOk, setFpOk] = useState(false);
  const [busy, setBusy] = useState(false);

  const loadNotes = () => api.get("/notifications").then((r) => setNotes(r.data)).catch(() => setNotes({ items: [] }));

  useEffect(() => {
    api.get("/users").then((r) => setUsers(r.data || [])).catch((e) => {
      toast.error(errMsg(e));
      setUsers([]);
    });
    loadNotes();
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (users || []).filter((u) => {
      if (filter === "student" && u.role !== "student") return false;
      if (filter === "staff" && u.role === "student") return false;
      if (!q) return true;
      return [u.name, u.student_id, u.email, u.phone, u.parent_phone, u.role]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [users, filter, query]);

  if (user?.role !== "super_admin") {
    return (
      <Panel className="p-8 text-center">
        <p className="font-semibold text-red-600">Restricted to Advanced Admin (Super Admin) only.</p>
      </Panel>
    );
  }

  const verifyFingerprint = async () => {
    setFpOverlay(true);
    setFpStatus("scanning");
    const res = await verifyAdminBiometric(user);
    if (res.ok) {
      setFpStatus("success");
      setFpOk(true);
      setTimeout(() => setFpOverlay(false), 750);
      toast.success("Phone fingerprint verified! Tap Verify & Enter Account.");
    } else {
      setFpOverlay(false);
      setFpOk(false);
      toast.error(res.error || "Fingerprint verification failed. Use Master Code below.");
    }
  };

  const enterAccount = async (e) => {
    e.preventDefault();
    if (!scannedId.trim()) {
      return toast.error("Select a QR code or enter Student/Staff ID.");
    }
    if (!fpOk && !masterCode.trim()) {
      return toast.error("Verify your Fingerprint OR enter your Master Code.");
    }
    setBusy(true);
    try {
      const { data } = await api.post("/admin/scanner-enter", {
        target_user_id: scannedId.trim(),
        master_code: masterCode.trim(),
        fingerprint_verified: fpOk,
      });
      localStorage.setItem("me_admin_token", localStorage.getItem("me_token") || "");
      localStorage.setItem("me_token", data.token);
      sessionStorage.setItem("me_return_to_scanner", "1");
      await refresh();
      toast.success(`Entered ${data.user.name} (${data.user.role})`);
      window.location.hash = data.user.role === "student" ? "#/student?from=scanner" : "#/admin-scanner-app";
    } catch (er) {
      toast.error(errMsg(er));
    } finally {
      setBusy(false);
    }
  };

  const qrPayload = selected ? `ME-QR:${selected.student_id || selected.id}` : "";
  const qrImg = qrPayload
    ? `https://api.qrserver.com/v1/create-qr-code/?size=200x200&margin=6&data=${encodeURIComponent(qrPayload)}`
    : "";

  return (
    <div className="space-y-6" data-testid="admin-qr-hub">
      <PageTitle
        title="Advanced Admin QR Hub & Contacts"
        sub="Click any Student or Staff name to generate their QR pass, call/WhatsApp/message them directly, or scan + verify fingerprint to enter."
      />

      <div className="flex flex-wrap gap-2">
        {[
          ["directory", "Students & Staff QR Directory", Users],
          ["scanner", "QR & Fingerprint Scanner", QrCode],
          ["notifications", "Notifications", Bell],
        ].map(([k, lbl, Icon]) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={`px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-2 border ${
              tab === k ? "bg-[#0f766e] text-white border-[#0f766e]" : "bg-white text-slate-700 border-slate-300"
            }`}
          >
            <Icon size={14} /> {lbl}
          </button>
        ))}
      </div>

      {tab === "directory" && (
        <div className="grid lg:grid-cols-[1.3fr_0.7fr] gap-6">
          <Panel className="p-5 space-y-4">
            <div className="flex flex-wrap gap-2 items-center">
              <div className="relative flex-1 min-w-[200px]">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  className={`${inp} pl-9`}
                  placeholder="Search student, parent, staff, ID, phone…"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>
              {[["all", "All"], ["student", "Students"], ["staff", "Staff"]].map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setFilter(k)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold border ${
                    filter === k ? "bg-[#0f766e] text-white border-[#0f766e]" : "bg-white text-slate-600 border-slate-300"
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>

            {users === null ? (
              <Loading />
            ) : (
              <div className="space-y-2 max-h-[60vh] overflow-y-auto pr-1">
                {filtered.map((u) => {
                  const phone = u.phone || u.parent_phone || "";
                  return (
                    <div
                      key={u.id}
                      onClick={() => { setSelected(u); setScannedId(`ME-QR:${u.student_id || u.id}`); }}
                      className={`p-3 rounded-xl border cursor-pointer flex flex-wrap items-center justify-between gap-3 transition-colors ${
                        selected?.id === u.id ? "border-[#0f766e] bg-teal-50" : "border-slate-200 bg-white hover:bg-slate-50"
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-sm text-[#0f172a]">{u.name}</p>
                        <p className="text-xs text-slate-500 font-mono-me">
                          {u.student_id || u.email} · {u.role_name || u.role}
                          {phone ? ` · ${phone}` : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                        {phone && (
                          <a href={`tel:${phone}`} className="p-2 rounded-lg bg-slate-100 hover:bg-emerald-100 text-emerald-700" title="Call">
                            <Phone size={14} />
                          </a>
                        )}
                        {phone && (
                          <a href={waLink(phone, `Hello ${u.name}, message from Math Empire.`)} target="_blank" rel="noreferrer" className="p-2 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700" title="WhatsApp">
                            <MessageCircle size={14} />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => { setSelected(u); setScannedId(`ME-QR:${u.student_id || u.id}`); setTab("scanner"); }}
                          className="p-2 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700"
                          title="Open in Scanner"
                        >
                          <QrCode size={14} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Panel>

          <Panel className="p-6 text-center space-y-4 h-fit sticky top-20">
            {selected ? (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#0f766e]">Account QR Pass</span>
                  <button type="button" onClick={() => setSelected(null)} className="text-slate-400 hover:text-slate-700"><X size={16} /></button>
                </div>
                <img src={qrImg} alt={selected.name} className="w-48 h-48 mx-auto rounded-xl border border-slate-200 p-2 bg-white shadow-sm" />
                <div>
                  <p className="font-display text-xl font-bold text-[#0f172a]">{selected.name}</p>
                  <p className="text-xs font-mono-me text-slate-500 mt-0.5">{qrPayload}</p>
                  <p className="text-xs text-slate-600 mt-1">{selected.role_name || selected.role} · {selected.phone || selected.email || "—"}</p>
                  {selected.parent_name && <p className="text-xs text-slate-500">Parent: {selected.parent_name} {selected.parent_phone ? `(${selected.parent_phone})` : ""}</p>}
                </div>
                <button
                  type="button"
                  onClick={() => { setScannedId(qrPayload); setTab("scanner"); }}
                  className={`${btn} w-full justify-center`}
                >
                  <QrCode size={15} /> Scan &amp; Verify Fingerprint
                </button>
              </>
            ) : (
              <div className="py-10 text-slate-500 text-sm space-y-2">
                <QrCode size={42} className="mx-auto text-slate-300" />
                <p>Click any Student or Staff name on the left to show their QR pass and contact details.</p>
              </div>
            )}
          </Panel>
        </div>
      )}

      {tab === "scanner" && (
        <div className="grid lg:grid-cols-2 gap-6 items-start">
          <div className="space-y-4">
            {showCamera ? (
              <QrCameraScanner
                autoStart
                onScan={(code) => {
                  setScannedId(code);
                  setShowCamera(false);
                }}
                onClose={() => setShowCamera(false)}
              />
            ) : (
              <Panel className="p-6 text-center space-y-3">
                <Camera size={36} className="mx-auto text-[#0f9d8a]" />
                <h3 className="font-display text-lg font-bold text-[#0f172a]">Camera QR Scan Tool</h3>
                <p className="text-xs text-slate-600">
                  Scan any student or staff QR pass directly with your phone/webcam camera, or upload a QR screenshot.
                </p>
                <button
                  type="button"
                  onClick={() => setShowCamera(true)}
                  className={`${btn} mx-auto`}
                  data-testid="open-qr-camera-btn"
                >
                  <Camera size={15} /> Open Live Camera QR Scanner
                </button>
              </Panel>
            )}
          </div>

          <Panel className="p-6 space-y-4">
            <h3 className="font-display text-xl font-bold flex items-center gap-2"><QrCode size={20} className="text-[#0f766e]" /> Verify QR &amp; Enter Account</h3>
            <form onSubmit={enterAccount} className="space-y-3.5">
              <label className="block text-xs font-semibold text-slate-700">
                Scanned QR Code / Student ID / Email
                <input className={`${inp} mt-1 font-mono-me`} value={scannedId} onChange={(e) => setScannedId(e.target.value)} placeholder="ME-QR:ME-STU-2026-..." required />
              </label>
              <button
                type="button"
                onClick={verifyFingerprint}
                className={`w-full py-2.5 rounded-lg border text-sm font-semibold flex items-center justify-center gap-2 ${
                  fpOk ? "bg-emerald-50 border-emerald-300 text-emerald-800" : "bg-slate-50 border-slate-300 text-slate-800 hover:bg-slate-100"
                }`}
              >
                {fpOk ? <ShieldCheck size={16} /> : <Fingerprint size={16} />}
                {fpOk ? "Fingerprint / Biometric Verified" : "Scan Phone Fingerprint"}
              </button>
              {!fpOk ? (
                <label className="block text-xs font-semibold text-slate-700">
                  Master Code (only needed if fingerprint is not verified)
                  <input type="password" className={`${inp} mt-1`} value={masterCode} onChange={(e) => setMasterCode(e.target.value)} placeholder="Enter Master Code" />
                </label>
              ) : (
                <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg p-2.5 font-medium">
                  Fingerprint verified — no Master Code required! Tap below to enter.
                </p>
              )}
              <button type="submit" disabled={busy} className={`${btn} w-full justify-center`}>
                {busy ? "Entering…" : "Verify & Enter Account"}
              </button>
            </form>
          </Panel>
        </div>
      )}

      {tab === "notifications" && (
        <Panel className="p-5">
          <NotificationList items={notes?.items ?? null} reload={loadNotes} />
        </Panel>
      )}

      <FaceId3DOverlay open={fpOverlay} status={fpStatus} label="Verifying Admin Biometric…" />
    </div>
  );
}
