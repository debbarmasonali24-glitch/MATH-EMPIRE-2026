import { useEffect, useState, useCallback } from "react";
import {
  QrCode,
  Sparkles,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Wallet,
  ScanFace,
  Save,
  Trash2,
  Search,
  CalendarHeart,
  CreditCard,
} from "lucide-react";
import { toast } from "sonner";
import { api, errMsg, fileUrl, fmtDate } from "../../lib/api";
import { PageTitle, Panel, Loading, Empty, Modal, FileInput, inp, btn, btnGhost } from "../../components/dash/ui";
import FestivalLogo, { FESTIVAL_EVENTS } from "../../components/FestivalLogo";
import CourseFeesCard from "../../components/CourseFeesCard";

const STATUS_BADGE = {
  VERIFIED: "bg-emerald-100 text-emerald-800 border-emerald-300",
  TRANSFERRED: "bg-teal-100 text-teal-800 border-teal-300",
  PENDING_WALLET: "bg-amber-100 text-amber-800 border-amber-300",
  REJECTED_ZEROED: "bg-red-100 text-red-700 border-red-300",
  FAILED: "bg-rose-100 text-rose-700 border-rose-300",
};

export default function PaymentsLedger() {
  const [tab, setTab] = useState("ledger"); // ledger | cards | settings | facelock | festival
  const [ledger, setLedger] = useState(null);
  const [statusFilter, setStatusFilter] = useState("");
  const [query, setQuery] = useState("");
  const [cardsData, setCardsData] = useState(null);
  const [cardCourseId, setCardCourseId] = useState("");
  const [cardStatusFilter, setCardStatusFilter] = useState("");
  const [cardQuery, setCardQuery] = useState("");
  const [markModal, setMarkModal] = useState(null); // { card, month }
  const [markAmt, setMarkAmt] = useState("");
  const [markUtr, setMarkUtr] = useState("");
  const [markNote, setMarkNote] = useState("");
  const [cfg, setCfg] = useState(null);
  const [courses, setCourses] = useState([]);
  const [faceData, setFaceData] = useState(null);
  const [festCfg, setFestCfg] = useState({ mode: "auto", month: 12, custom_wish: "" });
  const [busy, setBusy] = useState(false);

  const loadCards = useCallback((cid = cardCourseId) => {
    api
      .get("/payments/course-cards", { params: cid ? { course_id: cid } : {} })
      .then((r) => setCardsData(r.data))
      .catch((e) => toast.error(errMsg(e)));
  }, [cardCourseId]);

  const loadLedger = useCallback(() => {
    api
      .get("/payments/ledger", { params: { status: statusFilter, q: query } })
      .then((r) => setLedger(r.data))
      .catch((e) => toast.error(errMsg(e)));
  }, [statusFilter, query]);

  const loadAll = useCallback(() => {
    loadLedger();
    loadCards();
    api.get("/payments/settings").then((r) => setCfg({ ...r.data, course_fees: r.data?.course_fees || {} })).catch(() => {});
    api.get("/content/courses").then((r) => setCourses(r.data || [])).catch(() => {});
    api.get("/face-unlock/admin").then((r) => setFaceData(r.data)).catch(() => {});
    api.get("/festival/settings").then((r) => setFestCfg(r.data)).catch(() => {});
  }, [loadLedger, loadCards]);

  const submitMarkMonth = async (e) => {
    e.preventDefault();
    if (!markModal) return;
    setBusy(true);
    try {
      await api.post("/payments/mark-month", {
        student_user_id: markModal.card.student_user_id,
        month_label: markModal.month.month_label,
        amount: markAmt ? Number(markAmt) : undefined,
        utr: markUtr.trim(),
        note: markNote.trim(),
      });
      toast.success(`${markModal.card.student_name} — ${markModal.month.month_label} marked PAID!`);
      setMarkModal(null);
      setMarkUtr("");
      setMarkNote("");
      loadCards();
      loadLedger();
    } catch (er) {
      toast.error(errMsg(er));
    } finally {
      setBusy(false);
    }
  };

  const updateCourseFee = (courseId, field, value) => {
    setCfg((prev) => ({
      ...prev,
      course_fees: {
        ...(prev?.course_fees || {}),
        [courseId]: {
          ...((prev?.course_fees || {})[courseId] || {}),
          [field]: value === "" ? "" : Number(value),
        },
      },
    }));
  };

  useEffect(() => { loadAll(); }, [loadAll]);

  const saveSettings = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { data } = await api.put("/payments/settings", {
        ...cfg,
        admission_fee: Number(cfg.admission_fee || 0),
        monthly_fee: Number(cfg.monthly_fee || 0),
        course_fee: Number(cfg.course_fee || 0),
      });
      setCfg(data);
      toast.success("UPI QR & Fee settings saved!");
    } catch (er) {
      toast.error(errMsg(er));
    } finally {
      setBusy(false);
    }
  };

  const setEntryStatus = async (id, status) => {
    try {
      await api.put(`/payments/${id}/status`, { status });
      toast.success(`Updated to ${status.replace("_", " ")}`);
      loadLedger();
    } catch (er) {
      toast.error(errMsg(er));
    }
  };

  const deleteEntry = async (id) => {
    if (!window.confirm("Delete this ledger entry?")) return;
    try {
      await api.delete(`/payments/${id}`);
      toast.success("Entry deleted");
      loadLedger();
    } catch (er) {
      toast.error(errMsg(er));
    }
  };

  const runPendingCheck = async () => {
    setBusy(true);
    try {
      const { data } = await api.post("/payments/check-pending");
      toast.success(`Checked ${data.checked}: ${data.reminded_12h} (12h), ${data.reminded_24h} (24h), ${data.zeroed} zeroed.`);
      loadLedger();
    } catch (er) {
      toast.error(errMsg(er));
    } finally {
      setBusy(false);
    }
  };

  const toggleGlobalFace = async () => {
    try {
      const next = !faceData?.global_enabled;
      await api.put("/face-unlock/global", { enabled: next });
      toast.success(`Global Face Lock ${next ? "enabled" : "disabled"}`);
      api.get("/face-unlock/admin").then((r) => setFaceData(r.data));
    } catch (er) {
      toast.error(errMsg(er));
    }
  };

  const toggleStudentFace = async (userId, disabled) => {
    try {
      await api.put(`/face-unlock/admin/${userId}`, { disabled });
      toast.success(disabled ? "Student Face Lock disabled" : "Student Face Lock enabled");
      api.get("/face-unlock/admin").then((r) => setFaceData(r.data));
    } catch (er) {
      toast.error(errMsg(er));
    }
  };

  const resetStudentFace = async (userId) => {
    if (!window.confirm("Reset this student's Face Lock? They will need to capture their face again.")) return;
    try {
      await api.put(`/face-unlock/admin/${userId}`, { reset: true });
      toast.success("Face Lock reset");
      api.get("/face-unlock/admin").then((r) => setFaceData(r.data));
    } catch (er) {
      toast.error(errMsg(er));
    }
  };

  const saveFestival = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.put("/festival/settings", {
        mode: festCfg.mode,
        month: Number(festCfg.month || 0),
        custom_wish: festCfg.custom_wish || "",
      });
      toast.success("Festival Logo setting saved! Refresh to preview everywhere.");
    } catch (er) {
      toast.error(errMsg(er));
    } finally {
      setBusy(false);
    }
  };

  const s = ledger?.summary || {};

  return (
    <div className="space-y-6" data-testid="payments-ledger-page">
      <PageTitle
        title="Accounts AI, QR Fees & Face Control"
        sub="Manage UPI QR payments, AI UTR ledger, pending fee wallets (12h/24h auto-reminders), real Face Lock captures, and 12-month festival logos."
      />

      <div className="flex flex-wrap gap-2">
        {[
          ["ledger", "AI Accounts Ledger", Sparkles],
          ["cards", "Course Fees Cards", CreditCard],
          ["settings", "UPI QR & Fee Setup", QrCode],
          ["facelock", "Face Lock Control", ScanFace],
          ["festival", "12-Month Festival Logo", CalendarHeart],
        ].map(([k, lbl, Icon]) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={`px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-2 border ${
              tab === k ? "bg-[#0f766e] text-white border-[#0f766e]" : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
            }`}
          >
            <Icon size={14} /> {lbl}
          </button>
        ))}
      </div>

      {tab === "ledger" && (
        <div className="space-y-5">
          <div className="grid sm:grid-cols-4 gap-4">
            <Panel className="p-4 border-l-4 border-emerald-600">
              <p className="text-[11px] uppercase text-[#64748b]">Verified Revenue</p>
              <p className="font-display text-2xl font-bold text-emerald-700 mt-1">₹{Number(s.verified_total || 0).toFixed(2)}</p>
            </Panel>
            <Panel className="p-4 border-l-4 border-amber-500">
              <p className="text-[11px] uppercase text-[#64748b]">Pending Wallet ({s.count_pending || 0})</p>
              <p className="font-display text-2xl font-bold text-amber-600 mt-1">₹{Number(s.pending_wallet_total || 0).toFixed(2)}</p>
            </Panel>
            <Panel className="p-4 border-l-4 border-red-500">
              <p className="text-[11px] uppercase text-[#64748b]">Zeroed After 24h</p>
              <p className="font-display text-2xl font-bold text-red-600 mt-1">₹{Number(s.zeroed_total || 0).toFixed(2)}</p>
            </Panel>
            <Panel className="p-4 border-l-4 border-[#0f766e]">
              <p className="text-[11px] uppercase text-[#64748b]">Total Entries</p>
              <p className="font-display text-2xl font-bold mt-1">{s.count_total || 0}</p>
            </Panel>
          </div>

          <Panel className="p-4 flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                className={`${inp} pl-9`}
                placeholder="Search student, Student ID, or UTR…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <select className={`${inp} w-auto`} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="">All Status</option>
              <option value="PENDING_WALLET">Pending Wallet</option>
              <option value="VERIFIED">Verified</option>
              <option value="TRANSFERRED">Transferred</option>
              <option value="REJECTED_ZEROED">Zeroed (24h)</option>
              <option value="FAILED">Failed</option>
            </select>
            <button type="button" onClick={loadLedger} className={btnGhost}><RefreshCw size={14} /> Refresh</button>
            <button type="button" disabled={busy} onClick={runPendingCheck} className={btn}>
              <Wallet size={14} /> Run 12h/24h Check
            </button>
          </Panel>

          {!ledger ? (
            <Loading />
          ) : ledger.entries.length === 0 ? (
            <Panel className="p-6"><Empty text="No payment ledger entries yet." /></Panel>
          ) : (
            <div className="space-y-3">
              {ledger.entries.map((e) => (
                <Panel key={e.id} className="p-4 flex flex-wrap justify-between gap-4">
                  <div className="space-y-1 min-w-0 max-w-2xl">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-sm">{e.student_name} <span className="text-xs font-mono-me text-[#64748b]">({e.student_code || "—"})</span></p>
                      <span className="text-xs uppercase px-2 py-0.5 rounded bg-slate-100 border border-slate-300">{e.fee_type}</span>
                      <span className="font-mono-me text-sm font-bold text-[#0f766e]">₹{Number(e.amount).toFixed(2)}</span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${STATUS_BADGE[e.status] || "bg-slate-100"}`}>
                        {e.status.replace("_", " ")}
                      </span>
                    </div>
                    <p className="text-xs text-[#64748b] font-mono-me">UTR: {e.utr} · Reported: {e.reported_status} · {fmtDate(e.created_at)}</p>
                    <p className="text-xs text-slate-700 font-medium">
                      Paid by: <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-300 text-[11px] font-semibold">{e.payer_type || "STUDENT"}</span>{" "}
                      <span>{e.payer_name || e.student_name}</span>
                    </p>
                    {e.ai_notes && (
                      <div className="text-xs bg-slate-50 border border-slate-200 rounded-md px-3 py-2 mt-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <b>AI Verdict: {e.ai_verdict} ({e.ai_confidence}%)</b>
                          {e.ai_risk_level && (
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                              e.ai_risk_level === "LOW" ? "bg-emerald-50 text-emerald-700 border-emerald-200" :
                              e.ai_risk_level === "MEDIUM" ? "bg-amber-50 text-amber-700 border-amber-200" :
                              "bg-red-50 text-red-700 border-red-200"
                            }`}>
                              Risk: {e.ai_risk_level}
                            </span>
                          )}
                        </div>
                        <p className="text-slate-700">{e.ai_notes}</p>
                        {Array.isArray(e.ai_checks) && e.ai_checks.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-0.5">
                            {e.ai_checks.map((ck, i) => (
                              <span
                                key={i}
                                className={`text-[10px] px-2 py-0.5 rounded border ${
                                  ck.ok ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-rose-50 text-rose-700 border-rose-200"
                                }`}
                              >
                                {ck.ok ? "✓" : "⚠"} {ck.label}: {ck.detail}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                    {e.screenshot_url && (
                      <a href={fileUrl(e.screenshot_url)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-3 mt-2 p-2 rounded-lg border border-slate-200 bg-white hover:border-[#0f766e]">
                        <img src={fileUrl(e.screenshot_url)} alt="Payment screenshot" className="w-20 h-20 object-cover rounded border border-slate-200" />
                        <span className="text-xs font-semibold text-[#0f766e] hover:underline">Open Full Screenshot ↗</span>
                      </a>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button type="button" onClick={() => setEntryStatus(e.id, "VERIFIED")} className="px-2.5 py-1 rounded text-xs bg-emerald-600 text-white hover:bg-emerald-700 inline-flex items-center gap-1"><CheckCircle2 size={12} /> Verify</button>
                    <button type="button" onClick={() => setEntryStatus(e.id, "TRANSFERRED")} className="px-2.5 py-1 rounded text-xs bg-teal-600 text-white hover:bg-teal-700">Transferred</button>
                    <button type="button" onClick={() => setEntryStatus(e.id, "PENDING_WALLET")} className="px-2.5 py-1 rounded text-xs bg-amber-500 text-white hover:bg-amber-600">Wallet</button>
                    <button type="button" onClick={() => setEntryStatus(e.id, "REJECTED_ZEROED")} className="px-2.5 py-1 rounded text-xs bg-red-600 text-white hover:bg-red-700 inline-flex items-center gap-1"><XCircle size={12} /> ₹0.00</button>
                    <button type="button" onClick={() => deleteEntry(e.id)} className="p-1.5 rounded text-red-600 hover:bg-red-50" title="Delete"><Trash2 size={14} /></button>
                  </div>
                </Panel>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === "settings" && cfg && (
        <Panel className="p-6 max-w-4xl">
          <form onSubmit={saveSettings} className="space-y-5">
            <h3 className="font-display text-xl flex items-center gap-2"><QrCode size={18} className="text-[#0f766e]" /> Configure UPI QR & Course-Wise Fees</h3>
            <div className="grid sm:grid-cols-3 gap-4">
              <label className="text-xs font-medium text-[#475569]">
                UPI ID *
                <input className={`${inp} mt-1 font-mono-me`} value={cfg.upi_id || ""} onChange={(e) => setCfg({ ...cfg, upi_id: e.target.value })} placeholder="yourname@okaxis or 7630067176-2@ibl" />
              </label>
              <label className="text-xs font-medium text-[#475569]">
                UPI Mobile Number (PhonePe / GPay / Paytm)
                <input className={`${inp} mt-1 font-mono-me`} value={cfg.upi_number || ""} onChange={(e) => setCfg({ ...cfg, upi_number: e.target.value })} placeholder="e.g. 7630067176" />
              </label>
              <label className="text-xs font-medium text-[#475569]">
                Payee / Institute Name
                <input className={`${inp} mt-1`} value={cfg.payee_name || ""} onChange={(e) => setCfg({ ...cfg, payee_name: e.target.value })} />
              </label>
            </div>
            <div className="grid sm:grid-cols-3 gap-4">
              <label className="text-xs font-medium text-[#475569]">
                Default Admission Fee (₹)
                <input type="number" className={`${inp} mt-1`} value={cfg.admission_fee ?? 1500} onChange={(e) => setCfg({ ...cfg, admission_fee: e.target.value })} />
              </label>
              <label className="text-xs font-medium text-[#475569]">
                Default Monthly Fee (₹)
                <input type="number" className={`${inp} mt-1`} value={cfg.monthly_fee ?? 1200} onChange={(e) => setCfg({ ...cfg, monthly_fee: e.target.value })} />
              </label>
              <label className="text-xs font-medium text-[#475569]">
                Default Course Fee (₹)
                <input type="number" className={`${inp} mt-1`} value={cfg.course_fee ?? 12000} onChange={(e) => setCfg({ ...cfg, course_fee: e.target.value })} />
              </label>
            </div>

            {courses.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-slate-200">
                <p className="text-sm font-semibold text-[#0f172a]">Different Fees for Each Course</p>
                <p className="text-xs text-[#64748b]">Leave blank to use the default fee above. Students automatically see their enrolled course fees.</p>
                <div className="overflow-x-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-100 text-slate-600 uppercase">
                      <tr>
                        <th className="p-3">Course</th>
                        <th className="p-3">Admission Fee (₹)</th>
                        <th className="p-3">Monthly Fee (₹)</th>
                        <th className="p-3">Course Fee (₹)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 bg-white">
                      {courses.map((c) => {
                        const cf = (cfg.course_fees || {})[c.id] || {};
                        return (
                          <tr key={c.id}>
                            <td className="p-3 font-medium text-slate-900">{c.title}</td>
                            <td className="p-2">
                              <input
                                type="number"
                                className={inp}
                                placeholder={String(cfg.admission_fee ?? 1500)}
                                value={cf.admission_fee ?? ""}
                                onChange={(e) => updateCourseFee(c.id, "admission_fee", e.target.value)}
                              />
                            </td>
                            <td className="p-2">
                              <input
                                type="number"
                                className={inp}
                                placeholder={String(cfg.monthly_fee ?? 1200)}
                                value={cf.monthly_fee ?? ""}
                                onChange={(e) => updateCourseFee(c.id, "monthly_fee", e.target.value)}
                              />
                            </td>
                            <td className="p-2">
                              <input
                                type="number"
                                className={inp}
                                placeholder={String(cfg.course_fee ?? 12000)}
                                value={cf.course_fee ?? ""}
                                onChange={(e) => updateCourseFee(c.id, "course_fee", e.target.value)}
                              />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div className="rounded-xl border border-slate-200 bg-[#f8fafc] p-4 space-y-3">
              <div>
                <p className="text-xs font-bold text-slate-800">Upload PhonePe / GPay / Bank QR Screenshot (Recommended)</p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Personal UPI IDs get declined if opened via browser app-jump links (&quot;payment declined for security reasons&quot;). Uploading your real PhonePe/GPay QR photo + Mobile Number lets students scan &amp; pay without NPCI blocks.
                </p>
              </div>
              <FileInput
                value={cfg.qr_image_url || ""}
                onChange={(url) => setCfg({ ...cfg, qr_image_url: url })}
                accept="image/*"
              />
              <label className="text-xs font-medium text-[#475569] block">
                Or paste QR Image URL manually (leave blank to auto-generate standard QR)
                <input className={`${inp} mt-1`} value={cfg.qr_image_url || ""} onChange={(e) => setCfg({ ...cfg, qr_image_url: e.target.value })} placeholder="https://..." />
              </label>
              <label className="flex items-center gap-2 text-xs font-medium text-slate-700 pt-1">
                <input
                  type="checkbox"
                  checked={Boolean(cfg.is_merchant_upi)}
                  onChange={(e) => setCfg({ ...cfg, is_merchant_upi: e.target.checked })}
                />
                Verified Business / Merchant UPI ID (only check this if using PhonePe Business / GPay for Business; keep unchecked for personal @ibl/@ybl/@okaxis IDs to avoid security declines)
              </label>
            </div>
            <label className="text-xs font-medium text-[#475569] block">
              Payment Instructions
              <textarea rows={3} className={`${inp} mt-1`} value={cfg.instructions || ""} onChange={(e) => setCfg({ ...cfg, instructions: e.target.value })} />
            </label>
            <button type="submit" disabled={busy} className={btn}><Save size={15} /> {busy ? "Saving…" : "Save UPI & Course Fees"}</button>
          </form>
        </Panel>
      )}

      {tab === "facelock" && (
        <div className="space-y-4">
          <Panel className="p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="font-semibold text-base">Global Face Lock Policy</h3>
              <p className="text-xs text-[#64748b]">Teacher, Admin, Management & Advanced Admin can enable/disable or reset any student's Face Lock.</p>
            </div>
            <button
              type="button"
              onClick={toggleGlobalFace}
              className={`px-4 py-2 rounded-lg text-xs font-semibold ${
                faceData?.global_enabled ? "bg-emerald-600 text-white" : "bg-red-600 text-white"
              }`}
            >
              {faceData?.global_enabled ? "Face Lock: ENABLED" : "Face Lock: DISABLED"}
            </button>
          </Panel>

          {!faceData ? (
            <Loading />
          ) : faceData.items.length === 0 ? (
            <Panel className="p-6"><Empty text="No students have captured their face yet." /></Panel>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {faceData.items.map((item) => (
                <Panel key={item.user_id} className="p-4 space-y-3">
                  <div className="flex items-center gap-3">
                    {item.face_image ? (
                      <img src={item.face_image} alt={item.student_name} className="w-16 h-16 rounded-full object-cover border-2 border-[#0f766e]" />
                    ) : (
                      <div className="w-16 h-16 rounded-full bg-slate-200 flex items-center justify-center font-bold text-slate-600">
                        {(item.student_name || "S").slice(0, 1).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="font-semibold text-sm truncate">{item.student_name || item.student_id || "Student"}</p>
                      <p className="text-[11px] text-[#64748b] font-mono-me truncate">{item.student_id || item.user_id}</p>
                      <p className="text-[10px] text-[#64748b]">{item.method} · {item.device_label}</p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => toggleStudentFace(item.user_id, !item.disabled_by_staff)}
                      className={`flex-1 py-1.5 rounded text-xs font-semibold ${
                        item.disabled_by_staff ? "bg-emerald-600 text-white" : "bg-amber-500 text-white"
                      }`}
                    >
                      {item.disabled_by_staff ? "Re-enable" : "Disable"}
                    </button>
                    <button
                      type="button"
                      onClick={() => resetStudentFace(item.user_id)}
                      className="px-3 py-1.5 rounded text-xs bg-red-100 text-red-700 hover:bg-red-200 font-semibold"
                    >
                      Reset
                    </button>
                  </div>
                </Panel>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === "cards" && (
        <div className="space-y-5" data-testid="staff-course-fees-cards">
          <Panel className="p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-bold text-[#0f172a]">Course-Wise Digital Fees Cards</h3>
                <p className="text-xs text-slate-500">
                  Every course has its own monthly fee card showing Institute Logo, Director small photo, Student name &amp; number, and all 12 months marked. Tap any unpaid month to mark it paid.
                </p>
              </div>
              <button type="button" onClick={() => loadCards(cardCourseId)} className={btnGhost}>
                <RefreshCw size={14} /> Refresh Cards
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => { setCardCourseId(""); loadCards(""); }}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border ${
                  cardCourseId === "" ? "bg-[#0f9d8a] text-white border-[#0f9d8a]" : "bg-white text-slate-700 border-slate-300"
                }`}
              >
                All Courses
              </button>
              {(cardsData?.courses || []).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => { setCardCourseId(c.id); loadCards(c.id); }}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold border ${
                    cardCourseId === c.id ? "bg-[#0f9d8a] text-white border-[#0f9d8a]" : "bg-white text-slate-700 border-slate-300"
                  }`}
                >
                  {c.title} (₹{Number(c.fee_schedule?.monthly_fee || 0).toFixed(0)}/mo · {c.student_count})
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="relative flex-1 min-w-[220px] max-w-md">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  className={`${inp} pl-9`}
                  placeholder="Search student name, phone number, or Student ID…"
                  value={cardQuery}
                  onChange={(e) => setCardQuery(e.target.value)}
                />
              </div>
              <select
                className={`${inp} w-auto`}
                value={cardStatusFilter}
                onChange={(e) => setCardStatusFilter(e.target.value)}
              >
                <option value="">All Fee Card Statuses</option>
                <option value="PAID_COMPLETE">PAID COMPLETE (Green)</option>
                <option value="NOT_PAID">NOT PAID (Red)</option>
                <option value="FRESHER">FRESHER (Gray)</option>
              </select>
            </div>
          </Panel>

          {!cardsData ? (
            <Loading />
          ) : (() => {
            const q = cardQuery.trim().toLowerCase();
            const filteredCards = (cardsData.cards || []).filter((c) => {
              if (cardStatusFilter && (c.overall_fee_status || "") !== cardStatusFilter) return false;
              if (!q) return true;
              return [c.student_name, c.student_id, c.student_phone, c.parent_name, c.course_title]
                .filter(Boolean)
                .some((v) => String(v).toLowerCase().includes(q));
            });
            if (!filteredCards.length) {
              return <Panel className="p-6"><Empty text="No enrolled students found for this course filter." /></Panel>;
            }
            return (
              <div className="space-y-5">
                {filteredCards.map((card) => (
                  <CourseFeesCard
                    key={`${card.student_user_id}-${card.course_id}`}
                    card={card}
                    onMarkMonthPaid={(cObj, mObj) => {
                      setMarkModal({ card: cObj, month: mObj });
                      setMarkAmt(String(cObj.fee_schedule?.monthly_fee || 1200));
                      setMarkUtr("");
                      setMarkNote("");
                    }}
                  />
                ))}
              </div>
            );
          })()}
        </div>
      )}

      {tab === "festival" && (
        <Panel className="p-6 max-w-xl space-y-5">
            <div className="flex items-center gap-4 p-4 rounded-xl bg-[#0f172a] text-white">
            <FestivalLogo src={fileUrl("/brand/logo.png")} className="h-12" showWish />
          </div>
          <form onSubmit={saveFestival} className="space-y-4">
            <label className="text-xs font-medium text-[#475569] block">
              Festival Logo Mode
              <select className={`${inp} mt-1`} value={festCfg.mode} onChange={(e) => setFestCfg({ ...festCfg, mode: e.target.value })}>
                <option value="auto">Automatic (Matches Current Month)</option>
                <option value="override">Manual Override (Pick Any Month)</option>
                <option value="off">Off (Plain Logo)</option>
              </select>
            </label>
            {festCfg.mode === "override" && (
              <label className="text-xs font-medium text-[#475569] block">
                Select Month Event
                <select className={`${inp} mt-1`} value={festCfg.month || 12} onChange={(e) => setFestCfg({ ...festCfg, month: Number(e.target.value) })}>
                  {Object.entries(FESTIVAL_EVENTS).map(([m, ev]) => (
                    <option key={m} value={m}>Month {m}: {ev.badge} {ev.name} ({ev.wish})</option>
                  ))}
                </select>
              </label>
            )}
            <label className="text-xs font-medium text-[#475569] block">
              Custom Wish Text (optional)
              <input className={`${inp} mt-1`} value={festCfg.custom_wish || ""} onChange={(e) => setFestCfg({ ...festCfg, custom_wish: e.target.value })} placeholder="Merry Christmas from Math Empire!" />
            </label>
            <button type="submit" disabled={busy} className={btn}><Save size={15} /> {busy ? "Saving…" : "Save Festival Setting"}</button>
          </form>
        </Panel>
      )}

      <Modal
        open={Boolean(markModal)}
        onClose={() => setMarkModal(null)}
        title={markModal ? `Mark ${markModal.month.month_label} Paid` : "Mark Month Paid"}
      >
        {markModal && (
          <form onSubmit={submitMarkMonth} className="space-y-4">
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs space-y-1">
              <p><b>Student:</b> {markModal.card.student_name} ({markModal.card.student_id})</p>
              <p><b>Phone:</b> {markModal.card.student_phone || "—"}</p>
              <p><b>Course:</b> {markModal.card.course_title}</p>
            </div>
            <label className="block text-xs font-semibold text-slate-700">
              Amount (₹)
              <input
                type="number"
                step="0.01"
                className={`${inp} mt-1`}
                value={markAmt}
                onChange={(e) => setMarkAmt(e.target.value)}
                required
              />
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              UTR / Cash Receipt No. (optional — auto-generates Cash receipt if empty)
              <input
                className={`${inp} mt-1 font-mono-me`}
                value={markUtr}
                onChange={(e) => setMarkUtr(e.target.value)}
                placeholder="Optional UPI UTR or Receipt ID"
              />
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              Note (optional)
              <input
                className={`${inp} mt-1`}
                value={markNote}
                onChange={(e) => setMarkNote(e.target.value)}
                placeholder="Cash received at desk / Verified offline"
              />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setMarkModal(null)} className={btnGhost}>Cancel</button>
              <button type="submit" disabled={busy} className={btn}>
                <CheckCircle2 size={14} /> {busy ? "Saving…" : "Mark Month Paid"}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
