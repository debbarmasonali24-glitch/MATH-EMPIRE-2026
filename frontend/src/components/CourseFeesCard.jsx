import { CheckCircle2, Clock, Printer, Phone, User, GraduationCap, ShieldCheck } from "lucide-react";
import { fileUrl } from "../lib/api";

/**
 * Official Math Empire Course Monthly Fees Card
 * Displays Institute Logo, Director small photo (Dr. Subrata Saha), Student photo/name/phone/ID,
 * registered Course Fee Schedule, and all 12 Months marked PAID / WALLET / DUE.
 */
export default function CourseFeesCard({
  card,
  selectedMonth = "",
  onSelectMonth = null,
  onMarkMonthPaid = null,
  allowPrint = true,
  compact = false,
}) {
  if (!card) return null;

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

  const feeCompleted = (card.months_paid || 0) >= 12 || stUpper === "COMPLETED";

  const printCard = () => {
    window.print();
  };

  return (
    <div
      className="bg-white rounded-[26px] border border-slate-200/90 shadow-sm overflow-hidden"
      data-testid={`course-fees-card-${card.student_id || card.student_user_id}`}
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

      {/* Student Identity & Course Bar */}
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
              {feeCompleted && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-100 text-teal-800 border border-teal-200">
                  FEE CARD COMPLETED
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 mt-1">
              <span className="font-mono-me font-semibold text-[#5b47e0]">
                ID: {card.student_id || "—"}
              </span>
              <span className="inline-flex items-center gap-1 font-medium text-slate-800">
                <Phone size={12} className="text-[#0f9d8a]" />
                {card.student_phone || "No Phone"}
              </span>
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
            {!compact && admissionFee > 0 && (
              <span className="text-slate-500 font-normal"> · Adm: ₹{admissionFee.toFixed(0)}</span>
            )}
          </p>
        </div>
      </div>

      {/* 12-Month Payment Tracking Grid */}
      <div className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Monthly Fee Record ({card.months_paid || 0} / 12 Months Paid · ₹{Number(card.verified_total || 0).toFixed(0)} Paid)
          </p>
          {allowPrint && (
            <button
              type="button"
              onClick={printCard}
              className="print:hidden inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#0f766e] px-3 py-1 rounded-xl border border-slate-200 bg-[#f8fafc]"
            >
              <Printer size={13} /> Print Fees Card
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
          {months.map((m) => {
            const isPaid = m.status === "PAID";
            const isPending = m.status === "PENDING";
            const isSelected = selectedMonth && selectedMonth.toLowerCase() === m.month_label.toLowerCase();
            const clickable = !isPaid && (Boolean(onSelectMonth) || Boolean(onMarkMonthPaid));

            const cardCls = isPaid
              ? "bg-emerald-50 border-emerald-300 text-emerald-950"
              : isPending
              ? "bg-amber-50 border-amber-300 text-amber-950"
              : isSelected
              ? "bg-[#f5f3ff] border-[#7c6dfa] ring-2 ring-[#7c6dfa]/25 text-[#0f172a]"
              : "bg-[#f8fafc] border-slate-200 text-slate-700 hover:border-[#0f9d8a]/60";

            return (
              <div
                key={m.month_label}
                onClick={() => {
                  if (isPaid) return;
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
                    <CheckCircle2 size={14} className="text-emerald-600 shrink-0" />
                  ) : isPending ? (
                    <Clock size={13} className="text-amber-700 shrink-0" />
                  ) : (
                    <span className="text-[10px] font-bold text-slate-400">DUE</span>
                  )}
                </div>

                {isPaid ? (
                  <div className="text-[10px] leading-tight space-y-0.5 pt-0.5">
                    <p className="font-bold text-emerald-800">PAID ₹{Number(m.amount || monthlyFee).toFixed(0)}</p>
                    {m.utr && <p className="font-mono-me text-emerald-700 truncate" title={m.utr}>{m.utr}</p>}
                    {m.paid_at && (
                      <p className="text-emerald-700/80">
                        {new Date(m.paid_at).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}
                      </p>
                    )}
                  </div>
                ) : isPending ? (
                  <div className="text-[10px] leading-tight pt-0.5">
                    <p className="font-bold text-amber-800">WALLET ₹{Number(m.amount || monthlyFee).toFixed(0)}</p>
                    <p className="text-amber-700">24h Pending</p>
                  </div>
                ) : (
                  <div className="text-[10px] leading-tight pt-0.5">
                    <p className="font-semibold text-slate-500">₹{monthlyFee.toFixed(0)}</p>
                    <p className="text-[10px] text-[#5b47e0] font-semibold">
                      {onMarkMonthPaid ? "+ Mark Paid" : onSelectMonth ? (isSelected ? "Selected" : "Tap to Pay") : "Unpaid"}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck size={13} className="text-[#0f9d8a]" /> Verified digital receipt card — Math Empire, Agartala
          </span>
          <span>Director: Dr. Subrata Saha</span>
        </div>
      </div>
    </div>
  );
}
