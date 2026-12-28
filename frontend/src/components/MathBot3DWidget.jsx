import { useState } from "react";
import { X, Sparkles, MessageSquare } from "lucide-react";
import MathAiBot, { Robot3DAvatar } from "../pages/student/MathAiBot";

/**
 * Home page showcase section featuring the 3D AI Math Bot + Video/Photo question upload.
 */
export function HomeAiBotSection() {
  return (
    <section id="ai-math-bot" className="py-20 md:py-24 bg-[#f3efe6] border-t border-[#d8d0bf]" data-testid="home-ai-bot-section">
      <div className="max-w-[1200px] mx-auto px-6 md:px-10 grid lg:grid-cols-[0.85fr_1.15fr] gap-10 items-center">
        <div className="space-y-5">
          <div className="flex items-center gap-4">
            <Robot3DAvatar size="lg" />
            <div>
              <p className="uppercase tracking-[0.22em] text-xs font-semibold text-[#9a6e10]">24×7 AI Math Assistant</p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#0f291e] mt-1">
                3D Math AI Tutor
              </h2>
            </div>
          </div>
          <p className="text-base text-[#334155] leading-relaxed">
            Solve equations, calculus derivatives &amp; integrals, HCF/LCM, trigonometry, JEE formulas, or upload a **photo or video** of your mathematics question directly from the home page.
          </p>
          <div className="flex flex-wrap gap-2 text-xs font-semibold text-[#0f291e]">
            <span className="px-3 py-1.5 rounded-full bg-white border border-[#d8d0bf]">✓ Step-by-step Solver</span>
            <span className="px-3 py-1.5 rounded-full bg-white border border-[#d8d0bf]">✓ Photo &amp; Video Doubts</span>
            <span className="px-3 py-1.5 rounded-full bg-white border border-[#d8d0bf]">✓ Classes 8–12 &amp; JEE</span>
          </div>
        </div>

        <MathAiBot isPublic compact />
      </div>
    </section>
  );
}

/**
 * Floating bottom-left 3D Robot launcher (never overlaps bottom-right WhatsApp button).
 */
export default function MathBot3DWidget({ isPublic = true }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="fixed bottom-6 left-5 z-40 flex items-center gap-2.5 bg-white/95 backdrop-blur border border-violet-200 rounded-full pl-2 pr-4 py-1.5 shadow-xl hover:scale-105 transition-transform"
        aria-label="Open 3D AI Math Tutor"
        data-testid="floating-3d-bot-btn"
      >
        <Robot3DAvatar size="sm" />
        <span className="text-left leading-tight">
          <span className="block text-xs font-bold text-slate-900 flex items-center gap-1">
            AI Math Bot <Sparkles size={11} className="text-[#7c6dfa]" />
          </span>
          <span className="block text-[10px] text-slate-500">Ask · Photo · Video</span>
        </span>
      </button>

      {open && (
        <div
          className="fixed bottom-24 left-4 right-4 sm:right-auto sm:w-[440px] z-[950] bg-white border border-slate-200 rounded-3xl shadow-2xl p-4 space-y-3"
          data-testid="floating-3d-bot-drawer"
        >
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-bold uppercase tracking-wider text-[#7c6dfa] flex items-center gap-1.5">
              <MessageSquare size={13} /> Math Empire 3D AI Bot
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="p-1 rounded-full hover:bg-slate-100 text-slate-500"
              aria-label="Close AI Bot"
            >
              <X size={16} />
            </button>
          </div>
          <MathAiBot isPublic={isPublic} compact />
        </div>
      )}
    </>
  );
}
