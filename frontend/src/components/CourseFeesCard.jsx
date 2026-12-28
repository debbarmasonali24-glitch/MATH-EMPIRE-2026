import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  CheckCircle2,
  Clock,
  Printer,
  Phone,
  User,
  GraduationCap,
  ShieldCheck,
  Lock,
  Calendar,
  AlertCircle,
} from "lucide-react";
import { fileUrl } from "../lib/api";

/**
 * Pure visual body of the Official Math Empire Course Fees Card.
 * Used both on-screen and inside the isolated print portal (#me-print-fees-card-root).
 */
function FeesCardContent({
  card,
  selectedMonth = "",
  onSelectMonth = null,
  onMarkMonthPaid = null,
  allowPrint = true,
  isStudentView = false,
  onTriggerPrint = null,
  isPrintClone = false,
}) {
  const months = card.months || [];
  const monthlyFee = Number(card.fee_schedule?.monthly_fee || 0);
  const admissionFee = Number(card.fee_schedule?.admission_fee || 0);
  const stUpper = (card.approval_status || "PENDING").toUpperCase();

  const statusPill =
    stUpper === "COMPLETED"
      ? "bg-blue-100 text-blue-800 border border-blue-200"
      : stUpper === "APPROVED"
      ? "bg-emerald-100 text-emerald-800 border border-emerald-200"
      : stUpper === "REJECTED"
      ? "bg-red-100 text-red-800 border border-red-200"
      : "bg-amber-100 text-amber-900 border border-amber-300";

  const overallStatus = (
    card.overall_fee_status ||
    (card.is_fresher ? "FRESHER" : (card.unpaid_months || 0) === 0 && (card.months_paid || 0) > 0 ? "PAID_COMPLETE" : "NOT_PAID")
  ).toUpperCase();

  const overallBadge =
    overallStatus === "PAID_COMPLETE"
      ? {
          cls: "bg-emerald-600 text-white border-emerald-700",
          label: "PAID COMPLETE",
        }
      : overallStatus === "FRESHER"
      ? {
          cls: "bg-slate-600 text-white border-slate-700",
          label: `FRESHER · Adm ${card.admission_date_label || ""}`.trim(),
        }
      : {
          cls: "bg-red-600 text-white border-red-700",
          label: "NOT PAID",
        };

  const canStudentPrint = Boolean(card.can_student_print ?? overallStatus === "PAID_COMPLETE");
  const canClickPrint = isStudentView ? canStudentPrint : true;

  return (
    <div
      className={`bg-white rounded-[26px] border-2 ${
        overallStatus === "PAID_COMPLETE"
          ? "border-emerald-400"
          : overallStatus === "FRESHER"
          ? "border-slate-300"
          : "border-red-300"
      } shadow-sm overflow-hidden`}
      data-testid={!isPrintClone ? `course-fees-card-${card.student_id || card.student_user_id}` : undefined}
    >
      {/* Top Official Header Band: Institute Logo + Director Small Photo */}
      <div
        className="px-5 py-4 text-white flex flex-wrap items-center justify-between gap-4"
        style={{
          background: "linear-gradient(135deg, #0f172a 0%, #1e293b 50%, #0f766e 100%)",
        }}
      >
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-white p-1 shadow-md shrink-0 flex items-center justify-center">
            <img
              src={fileUrl("/brand/logo.png")}
              alt="Math Empire Logo"
              className="w-full h-full object-contain"
            />
          </div>
          <div>
            <p className="font-display text-lg font-bold tracking-wide text-white leading-none">
              MATH EMPIRE
            </p>
            <p className="text-[11px] text-emerald-200 font-medium mt-1">
              Official Course Fees Card · Session {card.year}
            </p>
          </div>
        </div>

        {/* Director Small Photo & Title */}
        <div className="flex items-center gap-2.5 bg-white/10 backdrop-blur rounded-2xl px-3 py-1.5 border border-white/20">
          <img
            src={fileUrl("/brand/founder.jpg")}
            alt="Dr. Subrata Saha"
            className="w-10 h-10 rounded-full object-cover object-top border-2 border-[#D4AF37] shrink-0 bg-white"
          />
          <div className="text-left leading-tight">
            <p className="text-xs font-bold text-white">Dr. Subrata Saha</p>
            <p className="text-[10px] text-white/80">Founder &amp; Director</p>
          </div>
        </div>
      </div>

      {/* Student Identity, Admission Date & Course Bar */}
      <div className="px-5 py-4 bg-[#f8fafc] border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          {card.student_photo ? (
            <img
              src={fileUrl(card.student_photo)}
              alt={card.student_name}
              className="w-14 h-14 rounded-2xl object-cover border-2 border-white shadow-sm shrink-0 bg-white"
            />
          ) : (
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#ede9fe] to-[#d1fae5] text-[#5b47e0] font-display text-xl font-bold flex items-center justify-center border-2 border-white shadow-sm shrink-0">
              {(card.student_name || "S").charAt(0).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="font-display text-base sm:text-lg font-bold text-[#0f172a] truncate">
                {card.student_name || "Student"}
              </h4>
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${statusPill}`}>
                {stUpper}
              </span>
              <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${overallBadge.cls}`}>
                {overallBadge.label}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 mt-1">
              <span className="font-mono-me font-semibold text-[#5b47e0]">
                ID: {card.student_id || "—"}
              </span>
              <span className="inline-flex items-center gap-1 font-medium text-slate-800">
                <Phone size={12} className="text-[#0f9d8a]" />
                {card.student_phone || "No Phone"}
              </span>
              {card.admission_date_label && (
                <span className="inline-flex items-center gap-1 text-slate-600 font-medium">
                  <Calendar size={12} className="text-slate-500" />
                  Admitted: {card.admission_date_label}
                </span>
              )}
              {card.parent_name && (
                <span className="inline-flex items-center gap-1 text-slate-600">
                  <User size={12} /> Guardian: {card.parent_name}
                  {card.parent_phone ? ` (${card.parent_phone})` : ""}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="text-left sm:text-right shrink-0">
          <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0f766e] bg-[#f0fdf9] border border-[#99f6e4] px-3 py-1 rounded-full">
            <GraduationCap size={13} /> {card.course_title || "Registered Course"}
          </p>
          <p className="text-xs font-semibold text-slate-700 mt-1.5">
            Monthly Fee: <span className="text-[#0f172a] font-bold">₹{monthlyFee.toFixed(0)}/mo</span>
            {admissionFee > 0 && (
              <span className="text-slate-500 font-normal"> · Adm: ₹{admissionFee.toFixed(0)}</span>
            )}
          </p>
        </div>
      </div>

      {/* Color Legend + 12-Month Payment Tracking Grid */}
      <div className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Monthly Fee Record · {card.applicable_paid_months ?? card.months_paid ?? 0} / {card.applicable_months ?? 12} Applicable Months Paid · Total Paid: ₹{Number(card.verified_total || 0).toFixed(0)}
            </p>
            <div className="flex flex-wrap items-center gap-2 text-[10px] font-bold">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-300">
                <span className="w-2 h-2 rounded-full bg-emerald-600" /> PAID COMPLETE
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-100 text-red-900 border border-red-300">
                <span className="w-2 h-2 rounded-full bg-red-600" /> NOT PAID
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-200 text-slate-800 border border-slate-400">
                <span className="w-2 h-2 rounded-full bg-slate-600" /> FRESHER (No Payment Yet)
              </span>
            </div>
          </div>

          {!isPrintClone && allowPrint && (
            canClickPrint ? (
              <button
                type="button"
                onClick={onTriggerPrint}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 px-4 py-2 rounded-xl shadow-sm transition-colors"
                data-testid="print-fees-card-btn"
              >
                <Printer size={14} /> Print Fee Card Only
              </button>
            ) : (
              <span
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 bg-slate-100 border border-slate-300 px-3.5 py-2 rounded-xl"
                data-testid="print-fees-card-locked"
                title="Student can print their Fee Card after completing course monthly payments"
              >
                <Lock size={13} className="text-slate-500" /> Print Unlocks After Paid Complete
              </span>
            )
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
          {months.map((m) => {
            const st = m.status || "NOT_PAID";
            const isPaid = st === "PAID";
            const isPending = st === "PENDING";
            const isFresher = st === "FRESHER";
            const isBeforeAdm = st === "BEFORE_ADMISSION";
            const isSelected = selectedMonth && selectedMonth.toLowerCase() === m.month_label.toLowerCase();
            const clickable = !isPrintClone && !isPaid && !isBeforeAdm && (Boolean(onSelectMonth) || Boolean(onMarkMonthPaid));

            const cardCls = isPaid
              ? "bg-emerald-100 border-emerald-400 text-emerald-950"
              : isPending
              ? "bg-amber-50 border-amber-300 text-amber-950"
              : isBeforeAdm
              ? "bg-slate-50 border-dashed border-slate-200 text-slate-400"
              : isFresher
              ? `bg-slate-200 border-slate-400 text-slate-800 ${isSelected ? "ring-2 ring-[#7c6dfa]" : ""}`
              : isSelected
              ? "bg-red-100 border-[#7c6dfa] ring-2 ring-[#7c6dfa]/35 text-red-950"
              : "bg-red-50 border-red-300 text-red-900 hover:border-red-400";

            return (
              <div
                key={m.month_label}
                onClick={() => {
                  if (!clickable) return;
                  if (onSelectMonth) onSelectMonth(m.month_label);
                  else if (onMarkMonthPaid) onMarkMonthPaid(card, m);
                }}
                className={`rounded-2xl border p-2.5 transition-all flex flex-col justify-between gap-1 ${cardCls} ${
                  clickable ? "cursor-pointer" : ""
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-bold">{m.short_name} {card.year}</span>
                  {isPaid ? (
                    <CheckCircle2 size={14} className="text-emerald-700 shrink-0" />
                  ) : isPending ? (
                    <Clock size={13} className="text-amber-700 shrink-0" />
                  ) : isBeforeAdm ? (
                    <span className="text-[9px] font-semibold uppercase text-slate-400">—</span>
                  ) : isFresher ? (
                    <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-slate-600 text-white">FRESHER</span>
                  ) : (
                    <AlertCircle size={13} className="text-red-600 shrink-0" />
                  )}
                </div>

                {isPaid ? (
                  <div className="text-[10px] leading-tight space-y-0.5 pt-0.5">
                    <p className="font-extrabold text-emerald-900">PAID COMPLETE</p>
                    <p className="font-bold text-emerald-800">₹{Number(m.amount || monthlyFee).toFixed(0)}</p>
                    {m.utr && <p className="font-mono-me text-emerald-800 truncate" title={m.utr}>{m.utr}</p>}
                    {m.paid_at && (
                      <p className="text-emerald-800/85">
                        {new Date(m.paid_at).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}
                      </p>
                    )}
                  </div>
                ) : isPending ? (
                  <div className="text-[10px] leading-tight pt-0.5">
                    <p className="font-bold text-amber-900">WALLET ₹{Number(m.amount || monthlyFee).toFixed(0)}</p>
                    <p className="text-amber-800">24h Pending</p>
                  </div>
                ) : isBeforeAdm ? (
                  <div className="text-[10px] leading-tight pt-0.5">
                    <p className="font-medium text-slate-400">Before Adm.</p>
                  </div>
                ) : isFresher ? (
                  <div className="text-[10px] leading-tight space-y-0.5 pt-0.5">
                    <p className="font-bold text-slate-700">FRESHER (Gray)</p>
                    <p className="font-semibold text-slate-600">₹{monthlyFee.toFixed(0)}</p>
                    {!isPrintClone && (
                      <p className="text-[#5b47e0] font-semibold">
                        {onMarkMonthPaid ? "+ Mark Paid" : onSelectMonth ? (isSelected ? "Selected" : "Tap to Pay") : ""}
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="text-[10px] leading-tight space-y-0.5 pt-0.5">
                    <p className="font-extrabold text-red-800">NOT PAID</p>
                    <p className="font-semibold text-red-700">₹{monthlyFee.toFixed(0)}</p>
                    {!isPrintClone && (
                      <p className="text-red-900 font-semibold underline">
                        {onMarkMonthPaid ? "+ Mark Paid" : onSelectMonth ? (isSelected ? "Selected" : "Tap to Pay") : ""}
                      </p>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <ShieldCheck size={13} className="text-[#0f9d8a]" /> Verified Official Course Fees Card — Math Empire, Agartala
          </span>
          <span className="font-semibold text-slate-700">
            Director: Dr. Subrata Saha · Printed Card ID: {card.student_id || "—"}
          </span>
        </div>
      </div>
    </div>
  );
}

/**
 * Official Math Empire Course Monthly Fees Card with isolated card-only print portal.
 */
export default function CourseFeesCard({
  card,
  selectedMonth = "",
  onSelectMonth = null,
  onMarkMonthPaid = null,
  allowPrint = true,
  isStudentView = false,
}) {
  const [printing, setPrinting] = useState(false);

  useEffect(() => {
    if (!printing) return undefined;
    document.body.classList.add("me-printing-fees-card");

    const cleanup = () => {
      document.body.classList.remove("me-printing-fees-card");
      setPrinting(false);
    };
    window.addEventListener("afterprint", cleanup, { once: true });

    const printTimer = setTimeout(() => {
      try {
        window.print();
      } catch {
        cleanup();
      }
    }, 120);

    const safetyTimer = setTimeout(cleanup, 6000);
    return () => {
      clearTimeout(printTimer);
      clearTimeout(safetyTimer);
      window.removeEventListener("afterprint", cleanup);
      document.body.classList.remove("me-printing-fees-card");
    };
  }, [printing]);

  if (!card) return null;

  return (
    <>
      <style>{`
        @media print {
          body.me-printing-fees-card > *:not(#me-print-fees-card-root) {
            display: none !important;
          }
          body.me-printing-fees-card {
            background: #ffffff !important;
            margin: 0 !important;
            padding: 0 !important;
          }
          body.me-printing-fees-card #me-print-fees-card-root {
            display: block !important;
            width: 100% !important;
            max-width: 900px !important;
            margin: 0 auto !important;
            padding: 16px !important;
            background: #ffffff !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          body.me-printing-fees-card #me-print-fees-card-root * {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
        }
      `}</style>

      <FeesCardContent
        card={card}
        selectedMonth={selectedMonth}
        onSelectMonth={onSelectMonth}
        onMarkMonthPaid={onMarkMonthPaid}
        allowPrint={allowPrint}
        isStudentView={isStudentView}
        onTriggerPrint={() => setPrinting(true)}
      />

      {printing &&
        createPortal(
          <div id="me-print-fees-card-root">
            <FeesCardContent card={card} allowPrint={false} isPrintClone />
          </div>,
          document.body
        )}
    </>
  );
}
