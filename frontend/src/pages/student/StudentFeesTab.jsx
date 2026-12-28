import { useEffect, useState, useCallback } from "react";
import {
  QrCode,
  Wallet,
  Upload,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Sparkles,
  XCircle,
  Lock,
  GraduationCap,
  Download,
  Phone,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { api, errMsg, fileUrl, fmtDate } from "../../lib/api";
import { Panel, Loading, Empty, inp, btn, btnGhost } from "../../components/dash/ui";
import CourseFeesCard from "../../components/CourseFeesCard";

const STATUS_BADGE = {
  VERIFIED: "bg-emerald-100 text-emerald-800 border-emerald-300",
  TRANSFERRED: "bg-teal-100 text-teal-800 border-teal-300",
  PENDING_WALLET: "bg-amber-100 text-amber-800 border-amber-300",
  REJECTED_ZEROED: "bg-red-100 text-red-700 border-red-300",
  FAILED: "bg-rose-100 text-rose-700 border-rose-300",
};

const YEAR = new Date().getFullYear();
const MONTH_OPTIONS = [
  `January ${YEAR}`,
  `February ${YEAR}`,
  `March ${YEAR}`,
  `April ${YEAR}`,
  `May ${YEAR}`,
  `June ${YEAR}`,
  `July ${YEAR}`,
  `August ${YEAR}`,
  `September ${YEAR}`,
  `October ${YEAR}`,
  `November ${YEAR}`,
  `December ${YEAR}`,
];

/**
 * Extract 10-digit Indian mobile number from explicit upi_number or UPI ID prefix (e.g. 7630067176-2@ibl -> 7630067176).
 */
function inferUpiMobile(upiNumber, upiId) {
  const cleanExplicit = String(upiNumber || "").replace(/\D/g, "");
  if (cleanExplicit.length >= 10) return cleanExplicit.slice(-10);
  const m = String(upiId || "").match(/([6-9]\d{9})/);
  return m ? m[1] : "";
}

export default function StudentFeesTab() {
  const [data, setData] = useState(null);
  const [utr, setUtr] = useState("");
  const [reportedStatus, setReportedStatus] = useState("SUCCESS");
  const [payerType, setPayerType] = useState("STUDENT");
  const [payerName, setPayerName] = useState("");
  const [monthLabel, setMonthLabel] = useState(
    new Date().toLocaleString("en-IN", { month: "long", year: "numeric" })
  );
  const [remarks, setRemarks] = useState("");
  const [screenshotUrl, setScreenshotUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(() => {
    api
      .get("/my/payments")
      .then((r) => {
        setData(r.data);
        const cardMonths = r.data?.fees_card?.months || [];
        const currentLabel = new Date().toLocaleString("en-IN", { month: "long", year: "numeric" });
        const curObj = cardMonths.find((m) => m.month_label.toLowerCase() === currentLabel.toLowerCase());
        if (curObj && (curObj.status === "PAID" || curObj.before_admission)) {
          const nextDue = cardMonths.find((m) => ["NOT_PAID", "FRESHER", "DUE"].includes(m.status));
          if (nextDue) setMonthLabel(nextDue.month_label);
        }
      })
      .catch((e) => {
        toast.error(errMsg(e));
        setData({
          approval_status: "PENDING",
          qr_unlocked: false,
          wallet_pending_balance: 0,
          verified_paid_total: 0,
          zeroed_total: 0,
          settings: {},
          course_fee_schedule: {},
          entries: [],
        });
      });
  }, []);

  useEffect(() => { load(); }, [load]);

  const uploadProof = async (file, targetPid = null) => {
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const { data: up } = await api.post("/public/upload", fd);
      if (targetPid) {
        await api.post(`/payments/${targetPid}/upload-success`, { screenshot_url: up.url });
        toast.success("Success screenshot received! Transferred from Pending Wallet to Verified Ledger.");
        load();
      } else {
        setScreenshotUrl(up.url);
        toast.success("Payment screenshot uploaded!");
      }
    } catch (er) {
      toast.error(errMsg(er));
    } finally {
      setUploading(false);
    }
  };

  if (!data) return <Loading />;

  const course = data.student_course;
  const sched = data.course_fee_schedule || data.settings || {};
  const monthlyAmount = Number(sched.monthly_fee || 1200);
  const qrUnlocked = Boolean(data.qr_unlocked);
  const s = data.settings || {};
  const upiMobile = inferUpiMobile(s.upi_number, s.upi_id);
  const isMerchant = Boolean(s.is_merchant_upi);

  const submit = async (e) => {
    e.preventDefault();
    if (!qrUnlocked) {
      return toast.error("Wait for Administrator approval to unlock course fee payments.");
    }
    if (!utr.trim()) return toast.error("Please enter the UTR / Transaction Reference number.");
    if (payerType === "OTHER" && !payerName.trim()) {
      return toast.error("Please enter the payer's name when paid by someone else.");
    }
    setSubmitting(true);
    try {
      const res = await api.post("/payments/submit", {
        fee_type: "monthly",
        amount: monthlyAmount,
        utr: utr.trim(),
        reported_status: reportedStatus,
        payer_type: payerType,
        payer_name: payerType === "OTHER" ? payerName.trim() : "",
        screenshot_url: screenshotUrl,
        course_id: course?.id || "",
        course_title: course?.title || "",
        month_label: monthLabel,
        remarks,
      });
      if (res.data?.status === "PENDING_WALLET") {
        toast.info("Added to your Pending Fees Wallet. Upload success screenshot within 24 hours (12h & 24h reminders enabled).");
      } else if (res.data?.status === "TRANSFERRED") {
        toast.success("Pending payment matched & TRANSFERRED to Verified Ledger!");
      } else {
        toast.success(`Monthly payment for ${monthLabel} recorded! Marked on your Course Fees Card.`);
      }
      setUtr("");
      setScreenshotUrl("");
      setRemarks("");
      setReportedStatus("SUCCESS");
      load();
    } catch (er) {
      toast.error(errMsg(er));
    } finally {
      setSubmitting(false);
    }
  };

  // Standard P2P-safe QR URI (omits fixed amount lock unless Verified Business Merchant UPI is configured,
  // preventing PhonePe/GPay NPCI "declined for security reasons" errors on personal UPI IDs).
  const courseShort = (course?.title || "COURSE").replace(/[^A-Za-z0-9 ]/g, "").slice(0, 18);
  const upiNote = `${data.student_info?.student_id || "STU"} ${courseShort} ${monthLabel}`.trim();
  const qrPayload =
    qrUnlocked && s.upi_id
      ? isMerchant
        ? `upi://pay?pa=${encodeURIComponent(s.upi_id)}&pn=${encodeURIComponent(s.payee_name || "Math Empire")}&am=${encodeURIComponent(monthlyAmount.toFixed(2))}&tn=${encodeURIComponent(upiNote)}&cu=INR`
        : `upi://pay?pa=${encodeURIComponent(s.upi_id)}&pn=${encodeURIComponent(s.payee_name || "Math Empire")}&cu=INR`
      : "";
  const qrSrc = !qrUnlocked
    ? ""
    : s.qr_image_url
      ? fileUrl(s.qr_image_url)
      : qrPayload
        ? `https://api.qrserver.com/v1/create-qr-code/?size=260x260&margin=10&data=${encodeURIComponent(qrPayload)}`
        : "";

  const downloadQrImage = async () => {
    if (!qrSrc) return;
    try {
      const resp = await fetch(qrSrc);
      const blob = await resp.blob();
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = objUrl;
      a.download = `MathEmpire-Fee-QR-${monthLabel.replace(/\s+/g, "-")}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(objUrl);
      toast.success("QR saved! Open PhonePe / GPay → Scan any QR → Upload from Gallery.");
    } catch {
      window.open(qrSrc, "_blank", "noreferrer");
    }
  };

  return (
    <div className="space-y-6" data-testid="student-fees-tab">
      {/* Wallet Summary Cards */}
      <div className="grid sm:grid-cols-3 gap-4">
        <Panel className="p-5 border-l-4 border-emerald-600">
          <p className="text-xs uppercase tracking-wider text-slate-500 font-semibold">Verified / Transferred Paid</p>
          <p className="font-display text-3xl font-bold text-emerald-700 mt-1">₹{Number(data.verified_paid_total || 0).toFixed(2)}</p>
        </Panel>
        <Panel className="p-5 border-l-4 border-amber-500">
          <p className="text-xs uppercase tracking-wider text-slate-500 font-semibold flex items-center gap-1.5"><Wallet size={13} /> Pending Fees Wallet</p>
          <p className="font-display text-3xl font-bold text-amber-700 mt-1">₹{Number(data.wallet_pending_balance || 0).toFixed(2)}</p>
          <p className="text-[11px] text-slate-500 mt-1">Upload success screenshot within 24h (12h &amp; 24h reminders)</p>
        </Panel>
        <Panel className="p-5 border-l-4 border-red-500">
          <p className="text-xs uppercase tracking-wider text-slate-500 font-semibold">Expired / Zeroed (24h+)</p>
          <p className="font-display text-3xl font-bold text-red-600 mt-1">₹{Number(data.zeroed_total || 0).toFixed(2)}</p>
        </Panel>
      </div>

      {/* Official Course Monthly Fees Card (with Institute Logo, Director Small Photo, Student Name & Phone, 12 Months Marked) */}
      {data.fees_card && (
        <CourseFeesCard
          card={data.fees_card}
          selectedMonth={monthLabel}
          isStudentView
          onSelectMonth={qrUnlocked ? (m) => { setMonthLabel(m); toast.info(`Selected ${m} for payment below`); } : null}
        />
      )}

      {/* Before Approval Notice OR Unlocked Auto Course QR & Monthly Payment Box */}
      {!qrUnlocked ? (
        <Panel className="p-7 text-center space-y-3 border-2 border-amber-300 bg-amber-50" data-testid="fees-pending-approval-lock">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center">
            <Lock size={24} />
          </div>
          <h3 className="font-display text-2xl font-bold text-amber-950">
            Auto Course Payment QR Locked Until Approval
          </h3>
          <p className="text-sm font-medium text-amber-900 max-w-xl mx-auto leading-relaxed">
            Your application status is <b>{data.approval_status}</b>. You can review your registered course (<b>{course?.title || "Mathematics"}</b> · Monthly Fee <b>₹{monthlyAmount.toFixed(0)}</b>) and Fees Card above. Once Administrator approves your admission, the <b>Auto Monthly Payment QR</b> for your registered course unlocks automatically here.
          </p>
        </Panel>
      ) : (
        <div className="grid lg:grid-cols-[0.88fr_1.12fr] gap-6">
          <Panel className="p-6 text-center space-y-4">
            <div className="space-y-1">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#f0fdf9] border border-[#99f6e4] text-xs font-bold text-[#0f766e]">
                <GraduationCap size={13} /> {course?.title || "Registered Course"}
              </span>
              <h3 className="font-display text-2xl font-bold flex items-center justify-center gap-2 pt-1 text-[#0f172a]">
                <QrCode size={22} className="text-[#0f766e]" /> Course Payment QR &amp; UPI
              </h3>
              <p className="text-xs text-slate-600">
                Pay <b>₹{monthlyAmount.toFixed(0)}</b> for <b>{monthLabel}</b>
              </p>
            </div>

            {qrSrc ? (
              <div className="inline-block bg-white border border-slate-300 rounded-2xl p-3.5 shadow-sm space-y-2">
                <img src={qrSrc} alt="Course UPI Payment QR" className="w-52 h-52 mx-auto object-contain" />
                <div className="pt-1 border-t border-slate-100">
                  <p className="text-sm font-bold text-[#0f766e]">Pay ₹{monthlyAmount.toFixed(0)} · {monthLabel}</p>
                  <button
                    type="button"
                    onClick={downloadQrImage}
                    className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#5b47e0] hover:underline"
                  >
                    <Download size={13} /> Save QR to Scan in PhonePe / GPay Gallery
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-8 rounded-xl border border-dashed border-slate-300 text-sm text-slate-600">
                UPI ID not configured yet. Ask your Teacher / Admin to configure it in Fees AI &amp; Control.
              </div>
            )}

            {(s.upi_id || upiMobile) && (
              <div className="space-y-2.5 text-left bg-[#f8fafc] border border-slate-200 rounded-2xl p-4">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center justify-between">
                  <span>Direct UPI Pay Details</span>
                  <span className="text-[#0f766e]">{s.payee_name || "Math Empire"}</span>
                </p>

                {s.upi_id && (
                  <div className="flex items-center justify-between gap-2 bg-white border border-slate-200 rounded-xl px-3 py-2">
                    <div className="min-w-0">
                      <p className="text-[10px] uppercase text-slate-400 font-bold">UPI ID</p>
                      <p className="text-xs font-mono-me font-bold text-[#0f172a] truncate">{s.upi_id}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => { navigator.clipboard?.writeText(s.upi_id); toast.success("UPI ID copied! Open PhonePe/GPay → To UPI ID → Paste."); }}
                      className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#f5f3ff] text-[#5b47e0] text-xs font-semibold hover:bg-[#ede9fe]"
                    >
                      <Copy size={12} /> Copy UPI
                    </button>
                  </div>
                )}

                {upiMobile && (
                  <div className="flex items-center justify-between gap-2 bg-white border border-slate-200 rounded-xl px-3 py-2">
                    <div className="min-w-0">
                      <p className="text-[10px] uppercase text-slate-400 font-bold">Mobile Number (PhonePe / GPay)</p>
                      <p className="text-xs font-mono-me font-bold text-[#0f172a] flex items-center gap-1">
                        <Phone size={11} className="text-[#0f766e]" /> {upiMobile}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => { navigator.clipboard?.writeText(upiMobile); toast.success("Mobile number copied! Open PhonePe/GPay → To Mobile Number → Paste."); }}
                      className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#f0fdf9] text-[#0f766e] text-xs font-semibold hover:bg-[#ccfbf1]"
                    >
                      <Copy size={12} /> Copy No.
                    </button>
                  </div>
                )}

                <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-2.5 text-[11px] text-emerald-900 space-y-1">
                  <p className="font-bold flex items-center gap-1">
                    <ShieldCheck size={13} className="text-emerald-700" /> Avoid &quot;Payment declined for security reasons&quot;:
                  </p>
                  <p>
                    Open <b>PhonePe / GPay / Paytm directly</b> and pay using <b>Copy UPI ID</b>, <b>Copy Mobile Number</b>, or <b>Scan QR from Gallery</b> (after tapping Save QR above), then submit your 12-digit UTR &amp; screenshot on the right.
                  </p>
                </div>

                {isMerchant && qrPayload && (
                  <a href={qrPayload} className={`${btn} justify-center w-full mt-1`}>
                    <ExternalLink size={15} /> Open Verified Merchant UPI App (₹{monthlyAmount.toFixed(0)})
                  </a>
                )}
              </div>
            )}

            <p className="text-xs text-slate-500 leading-relaxed">{s.instructions}</p>
          </Panel>

          <Panel className="p-6">
            <h3 className="font-display text-2xl font-bold mb-1 flex items-center gap-2 text-[#0f172a]">
              <Sparkles size={20} className="text-[#0f766e]" /> Pay Monthly Fee ({course?.title || "My Course"})
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Locked to your registered course fee schedule (<b>₹{monthlyAmount.toFixed(0)} / month</b>). Submitting marks the month on your Fees Card above.
            </p>
            <form onSubmit={submit} className="space-y-3.5">
              <div className="rounded-xl bg-[#f0fdf9] border border-[#99f6e4] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[#0f766e]">Registered Course: {course?.title || "Mathematics"}</span>
                <span className="font-bold text-[#0f172a]">Monthly Fee: ₹{monthlyAmount.toFixed(0)}</span>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <label className="text-xs font-semibold text-slate-700">
                  Select Fee Month *
                  <select className={`${inp} mt-1`} value={monthLabel} onChange={(e) => setMonthLabel(e.target.value)}>
                    {(data.fees_card?.months?.length ? data.fees_card.months : MONTH_OPTIONS.map((m) => ({ month_label: m, status: "NOT_PAID" })))
                      .filter((m) => !m.before_admission)
                      .map((m) => (
                        <option key={m.month_label} value={m.month_label}>
                          {m.month_label} ({m.status === "PAID" ? "PAID COMPLETE" : m.status === "FRESHER" ? "FRESHER" : m.status === "PENDING" ? "WALLET" : "NOT PAID"})
                        </option>
                      ))}
                  </select>
                </label>
                <label className="text-xs font-semibold text-slate-700">
                  Monthly Amount (₹)
                  <input type="number" className={`${inp} mt-1 bg-slate-100 font-bold`} value={monthlyAmount} readOnly />
                </label>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <label className="text-xs font-semibold text-slate-700">
                  UTR / Transaction ID *
                  <input className={`${inp} mt-1 font-mono-me`} value={utr} onChange={(e) => setUtr(e.target.value)} placeholder="12-digit UPI UTR" required />
                </label>
                <label className="text-xs font-semibold text-slate-700">
                  Payment Status in Your Bank/App
                  <select className={`${inp} mt-1`} value={reportedStatus} onChange={(e) => setReportedStatus(e.target.value)}>
                    <option value="SUCCESS">Success (Paid)</option>
                    <option value="PENDING">Pending (Money Deducted → Wallet)</option>
                    <option value="FAILED">Failed (Money Deducted → Wallet)</option>
                  </select>
                </label>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <label className="text-xs font-semibold text-slate-700">
                  Who Paid? (Verified against Database)
                  <select className={`${inp} mt-1`} value={payerType} onChange={(e) => setPayerType(e.target.value)}>
                    <option value="STUDENT">Student ({data.student_info?.name || "Me"})</option>
                    <option value="PARENT">Parent ({data.student_info?.parent_name || "Guardian in DB"})</option>
                    <option value="OTHER">Other Person (Enter Name)</option>
                  </select>
                </label>
                {payerType === "OTHER" && (
                  <label className="text-xs font-semibold text-slate-700">
                    Payer / Account Holder Name *
                    <input
                      className={`${inp} mt-1`}
                      value={payerName}
                      onChange={(e) => setPayerName(e.target.value)}
                      placeholder="Enter exact name who paid"
                      required
                    />
                  </label>
                )}
              </div>

              <label className="text-xs font-semibold text-slate-700 block">
                Remarks (optional)
                <input className={`${inp} mt-1`} value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="Paid via PhonePe / GPay / Paytm" />
              </label>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <label className={`${btnGhost} cursor-pointer ${uploading ? "opacity-60 pointer-events-none" : ""}`}>
                  <Upload size={15} /> {uploading ? "Uploading…" : screenshotUrl ? "Change Screenshot" : "Upload Payment Screenshot"}
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => { uploadProof(e.target.files?.[0]); e.target.value = ""; }} />
                </label>
                {screenshotUrl && <span className="text-xs text-emerald-700 font-semibold flex items-center gap-1"><CheckCircle2 size={14} /> Attached</span>}
              </div>

              <button type="submit" disabled={submitting} className={`${btn} w-full justify-center mt-2`}>
                {submitting ? "AI Checking & Updating Fees Card…" : `Submit ${monthLabel} Payment`}
              </button>
            </form>
          </Panel>
        </div>
      )}

      {/* Ledger History */}
      <Panel className="p-5 space-y-3">
        <h3 className="font-display text-xl font-bold text-[#0f172a]">My Payment Ledger &amp; Wallet History</h3>
        {(!data.entries || data.entries.length === 0) ? (
          <Empty text="No fee payments recorded yet." />
        ) : (
          <div className="space-y-3">
            {data.entries.map((e) => (
              <div key={e.id} className="border border-slate-200 rounded-2xl p-4 flex flex-wrap justify-between gap-4 bg-white">
                <div className="space-y-1 min-w-0 max-w-xl">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-sm uppercase text-[#0f172a]">{e.fee_type} Fee</span>
                    {e.month_label && (
                      <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-violet-50 text-violet-700 border border-violet-200">
                        {e.month_label}
                      </span>
                    )}
                    <span className="font-mono-me text-sm font-bold text-[#0f766e]">₹{Number(e.amount).toFixed(2)}</span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${STATUS_BADGE[e.status] || "bg-slate-100"}`}>
                      {e.status.replace("_", " ")}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 font-mono-me">UTR: {e.utr} · {fmtDate(e.created_at)}</p>
                  {e.ai_notes && (
                    <p className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 mt-1">
                      <b>AI ({e.ai_confidence}%):</b> {e.ai_notes}
                    </p>
                  )}
                  {e.status === "REJECTED_ZEROED" && (
                    <p className="text-xs text-red-600 flex items-center gap-1"><XCircle size={13} /> Card balance reset to ₹0.00 after 24h without successful screenshot.</p>
                  )}
                </div>
                <div className="flex flex-col items-end gap-2 shrink-0">
                  {e.screenshot_url && (
                    <a href={fileUrl(e.screenshot_url)} target="_blank" rel="noreferrer" className="text-xs font-semibold text-[#0f766e] hover:underline">
                      View Screenshot
                    </a>
                  )}
                  {e.status === "PENDING_WALLET" && (
                    <label className={`${btn} !py-1.5 !px-3 text-xs cursor-pointer`}>
                      <Upload size={13} /> Upload Success Screenshot
                      <input type="file" accept="image/*" className="hidden" onChange={(ev) => { uploadProof(ev.target.files?.[0], e.id); ev.target.value = ""; }} />
                    </label>
                  )}
                  {e.status === "PENDING_WALLET" && (
                    <span className="text-[10px] font-semibold text-amber-800 flex items-center gap-1">
                      <Clock size={11} /> {e.reminded_24h ? "24h final warning sent" : e.reminded_12h ? "12h reminder sent" : "Protected in wallet (24h)"}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </Panel>
    </div>
  );
}
