import { useEffect, useState, useCallback } from "react";
import { QrCode, Wallet, Upload, CheckCircle2, Clock, AlertTriangle, Copy, ExternalLink, Sparkles, XCircle } from "lucide-react";
import { toast } from "sonner";
import { api, errMsg, fileUrl, fmtDate } from "../../lib/api";
import { Panel, Loading, Empty, inp, btn, btnGhost } from "../../components/dash/ui";

const STATUS_BADGE = {
  VERIFIED: "bg-emerald-100 text-emerald-800 border-emerald-300",
  TRANSFERRED: "bg-teal-100 text-teal-800 border-teal-300",
  PENDING_WALLET: "bg-amber-100 text-amber-800 border-amber-300",
  REJECTED_ZEROED: "bg-red-100 text-red-700 border-red-300",
  FAILED: "bg-rose-100 text-rose-700 border-rose-300",
};

export default function StudentFeesTab() {
  const [data, setData] = useState(null);
  const [selectedCourseId, setSelectedCourseId] = useState("");
  const [feeType, setFeeType] = useState("monthly");
  const [amount, setAmount] = useState("");
  const [utr, setUtr] = useState("");
  const [reportedStatus, setReportedStatus] = useState("SUCCESS");
  const [payerType, setPayerType] = useState("STUDENT");
  const [payerName, setPayerName] = useState("");
  const [monthLabel, setMonthLabel] = useState(new Date().toLocaleString("en-IN", { month: "long", year: "numeric" }));
  const [remarks, setRemarks] = useState("");
  const [screenshotUrl, setScreenshotUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(() => {
    api
      .get("/my/payments")
      .then((r) => {
        setData(r.data);
        const cid = r.data?.student_course?.id || r.data?.courses?.[0]?.id || "";
        setSelectedCourseId((prev) => prev || cid);
        const sched = r.data?.course_fee_schedule || r.data?.settings || {};
        setAmount((prev) => prev || String(sched.monthly_fee || 1200));
      })
      .catch((e) => {
        toast.error(errMsg(e));
        setData({ wallet_pending_balance: 0, verified_paid_total: 0, zeroed_total: 0, settings: {}, courses: [], course_schedules: {}, entries: [] });
      });
  }, []);

  useEffect(() => { load(); }, [load]);

  const getSchedule = (cid) =>
    (data?.course_schedules && cid && data.course_schedules[cid]) ||
    data?.course_fee_schedule ||
    data?.settings ||
    {};

  const onCourseChange = (cid) => {
    setSelectedCourseId(cid);
    const sched = getSchedule(cid);
    if (feeType === "admission") setAmount(String(sched.admission_fee || 1500));
    else if (feeType === "monthly") setAmount(String(sched.monthly_fee || 1200));
    else setAmount(String(sched.course_fee || 12000));
  };

  const onFeeTypeChange = (ft) => {
    setFeeType(ft);
    const sched = getSchedule(selectedCourseId);
    if (ft === "admission") setAmount(String(sched.admission_fee || 1500));
    else if (ft === "monthly") setAmount(String(sched.monthly_fee || 1200));
    else setAmount(String(sched.course_fee || 12000));
  };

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

  const submit = async (e) => {
    e.preventDefault();
    if (!utr.trim()) return toast.error("Please enter the UTR / Transaction Reference number.");
    if (!Number(amount) || Number(amount) <= 0) return toast.error("Enter a valid fee amount.");
    setSubmitting(true);
    try {
      if (payerType === "OTHER" && !payerName.trim()) {
        setSubmitting(false);
        return toast.error("Please enter the payer's name when paid by someone else.");
      }
      const courseObj = (data?.courses || []).find((c) => c.id === selectedCourseId);
      const res = await api.post("/payments/submit", {
        fee_type: feeType,
        amount: Number(amount),
        utr: utr.trim(),
        reported_status: reportedStatus,
        payer_type: payerType,
        payer_name: payerType === "OTHER" ? payerName.trim() : "",
        screenshot_url: screenshotUrl,
        course_id: selectedCourseId,
        course_title: courseObj?.title || "",
        month_label: feeType === "monthly" ? monthLabel : "",
        remarks,
      });
      if (res.data?.status === "PENDING_WALLET") {
        toast.info("Added to your Pending Fees Wallet. Upload the success screenshot within 24 hours (12h & 24h reminders enabled).");
      } else if (res.data?.status === "TRANSFERRED") {
        toast.success("Pending payment matched & TRANSFERRED to Verified Ledger!");
      } else {
        toast.success(`Payment submitted! AI Confidence: ${res.data?.ai_confidence || 0}%`);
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

  if (!data) return <Loading />;
  const s = data.settings || {};
  const upiLink = s.upi_id
    ? `upi://pay?pa=${encodeURIComponent(s.upi_id)}&pn=${encodeURIComponent(s.payee_name || "Math Empire")}&am=${encodeURIComponent(amount || "")}&tn=${encodeURIComponent(`${feeType.toUpperCase()} FEE`)}&cu=INR`
    : "";
  const qrSrc = s.qr_image_url
    ? fileUrl(s.qr_image_url)
    : upiLink
      ? `https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=6&data=${encodeURIComponent(upiLink)}`
      : "";

  return (
    <div className="space-y-6" data-testid="student-fees-tab">
      {/* Wallet summary cards */}
      <div className="grid sm:grid-cols-3 gap-4">
        <Panel className="p-5 border-l-4 border-emerald-600">
          <p className="text-xs uppercase tracking-wider text-[#64748b]">Verified / Transferred Paid</p>
          <p className="font-display text-3xl font-bold text-emerald-700 mt-1">₹{Number(data.verified_paid_total || 0).toFixed(2)}</p>
        </Panel>
        <Panel className="p-5 border-l-4 border-amber-500">
          <p className="text-xs uppercase tracking-wider text-[#64748b] flex items-center gap-1.5"><Wallet size={13} /> Pending Fees Wallet</p>
          <p className="font-display text-3xl font-bold text-amber-600 mt-1">₹{Number(data.wallet_pending_balance || 0).toFixed(2)}</p>
          <p className="text-[11px] text-[#64748b] mt-1">Upload success screenshot within 24h (12h & 24h reminders)</p>
        </Panel>
        <Panel className="p-5 border-l-4 border-red-500">
          <p className="text-xs uppercase tracking-wider text-[#64748b]">Expired / Zeroed (24h+)</p>
          <p className="font-display text-3xl font-bold text-red-600 mt-1">₹{Number(data.zeroed_total || 0).toFixed(2)}</p>
        </Panel>
      </div>

      {/* QR Code + Payment Submission */}
      <div className="grid lg:grid-cols-[0.85fr_1.15fr] gap-6">
        <Panel className="p-6 text-center space-y-4">
          <h3 className="font-display text-2xl flex items-center justify-center gap-2"><QrCode size={22} className="text-[#0f766e]" /> Scan & Pay UPI QR</h3>
          {qrSrc ? (
            <div className="inline-block bg-white border border-slate-300 rounded-xl p-3 shadow-sm">
              <img src={qrSrc} alt="UPI Payment QR" className="w-52 h-52 mx-auto object-contain" />
            </div>
          ) : (
            <div className="p-8 rounded-xl border border-dashed border-slate-300 text-sm text-[#64748b]">
              UPI ID not configured yet. Ask your Teacher / Admin to set it in Payments & AI Ledger.
            </div>
          )}
          {s.upi_id && (
            <div className="space-y-2">
              <p className="text-sm font-semibold">{s.payee_name || "Math Empire"}</p>
              <button
                type="button"
                onClick={() => { navigator.clipboard?.writeText(s.upi_id); toast.success("UPI ID copied!"); }}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-100 border border-slate-300 text-xs font-mono-me hover:bg-slate-200"
              >
                {s.upi_id} <Copy size={13} />
              </button>
              {upiLink && (
                <div>
                  <a href={upiLink} className={`${btn} justify-center w-full mt-2`}>
                    <ExternalLink size={15} /> Open UPI App to Pay ₹{amount || 0}
                  </a>
                </div>
              )}
            </div>
          )}
          <p className="text-xs text-[#64748b] leading-relaxed">{s.instructions}</p>
        </Panel>

        <Panel className="p-6">
          <h3 className="font-display text-2xl mb-4 flex items-center gap-2"><Sparkles size={20} className="text-[#0f766e]" /> Submit Payment Proof (AI Checked)</h3>
          <form onSubmit={submit} className="space-y-3">
            {(data.courses || []).length > 0 && (
              <label className="text-xs font-medium text-[#475569] block">
                Course
                <select className={`${inp} mt-1`} value={selectedCourseId} onChange={(e) => onCourseChange(e.target.value)}>
                  {data.courses.map((c) => {
                    const cs = getSchedule(c.id);
                    return (
                      <option key={c.id} value={c.id}>
                        {c.title} (Adm ₹{cs.admission_fee} · Monthly ₹{cs.monthly_fee} · Course ₹{cs.course_fee})
                      </option>
                    );
                  })}
                </select>
              </label>
            )}
            <div className="grid grid-cols-3 gap-2">
              {[
                ["admission", "Admission Fee"],
                ["monthly", "Monthly Fee"],
                ["course", "Course Fee"],
              ].map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => onFeeTypeChange(k)}
                  className={`py-2 px-2 rounded-lg text-xs font-semibold border ${
                    feeType === k ? "bg-[#0f766e] text-white border-[#0f766e]" : "bg-white text-slate-700 border-slate-300"
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <label className="text-xs font-medium text-[#475569]">
                Amount (₹)
                <input type="number" step="0.01" className={`${inp} mt-1`} value={amount} onChange={(e) => setAmount(e.target.value)} required />
              </label>
              <label className="text-xs font-medium text-[#475569]">
                UTR / Transaction ID *
                <input className={`${inp} mt-1 font-mono-me`} value={utr} onChange={(e) => setUtr(e.target.value)} placeholder="12-digit UPI UTR" required />
              </label>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <label className="text-xs font-medium text-[#475569]">
                Payment Status in Your Bank/App
                <select className={`${inp} mt-1`} value={reportedStatus} onChange={(e) => setReportedStatus(e.target.value)}>
                  <option value="SUCCESS">Success (Paid)</option>
                  <option value="PENDING">Pending (Money Deducted → Wallet)</option>
                  <option value="FAILED">Failed (Money Deducted → Wallet)</option>
                </select>
              </label>
              {feeType === "monthly" && (
                <label className="text-xs font-medium text-[#475569]">
                  Month
                  <input className={`${inp} mt-1`} value={monthLabel} onChange={(e) => setMonthLabel(e.target.value)} />
                </label>
              )}
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <label className="text-xs font-medium text-[#475569]">
                Who Paid? (Verified against Database)
                <select className={`${inp} mt-1`} value={payerType} onChange={(e) => setPayerType(e.target.value)}>
                  <option value="STUDENT">Student ({data.student_info?.name || "Me"})</option>
                  <option value="PARENT">Parent ({data.student_info?.parent_name || "Guardian in DB"})</option>
                  <option value="OTHER">Other Person (Enter Name)</option>
                </select>
              </label>
              {payerType === "OTHER" && (
                <label className="text-xs font-medium text-[#475569]">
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
            <label className="text-xs font-medium text-[#475569] block">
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
              {submitting ? "AI Checking & Recording…" : "Submit to AI Accounts Ledger"}
            </button>
          </form>
        </Panel>
      </div>

      {/* Ledger history */}
      <Panel className="p-5 space-y-3">
        <h3 className="font-display text-xl">My Payment Ledger & Wallet History</h3>
        {(!data.entries || data.entries.length === 0) ? (
          <Empty text="No fee payments recorded yet." />
        ) : (
          <div className="space-y-3">
            {data.entries.map((e) => (
              <div key={e.id} className="border border-slate-200 rounded-xl p-4 flex flex-wrap justify-between gap-4 bg-white">
                <div className="space-y-1 min-w-0 max-w-xl">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-sm uppercase">{e.fee_type} Fee</span>
                    <span className="font-mono-me text-sm font-bold text-[#0f766e]">₹{Number(e.amount).toFixed(2)}</span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${STATUS_BADGE[e.status] || "bg-slate-100"}`}>
                      {e.status.replace("_", " ")}
                    </span>
                  </div>
                  <p className="text-xs text-[#64748b] font-mono-me">UTR: {e.utr} · {fmtDate(e.created_at)}</p>
                  {e.ai_notes && (
                    <p className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1.5 mt-1">
                      <b>AI ({e.ai_confidence}%):</b> {e.ai_notes}
                    </p>
                  )}
                  {e.status === "REJECTED_ZEROED" && (
                    <p className="text-xs text-red-600 flex items-center gap-1"><XCircle size={13} /> Card balance reset to ₹0.00 after 24h without successful screenshot.</p>
                  )}
                </div>
                <div className="flex flex-col items-end gap-2 shrink-0">
                  {e.screenshot_url && (
                    <a href={fileUrl(e.screenshot_url)} target="_blank" rel="noreferrer" className="text-xs text-[#0f766e] hover:underline">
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
                    <span className="text-[10px] text-amber-700 flex items-center gap-1">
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
