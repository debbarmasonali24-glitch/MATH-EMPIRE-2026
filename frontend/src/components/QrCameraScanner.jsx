import { useEffect, useRef, useState } from "react";
import jsQR from "jsqr";
import { Camera, RefreshCw, Image as ImageIcon, X, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";

/**
 * Live Camera + Gallery Image QR Code Scanner.
 * Uses native BarcodeDetector when available and falls back to jsQR everywhere.
 */
export default function QrCameraScanner({ onScan, onClose, autoStart = true }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(null);

  const [active, setActive] = useState(false);
  const [facingMode, setFacingMode] = useState("environment");
  const [error, setError] = useState("");
  const [lastScanned, setLastScanned] = useState("");

  const stopCamera = () => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => {
        try { t.stop(); } catch {}
      });
      streamRef.current = null;
    }
    setActive(false);
  };

  const handleDecoded = (text) => {
    const val = String(text || "").trim();
    if (!val) return;
    setLastScanned(val);
    stopCamera();
    toast.success("QR Code scanned cleanly!");
    onScan?.(val);
  };

  const startCamera = async (mode = facingMode) => {
    stopCamera();
    setError("");
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("Camera API unavailable in this browser. Upload a QR screenshot instead.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: mode }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      setActive(true);
      setTimeout(async () => {
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        try { await video.play(); } catch {}

        const detector =
          typeof window !== "undefined" && "BarcodeDetector" in window
            ? new window.BarcodeDetector({ formats: ["qr_code"] })
            : null;

        let busyDetect = false;
        const tick = async () => {
          if (!streamRef.current || !videoRef.current) return;
          const v = videoRef.current;
          if (v.readyState >= 2 && v.videoWidth > 0 && !busyDetect) {
            busyDetect = true;
            try {
              if (detector) {
                const codes = await detector.detect(v);
                if (codes?.length && codes[0].rawValue) {
                  handleDecoded(codes[0].rawValue);
                  return;
                }
              }
              const canvas = canvasRef.current;
              if (canvas) {
                const w = v.videoWidth;
                const h = v.videoHeight;
                if (canvas.width !== w) canvas.width = w;
                if (canvas.height !== h) canvas.height = h;
                const ctx = canvas.getContext("2d", { willReadFrequently: true });
                ctx.drawImage(v, 0, 0, w, h);
                const imgData = ctx.getImageData(0, 0, w, h);
                const code = jsQR(imgData.data, w, h, { inversionAttempts: "dontInvert" });
                if (code?.data) {
                  handleDecoded(code.data);
                  return;
                }
              }
            } catch {
              // ignore single-frame read glitch
            } finally {
              busyDetect = false;
            }
          }
          rafRef.current = requestAnimationFrame(tick);
        };
        rafRef.current = requestAnimationFrame(tick);
      }, 60);
    } catch (e) {
      setError(
        e?.name === "NotAllowedError"
          ? "Camera permission denied. Allow Camera access in phone settings or scan from Gallery image below."
          : "Could not start camera. Allow Camera permission or use Gallery QR scan below."
      );
      setActive(false);
    }
  };

  useEffect(() => {
    if (autoStart) startCamera(facingMode);
    return () => stopCamera();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleFacing = () => {
    const next = facingMode === "environment" ? "user" : "environment";
    setFacingMode(next);
    startCamera(next);
  };

  const scanGalleryImage = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError("");
    try {
      const img = new Image();
      const objUrl = URL.createObjectURL(file);
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
        img.src = objUrl;
      });
      URL.revokeObjectURL(objUrl);

      if (typeof window !== "undefined" && "BarcodeDetector" in window) {
        try {
          const bd = new window.BarcodeDetector({ formats: ["qr_code"] });
          const res = await bd.detect(img);
          if (res?.length && res[0].rawValue) {
            handleDecoded(res[0].rawValue);
            return;
          }
        } catch {}
      }

      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth || img.width;
      canvas.height = img.naturalHeight || img.height;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0);
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const decoded = jsQR(data.data, canvas.width, canvas.height);
      if (decoded?.data) {
        handleDecoded(decoded.data);
      } else {
        toast.error("No valid QR code found inside this image.");
      }
    } catch {
      toast.error("Could not decode QR from this image.");
    }
  };

  return (
    <div className="rounded-2xl border border-[#0f9d8a]/35 bg-white p-4 shadow-md space-y-3" data-testid="qr-camera-scanner">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold uppercase tracking-wider text-[#0f9d8a] flex items-center gap-1.5">
          <Camera size={15} /> Live QR Camera Scanner
        </span>
        <div className="flex items-center gap-1.5">
          {active && (
            <button
              type="button"
              onClick={toggleFacing}
              className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold inline-flex items-center gap-1"
            >
              <RefreshCw size={12} /> Flip
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={() => { stopCamera(); onClose(); }}
              className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              aria-label="Close camera scanner"
            >
              <X size={16} />
            </button>
          )}
        </div>
      </div>

      {active ? (
        <div className="relative rounded-2xl overflow-hidden bg-slate-950 aspect-[4/3] max-h-72 w-full">
          <video ref={videoRef} playsInline muted className="w-full h-full object-cover" />
          {/* Viewfinder Frame & Laser Beam */}
          <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
            <div className="w-48 h-48 border-2 border-[#0f9d8a] rounded-2xl relative shadow-[0_0_0_9999px_rgba(15,23,42,0.45)] overflow-hidden">
              <div
                className="absolute left-0 right-0 h-0.5 bg-[#2dd4bf]"
                style={{ boxShadow: "0 0 10px #2dd4bf", animation: "meQrScan 2.2s linear infinite" }}
              />
            </div>
          </div>
          <style>{`
            @keyframes meQrScan {
              0% { top: 8%; }
              50% { top: 90%; }
              100% { top: 8%; }
            }
          `}</style>
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-[#f8fafc] p-5 text-center space-y-2">
          {lastScanned ? (
            <p className="text-xs font-semibold text-emerald-700 flex items-center justify-center gap-1.5">
              <CheckCircle2 size={15} /> Scanned: <span className="font-mono-me">{lastScanned}</span>
            </p>
          ) : (
            <p className="text-xs text-slate-500">Camera viewfinder paused</p>
          )}
          <button
            type="button"
            onClick={() => startCamera(facingMode)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0f9d8a] hover:bg-[#0d8676] text-white text-xs font-semibold"
          >
            <Camera size={14} /> {lastScanned ? "Scan Another QR" : "Start Camera Scanner"}
          </button>
        </div>
      )}

      <canvas ref={canvasRef} className="hidden" />

      {error && (
        <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl p-2.5 font-medium">
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-[#f8fafc] hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer">
          <ImageIcon size={14} className="text-[#0f9d8a]" /> Scan QR from Gallery / Screenshot
          <input type="file" accept="image/*" className="hidden" onChange={scanGalleryImage} />
        </label>
        {active && (
          <button
            type="button"
            onClick={stopCamera}
            className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700"
          >
            Stop Camera
          </button>
        )}
      </div>
    </div>
  );
}
