import { useState } from "react";
import { createPortal } from "react-dom";
import { QrCode, Fingerprint, X, ShieldCheck, Camera } from "lucide-react";
import { toast } from "sonner";
import { api, errMsg } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { verifyAdminBiometric } from "../../lib/biometric";
import QrCameraScanner from "../QrCameraScanner";

/**
 * Strictly Super Admin (Advanced Admin) ONLY QR Scanner + Fingerprint Verification tool.
 * Backend enforces role == "super_admin" and validates Master Code.
 */
export default function AdminScannerModal({ open, onClose }) {
  const { user, refresh } = useAuth();
  const [scannedId, setScannedId] = useState("");
  const [masterCode, setMasterCode] = useState("");
  const [fingerprintOk, setFingerprintOk] = useState(false);
  const [showCam, setShowCam] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!open || !user || user.role !== "super_admin" || user._master_access) return null;

  const verifyFingerprint = async () => {
    const res = await verifyAdminBiometric(user);
    if (res.ok) {
      setFingerprintOk(true);
      toast.success("Phone fingerprint verified! Tap Scan & Enter Account.");
    } else {
      setFingerprintOk(false);
      toast.error(res.error || "Fingerprint verification cancelled or failed.");
    }
  };

  const enterAccount = async (e) => {
    e.preventDefault();
    if (!scannedId.trim()) {
      toast.error("Scan/enter Student or Staff ID.");
      return;
    }
    if (!fingerprintOk && !masterCode.trim()) {
      toast.error("Verify your Fingerprint OR enter your Master Code.");
      return;
    }
    setBusy(true);
    try {
      const { data } = await api.post("/admin/scanner-enter", {
        target_user_id: scannedId.trim(),
        master_code: masterCode.trim(),
        fingerprint_verified: fingerprintOk,
      });
      localStorage.setItem("me_admin_token", localStorage.getItem("me_token") || "");
      localStorage.setItem("me_token", data.token);
      await refresh();
      toast.success(`Entered ${data.user.name} (${data.user.role})`);
      onClose();
      window.location.hash = data.user.role === "student" ? "#/student" : "#/dashboard";
    } catch (er) {
      toast.error(errMsg(er));
    } finally {
      setBusy(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[1050] bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4" onClick={onClose}>
      <div className="w-full max-w-md bg-white text-[#0f172a] border border-slate-200 rounded-2xl p-6 shadow-2xl space-y-4" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="font-display text-xl font-bold flex items-center gap-2 text-[#0f172a]">
              <QrCode size={20} className="text-[#0f766e]" /> Admin QR &amp; Fingerprint Scanner
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">Strictly restricted to Advanced Admin (Super Admin) only.</p>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-700"><X size={18} /></button>
        </div>

        <form onSubmit={enterAccount} className="space-y-3.5">
          {showCam && (
            <QrCameraScanner
              autoStart
              onScan={(code) => {
                setScannedId(code);
                setShowCam(false);
              }}
              onClose={() => setShowCam(false)}
            />
          )}

          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700">Scanned QR Code / Student ID / Staff Email</span>
              <button
                type="button"
                onClick={() => setShowCam((v) => !v)}
                className="text-[11px] font-semibold text-[#0f766e] hover:underline inline-flex items-center gap-1"
              >
                <Camera size={12} /> {showCam ? "Hide Camera" : "Scan with Camera"}
              </button>
            </div>
            <input
              className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2.5 text-sm text-slate-900 font-mono-me"
              placeholder="ME-QR:... or ME-STU-2026-..."
              value={scannedId}
              onChange={(e) => setScannedId(e.target.value)}
              required
              autoFocus
            />
          </div>

          <button
            type="button"
            onClick={verifyFingerprint}
            className={`w-full py-2.5 rounded-lg border text-sm font-semibold flex items-center justify-center gap-2 ${
              fingerprintOk
                ? "bg-emerald-50 border-emerald-300 text-emerald-800"
                : "bg-slate-50 border-slate-300 text-slate-800 hover:bg-slate-100"
            }`}
          >
            {fingerprintOk ? <ShieldCheck size={16} /> : <Fingerprint size={16} />}
            {fingerprintOk ? "Fingerprint / Biometric Verified" : "Verify Fingerprint / Biometric"}
          </button>

          {!fingerprintOk ? (
            <label className="block text-xs font-semibold text-slate-700">
              Admin Master Code (only needed if fingerprint is not verified)
              <input
                type="password"
                autoComplete="off"
                className="mt-1 w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2.5 text-sm text-slate-900"
                placeholder="Enter Master Code"
                value={masterCode}
                onChange={(e) => setMasterCode(e.target.value)}
              />
            </label>
          ) : (
            <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg p-2.5 font-medium">
              Fingerprint verified — no Master Code needed!
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 rounded-lg bg-[#0f766e] hover:bg-[#0d655e] text-white text-sm font-semibold disabled:opacity-60"
          >
            {busy ? "Verifying…" : "Scan & Enter Account"}
          </button>
        </form>
      </div>
    </div>,
    document.body
  );
}
