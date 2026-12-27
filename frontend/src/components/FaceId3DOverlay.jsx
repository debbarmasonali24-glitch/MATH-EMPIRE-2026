import { CheckCircle2, ScanFace } from "lucide-react";

/**
 * iPhone-style 3D Face ID scanning overlay shown during Face Lock capture / unlock.
 */
export default function FaceId3DOverlay({ open, status = "scanning", label = "Face ID Verifying…" }) {
  if (!open) return null;
  const done = status === "success";

  return (
    <div className="fixed inset-0 z-[1200] bg-black/75 backdrop-blur-md flex flex-col items-center justify-center p-6">
      <style>{`
        @keyframes meFaceSpin { 0% { transform: rotateY(0deg) rotateX(8deg); } 100% { transform: rotateY(360deg) rotateX(8deg); } }
        @keyframes meFaceScan { 0%, 100% { top: 14%; opacity: 0.3; } 50% { top: 82%; opacity: 1; } }
        @keyframes meFacePulse { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.06); } }
      `}</style>
      <div
        className="relative w-44 h-44 rounded-[38px] border-2 flex items-center justify-center overflow-hidden shadow-2xl"
        style={{
          borderColor: done ? "#22c55e" : "#38bdf8",
          background: done
            ? "radial-gradient(circle, rgba(34,197,94,0.28), rgba(15,23,42,0.96))"
            : "radial-gradient(circle, rgba(56,189,248,0.24), rgba(15,23,42,0.96))",
          boxShadow: done ? "0 0 50px rgba(34,197,94,0.45)" : "0 0 50px rgba(56,189,248,0.4)",
          animation: "meFacePulse 2s ease-in-out infinite",
          perspective: "700px",
        }}
      >
        {!done && (
          <div
            className="absolute inset-x-3 h-1 rounded-full"
            style={{
              background: "linear-gradient(90deg, transparent, #38bdf8, #ffffff, #38bdf8, transparent)",
              boxShadow: "0 0 18px #38bdf8",
              animation: "meFaceScan 1.6s ease-in-out infinite",
            }}
          />
        )}
        <div
          style={{
            transformStyle: "preserve-3d",
            animation: done ? undefined : "meFaceSpin 4s linear infinite",
          }}
        >
          {done ? (
            <CheckCircle2 size={72} className="text-emerald-400 drop-shadow-lg" />
          ) : (
            <ScanFace size={72} className="text-sky-300 drop-shadow-lg" />
          )}
        </div>
      </div>
      <p className="mt-6 text-white font-display text-xl tracking-wide font-semibold">
        {done ? "Face Verified" : label}
      </p>
      <p className="text-xs text-slate-300 mt-1">Math Empire 3D Biometric Lock</p>
    </div>
  );
}
