import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Download, ShieldCheck, ScanFace, Trophy, Calendar, QrCode, Smartphone, ArrowLeft, CheckCircle2 } from "lucide-react";
import { api, fileUrl } from "../lib/api";
import FestivalLogo from "../components/FestivalLogo";

const DEFAULT_APK_URL =
  "https://github.com/debbarmasonali24-glitch/MATH-EMPIRE-2026/releases/latest/download/MathEmpire-Student.apk";

export default function OfficialAppPage() {
  const [cfg, setCfg] = useState(null);

  useEffect(() => {
    api.get("/app/settings").then((r) => setCfg(r.data)).catch(() => setCfg({}));
  }, []);

  const apkUrl = (cfg?.apk_url || DEFAULT_APK_URL).trim();
  const version = cfg?.version || "1.0.0";
  const fileSize = cfg?.file_size || "Android APK";
  const qrSrc = `https://api.qrserver.com/v1/create-qr-code/?size=180x180&margin=6&data=${encodeURIComponent(apkUrl)}`;

  return (
    <div className="min-h-screen bg-[#f8fafc] text-[#0f172a] py-12 px-4 sm:px-6">
      <div className="max-w-4xl mx-auto space-y-8">
        <Link to="/" className="inline-flex items-center gap-2 text-sm font-medium text-[#1e3a8a] hover:underline">
          <ArrowLeft size={16} /> Back to Math Empire
        </Link>

        {/* App Header Card */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm flex flex-wrap items-center justify-between gap-6">
          <div className="flex items-center gap-5">
            <div className="w-20 h-20 rounded-2xl bg-[#f8fafc] border border-slate-200 flex items-center justify-center p-2 shadow-inner">
              <FestivalLogo src={fileUrl("/brand/logo.png")} alt="Math Empire App" className="h-16" />
            </div>
            <div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 mb-1.5">
                <CheckCircle2 size={12} /> Official Math Empire Release
              </span>
              <h1 className="font-display text-3xl font-bold text-[#0f172a]">
                {cfg?.app_name || "Math Empire Student App"}
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                Version <b>{version}</b> · {fileSize} · Android 8.0+
              </p>
            </div>
          </div>

          <a
            href={apkUrl}
            download="MathEmpire-Student.apk"
            className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl bg-[#0f766e] hover:bg-[#0d655e] text-white font-semibold text-sm shadow-md transition-all"
            data-testid="official-apk-download-btn"
          >
            <Download size={18} /> Download &amp; Install APK
          </a>
        </div>

        {/* Highlights + QR */}
        <div className="grid md:grid-cols-[1.3fr_0.7fr] gap-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-sm">
            <h2 className="font-display text-xl font-bold text-[#0f172a]">What&apos;s Inside</h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              {cfg?.release_notes ||
                "Access your student profile, class timetable, course scorecards (1st/2nd/3rd), online exams, UPI QR fee payments with pending wallet tracking, study materials, and Face Lock directly on your Android phone."}
            </p>
            <div className="grid sm:grid-cols-2 gap-3 pt-2 text-sm text-slate-700">
              <div className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200"><ScanFace size={18} className="text-[#0f766e]" /> Face Lock Security</div>
              <div className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200"><Trophy size={18} className="text-[#b45309]" /> 1st, 2nd &amp; 3rd Scorecards</div>
              <div className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200"><Calendar size={18} className="text-[#1d4ed8]" /> Live Class Timetable</div>
              <div className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200"><ShieldCheck size={18} className="text-emerald-600" /> AI Fees &amp; UPI QR Pay</div>
            </div>
            <div className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-xl p-3.5 leading-relaxed">
              <b className="text-slate-700">Install Note:</b> Because this APK is distributed directly from Math Empire (not via Google Play), Android may ask you to allow <i>&ldquo;Install unknown apps&rdquo;</i> for your browser once. Tap <b>Settings → Allow</b> to complete installation safely.
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-6 text-center shadow-sm flex flex-col items-center justify-center">
            <img src={qrSrc} alt="Scan to download Math Empire APK" className="w-44 h-44 rounded-lg border border-slate-200 p-2 bg-white" />
            <p className="text-xs text-slate-600 mt-3 flex items-center gap-1.5 font-medium">
              <QrCode size={14} className="text-[#0f766e]" /> Scan on Android to download
            </p>
            <p className="text-[11px] text-slate-400 mt-1 flex items-center gap-1">
              <Smartphone size={12} /> Direct official GitHub Release APK
            </p>
          </div>
        </div>

        {/* Dedicated Staff APKs */}
        <div className="grid sm:grid-cols-2 gap-5">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-blue-700">Advanced Admin Only</p>
            <h3 className="font-display text-xl font-bold text-[#0f172a]">Admin QR &amp; Fingerprint Scanner APK</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Dedicated mobile scanner for Super Admin with Student/Staff QR directory, Call/WhatsApp/Message actions, Notifications, and biometric verification.
            </p>
            <a
              href="https://github.com/debbarmasonali24-glitch/MATH-EMPIRE-2026/releases/latest/download/MathEmpire-Admin-Scanner.apk"
              download="MathEmpire-Admin-Scanner.apk"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
            >
              <Download size={15} /> Download Admin Scanner APK
            </a>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-[#0f766e]">Teachers &amp; Staff</p>
            <h3 className="font-display text-xl font-bold text-[#0f172a]">Paper &amp; Notes Scanner APK</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Click photos of question papers or notes directly from your camera, select course and date/time, and publish straight to students.
            </p>
            <a
              href="https://github.com/debbarmasonali24-glitch/MATH-EMPIRE-2026/releases/latest/download/MathEmpire-Paper-Scanner.apk"
              download="MathEmpire-Paper-Scanner.apk"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0f766e] hover:bg-[#0d655e] text-white text-xs font-semibold"
            >
              <Download size={15} /> Download Paper Scanner APK
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
