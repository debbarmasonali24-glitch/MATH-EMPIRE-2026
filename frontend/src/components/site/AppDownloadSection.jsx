import { useEffect, useState } from "react";
import { Download, PlayCircle, ShieldCheck, Smartphone, ScanFace, Trophy, QrCode, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { api, fileUrl } from "../../lib/api";

function safeUrl(value) {
  if (!value || typeof value !== "string") return "";
  const v = value.trim();
  if (v.startsWith("/api/files/")) return fileUrl(v);
  try {
    const parsed = new URL(v);
    return ["https:", "http:"].includes(parsed.protocol) ? parsed.href : "";
  } catch {
    return "";
  }
}

export default function AppDownloadSection({ settings = {}, compact = false }) {
  const [appCfg, setAppCfg] = useState(null);
  const [installPrompt, setInstallPrompt] = useState(null);

  useEffect(() => {
    api.get("/app/settings").then((r) => setAppCfg(r.data)).catch(() => setAppCfg({}));
  }, []);

  useEffect(() => {
    const onBeforeInstall = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    return () => window.removeEventListener("beforeinstallprompt", onBeforeInstall);
  }, []);

  const DEFAULT_APK_URL =
    "https://github.com/debbarmasonali24-glitch/MATH-EMPIRE-2026/releases/latest/download/MathEmpire-Student.apk";
  const legacy = settings.appDownload || {};
  const merged = {
    enabled: appCfg?.enabled !== false,
    app_name: appCfg?.app_name || "Math Empire Student App",
    version: appCfg?.version || "1.0.0",
    file_size: appCfg?.file_size || "",
    apk_url: appCfg?.apk_url || legacy.apkUrl || DEFAULT_APK_URL,
    play_store_url: appCfg?.play_store_url || legacy.playStoreUrl || "",
    release_notes:
      appCfg?.release_notes ||
      "Access your student portal, Face Unlock, 1st/2nd/3rd course scorecards, exams, and study materials directly on mobile.",
    pwa_install_enabled: appCfg?.pwa_install_enabled !== false,
    live_announcement: appCfg?.live_announcement || "",
  };

  if (appCfg && !merged.enabled) return null;

  const apkUrl = safeUrl(merged.apk_url);
  const playStoreUrl = safeUrl(merged.play_store_url);
  const qrTarget = apkUrl || (typeof window !== "undefined" ? `${window.location.origin}/#/student` : "");
  const qrSrc = qrTarget
    ? `https://api.qrserver.com/v1/create-qr-code/?size=160x160&margin=6&data=${encodeURIComponent(qrTarget)}`
    : "";

  const handleInstallPwa = async () => {
    if (installPrompt) {
      installPrompt.prompt();
      await installPrompt.userChoice.catch(() => {});
      setInstallPrompt(null);
      return;
    }
    toast.info("On mobile: open browser menu (⋮ or Share) and tap 'Add to Home Screen' / 'Install App'.");
  };

  if (compact) {
    return (
      <div className="bg-white border border-[#cbd5e1] rounded-xl p-6 space-y-5" data-testid="student-app-download">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2 max-w-xl">
            <p className="text-xs uppercase tracking-widest text-[#926606] font-semibold">
              {merged.app_name} · v{merged.version}{merged.file_size ? ` · ${merged.file_size}` : ""}
            </p>
            <h3 className="font-display text-2xl text-[#0f172a]">Download the Student App</h3>
            <p className="text-sm text-[#475569] leading-relaxed">{merged.release_notes}</p>
            {merged.live_announcement && (
              <p className="text-xs bg-blue-50 border border-blue-200 text-blue-800 rounded-md px-3 py-2">
                {merged.live_announcement}
              </p>
            )}
          </div>
          {qrSrc && (
            <div className="text-center border border-[#cbd5e1] rounded-lg p-2 bg-white">
              <img src={qrSrc} alt="Scan to get app" className="w-28 h-28 mx-auto" />
              <p className="text-[10px] text-[#475569] mt-1 flex items-center justify-center gap-1">
                <QrCode size={11} /> Scan to open
              </p>
            </div>
          )}
        </div>
        <div className="flex flex-wrap gap-3">
          {apkUrl ? (
            <a href={apkUrl} download="MathEmpire-Student.apk" className="me-btn !py-2.5 !px-5 text-sm" data-testid="student-apk-btn">
              <Download size={16} /> Download Android APK
            </a>
          ) : (
            <span className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-dashed border-[#94a3b8] text-xs text-[#475569]">
              <Download size={15} /> APK link coming soon (Admin can add in App Control)
            </span>
          )}
          {merged.pwa_install_enabled && (
            <button
              type="button"
              onClick={handleInstallPwa}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#1d4ed8] text-[#1d4ed8] text-sm font-semibold hover:bg-blue-50"
            >
              <Smartphone size={16} /> Install App on Device
            </button>
          )}
          {playStoreUrl && (
            <a href={playStoreUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#cbd5e1] text-[#0f172a] text-sm font-medium hover:bg-slate-50">
              <PlayCircle size={16} /> Google Play
            </a>
          )}
        </div>
      </div>
    );
  }

  return (
    <section id="download-app" className="relative overflow-hidden py-20 md:py-24 scroll-mt-24 border-t border-[#D4AF37]/15" data-testid="public-app-download">
      <div className="absolute inset-0 me-hero-glow pointer-events-none opacity-60" />
      <div className="relative max-w-[1200px] mx-auto px-6 md:px-10">
        {merged.live_announcement && (
          <div className="mb-8 rounded-lg border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-4 py-3 text-sm text-[#FFFFF0] flex items-center gap-2">
            <Sparkles size={16} className="text-[#D4AF37] shrink-0" />
            <span>{merged.live_announcement}</span>
          </div>
        )}
        <div className="grid lg:grid-cols-[1.2fr_0.8fr] gap-12 items-center">
          <div>
            <p className="uppercase tracking-[0.28em] text-xs mb-4 text-[#D4AF37]">
              Official Mobile App · v{merged.version}{merged.file_size ? ` · ${merged.file_size}` : ""}
            </p>
            <h2 className="font-display text-4xl sm:text-5xl leading-tight text-[#FFFFF0]">
              Math Empire in your pocket.
            </h2>
            <p className="mt-5 max-w-2xl text-base md:text-lg leading-relaxed text-[#A3ABA6]">
              {merged.release_notes}
            </p>

            <div className="mt-7 grid sm:grid-cols-2 gap-3 text-sm text-[#E6E4DA]">
              <div className="flex items-center gap-2.5"><ScanFace size={18} className="text-[#D4AF37]" /> Biometric Face Unlock</div>
              <div className="flex items-center gap-2.5"><Trophy size={18} className="text-[#D4AF37]" /> 1st, 2nd & 3rd Scorecards</div>
              <div className="flex items-center gap-2.5"><ShieldCheck size={18} className="text-[#D4AF37]" /> Proctored Online Tests</div>
              <div className="flex items-center gap-2.5"><Smartphone size={18} className="text-[#D4AF37]" /> Installable Android / PWA</div>
            </div>

            <div className="mt-8 flex flex-wrap gap-3">
              {apkUrl ? (
                <a
                  href={apkUrl}
                  download="MathEmpire-Student.apk"
                  className="me-btn"
                  data-testid="app-apk-download"
                >
                  <Download size={18} /> Download Android APK
                </a>
              ) : (
                <button
                  type="button"
                  onClick={handleInstallPwa}
                  className="me-btn"
                  data-testid="app-apk-coming-soon"
                >
                  <Download size={18} /> {installPrompt ? "Install Student App" : "Install Web App (Android / iOS)"}
                </button>
              )}
              {playStoreUrl ? (
                <a
                  href={playStoreUrl}
                  className="me-btn me-btn-ghost"
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="app-playstore-download"
                >
                  <PlayCircle size={18} /> Google Play
                </a>
              ) : merged.pwa_install_enabled && apkUrl ? (
                <button type="button" onClick={handleInstallPwa} className="me-btn me-btn-ghost">
                  <Smartphone size={18} /> Install Web App
                </button>
              ) : null}
            </div>
            <p className="mt-4 text-xs text-[#A3ABA6]">
              App links, version, Face Unlock policy, and announcements are managed directly from Advanced Admin.
            </p>
          </div>

          <div className="me-card p-7 text-center max-w-sm mx-auto w-full">
            <img src={fileUrl("/brand/logo.png")} alt="Math Empire" className="w-16 h-16 mx-auto mb-3 object-contain" />
            <p className="font-display text-2xl text-[#FFFFF0] tracking-wider">MATH EMPIRE</p>
            <p className="text-[10px] uppercase tracking-[0.28em] text-[#D4AF37] mt-1">Student Portal App</p>
            {qrSrc && (
              <div className="mt-6 bg-white rounded-xl p-3 inline-block shadow-lg">
                <img src={qrSrc} alt="Scan QR to download app" className="w-36 h-36" />
              </div>
            )}
            <p className="mt-4 text-xs text-[#A3ABA6] flex items-center justify-center gap-1.5">
              <QrCode size={14} className="text-[#D4AF37]" /> Scan with phone camera to open or download
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
