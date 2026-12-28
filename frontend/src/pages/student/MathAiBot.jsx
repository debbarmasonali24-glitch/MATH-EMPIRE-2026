import { useState, useRef, useEffect } from "react";
import { Link } from "react-router-dom";
import { Sparkles, Send, Bot, User, Image as ImageIcon, Video, X, Loader2, ArrowRight } from "lucide-react";
import { toast } from "sonner";
import { api, errMsg, fileUrl, uploadFile } from "../../lib/api";

/**
 * Formats bold **text** and inline `code` cleanly without displaying raw ** symbols.
 */
function RichBotMessage({ text }) {
  const lines = String(text || "").split("\n");
  const parseInline = (line) => {
    const tokens = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
    return tokens.map((tok, idx) => {
      if (tok.startsWith("**") && tok.endsWith("**") && tok.length > 4) {
        return (
          <strong key={idx} className="font-bold text-slate-900">
            {tok.slice(2, -2)}
          </strong>
        );
      }
      if (tok.startsWith("`") && tok.endsWith("`") && tok.length > 2) {
        return (
          <code
            key={idx}
            className="mx-0.5 px-1.5 py-0.5 rounded-md bg-violet-100/90 text-[#5b21b6] font-mono-me text-[12.5px] font-semibold"
          >
            {tok.slice(1, -1)}
          </code>
        );
      }
      // Clean any stray unpaired **
      return <span key={idx}>{tok.replace(/\*\*/g, "")}</span>;
    });
  };

  return (
    <div className="space-y-1">
      {lines.map((line, i) => (
        <p key={i} className={line.trim() === "" ? "h-1.5" : "leading-relaxed"}>
          {parseInline(line)}
        </p>
      ))}
    </div>
  );
}

/**
 * Animated CSS-3D Futuristic Math Bot Mascot
 */
export function Robot3DAvatar({ size = "md", thinking = false }) {
  const dim = size === "lg" ? "w-20 h-20" : size === "sm" ? "w-10 h-10" : "w-14 h-14";
  const eyeW = size === "lg" ? "w-3.5 h-3.5" : size === "sm" ? "w-1.5 h-1.5" : "w-2.5 h-2.5";

  return (
    <div className="relative inline-flex items-center justify-center select-none" style={{ perspective: "520px" }}>
      <style>{`
        @keyframes meBotFloat3D {
          0%, 100% { transform: translateY(0px) rotateY(-8deg) rotateX(4deg); }
          50% { transform: translateY(-5px) rotateY(8deg) rotateX(-4deg); }
        }
        @keyframes meBotBlink {
          0%, 92%, 100% { transform: scaleY(1); }
          96% { transform: scaleY(0.15); }
        }
      `}</style>
      <div
        className={`${dim} relative rounded-[26%] flex flex-col items-center justify-center border border-white/70`}
        style={{
          transformStyle: "preserve-3d",
          animation: "meBotFloat3D 4s ease-in-out infinite",
          background: "linear-gradient(145deg, #ffffff 0%, #e0e7ff 52%, #c7d2fe 100%)",
          boxShadow: thinking
            ? "0 14px 28px -8px rgba(124, 109, 250, 0.65), inset 0 2px 6px rgba(255,255,255,0.9)"
            : "0 12px 24px -8px rgba(79, 70, 229, 0.42), inset 0 2px 6px rgba(255,255,255,0.9)",
        }}
      >
        <span
          className="absolute -top-2.5 w-2.5 h-2.5 rounded-full border border-white"
          style={{
            background: thinking ? "#22c55e" : "#7c6dfa",
            boxShadow: thinking ? "0 0 10px #22c55e" : "0 0 10px #7c6dfa",
          }}
        />
        <span className="absolute -left-1.5 w-1.5 h-5 rounded-full bg-[#7c6dfa]" />
        <span className="absolute -right-1.5 w-1.5 h-5 rounded-full bg-[#7c6dfa]" />

        <div
          className="w-[78%] h-[54%] rounded-2xl flex items-center justify-center gap-2.5 px-1.5"
          style={{
            background: "linear-gradient(180deg, #0f172a 0%, #1e1b4b 100%)",
            boxShadow: "inset 0 2px 6px rgba(0,0,0,0.75)",
          }}
        >
          <span
            className={`${eyeW} rounded-full bg-cyan-300`}
            style={{ boxShadow: "0 0 10px #22d3ee", animation: "meBotBlink 3.6s infinite" }}
          />
          <span
            className={`${eyeW} rounded-full bg-cyan-300`}
            style={{ boxShadow: "0 0 10px #22d3ee", animation: "meBotBlink 3.6s infinite" }}
          />
        </div>
      </div>
    </div>
  );
}

const STUDENT_PROMPTS = [
  "differentiate 3x^3 - 5x^2 + 7x",
  "integrate 6x^2 + 4x - 3",
  "2x^2 - 5x + 2 = 0",
  "3x + 7 = 22",
  "lcm of 12, 18, 24",
  "25% of 480",
];

const PUBLIC_PROMPTS = [
  "How to take admission in Math Empire?",
  "What courses are offered (Classes 8–12 & JEE)?",
  "Tell me about Dr. Subrata Saha & toppers",
  "How do fees & QR wallet work?",
  "How to access the Free AI Math Bot?",
  "Download Math Empire Student App",
];

const MATH_SYMBOLS = [
  ["+", "+"],
  ["−", "-"],
  ["×", "*"],
  ["÷", "/"],
  ["=", "="],
  ["x²", "^2"],
  ["^", "^"],
  ["√()", "sqrt()"],
  ["π", "pi"],
  ["θ", "θ"],
  ["∫", "integrate "],
  ["d/dx", "differentiate "],
  ["(", "("],
  [")", ")"],
];

export default function MathAiBot({ isPublic = false, compact = false }) {
  const [messages, setMessages] = useState(() => [
    {
      role: "bot",
      text: isPublic
        ? "Hello! I am the **Math Empire 3D Admissions & Institute Assistant**. Ask me about **courses** (Classes 8–12, JEE Main/Advanced, WBJEE, BITSAT, Olympiad), **fees**, or **how to take admission step-by-step**. Note: **Free 24×7 AI Math Problem Solving** with photo & video doubts unlocks inside the **Student Portal**!"
        : "Hello! I am your **Free 24×7 Math Empire 3D AI Solver**. Type or tap **math symbols** below to solve equations, calculus, trigonometry, HCF/LCM, percentages, JEE formulas, or **attach a Question Photo or Video**!",
    },
  ]);
  const [input, setInput] = useState("");
  const [attachment, setAttachment] = useState(null); // { url, type, name }
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef(null);
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const insertSymbol = (token) => {
    const el = inputRef.current;
    if (!el) {
      setInput((prev) => prev + token);
      return;
    }
    const start = el.selectionStart ?? input.length;
    const end = el.selectionEnd ?? input.length;
    const next = input.slice(0, start) + token + input.slice(end);
    setInput(next);
    requestAnimationFrame(() => {
      el.focus();
      const pos = token === "sqrt()" ? start + 5 : start + token.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const handleUploadFromInput = async (e, mediaType) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploading(true);
    try {
      const uploaded = await uploadFile(file, { publicApplicant: false });
      setAttachment({ url: uploaded.url, type: mediaType, name: file.name });
      toast.success(`${mediaType === "video" ? "Video" : "Photo"} attached to question!`);
    } catch (er) {
      toast.error(errMsg(er));
    } finally {
      setUploading(false);
    }
  };

  const ask = async (textOverride) => {
    const q = (textOverride ?? input).trim();
    if ((!q && !attachment) || busy) return;
    const userMsg = {
      role: "user",
      text: q || (attachment?.type === "video" ? "Attached math video question" : "Attached math photo question"),
      attachment,
    };
    setMessages((prev) => [...prev, userMsg]);
    if (!textOverride) setInput("");
    const sentAttachment = attachment;
    setAttachment(null);
    setBusy(true);
    try {
      const endpoint = isPublic ? "/ai/math-tutor-public" : "/ai/math-tutor";
      const { data } = await api.post(endpoint, {
        question: q,
        attachment_url: isPublic ? "" : sentAttachment?.url || "",
        attachment_type: isPublic ? "" : sentAttachment?.type || "",
        attachment_name: isPublic ? "" : sentAttachment?.name || "",
      });
      setMessages((prev) => [...prev, { role: "bot", text: data.reply || "Try asking another question!" }]);
    } catch (e) {
      toast.error(errMsg(e));
      setMessages((prev) => [...prev, { role: "bot", text: "Could not reach the AI Assistant right now. Please try again." }]);
    } finally {
      setBusy(false);
    }
  };

  const prompts = isPublic ? PUBLIC_PROMPTS : STUDENT_PROMPTS;

  return (
    <div className="space-y-4 w-full" data-testid="student-math-ai-bot">
      <div className="flex flex-wrap gap-1.5">
        {prompts.map((qp) => (
          <button
            key={qp}
            type="button"
            onClick={() => ask(qp)}
            className="px-3 py-1 rounded-full text-[11px] font-semibold bg-violet-50 text-[#5b21b6] border border-violet-200 hover:bg-violet-100 transition-colors"
          >
            {qp}
          </button>
        ))}
      </div>

      <div className={`bg-white border border-slate-200 rounded-3xl shadow-sm p-4 flex flex-col ${compact ? "h-[430px]" : "h-[560px]"}`}>
        <div className="flex items-center justify-between gap-3 pb-3 mb-3 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <Robot3DAvatar size="sm" thinking={busy} />
            <div>
              <p className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                {isPublic ? "Math Empire 3D Assistant" : "Free 24×7 AI Math Solver"}{" "}
                <Sparkles size={13} className="text-[#7c6dfa]" />
              </p>
              <p className="text-[11px] text-slate-500">
                {isPublic
                  ? "Ask about Math Empire courses, fees & admission steps"
                  : "Tap Math Symbols or attach Question Photo / Video"}
              </p>
            </div>
          </div>
          <span className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
            {isPublic ? "Admissions Guide" : "Free for Students"}
          </span>
        </div>

        <div className="flex-1 overflow-y-auto space-y-3 pr-1">
          {messages.map((m, i) => (
            <div key={i} className={`flex gap-2.5 ${m.role === "user" ? "justify-end" : "justify-start"}`}>
              {m.role === "bot" && (
                <span className="w-7 h-7 rounded-full bg-violet-50 text-[#7c6dfa] border border-violet-200 flex items-center justify-center shrink-0">
                  <Bot size={14} />
                </span>
              )}
              <div
                className={`max-w-[84%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                  m.role === "user"
                    ? "bg-[#7c6dfa] text-white rounded-br-sm"
                    : "bg-[#f8fafc] text-slate-800 border border-slate-200 rounded-bl-sm"
                }`}
              >
                {m.attachment && (
                  <div className="mb-2 rounded-xl overflow-hidden border border-white/30 bg-black/10">
                    {m.attachment.type === "video" ? (
                      <video src={fileUrl(m.attachment.url)} controls className="max-h-40 w-full rounded-lg" />
                    ) : (
                      <img src={fileUrl(m.attachment.url)} alt="Attached math problem" className="max-h-40 w-auto rounded-lg object-contain" />
                    )}
                  </div>
                )}
                {m.role === "bot" ? <RichBotMessage text={m.text} /> : <span>{m.text}</span>}
              </div>
              {m.role === "user" && (
                <span className="w-7 h-7 rounded-full bg-violet-100 text-[#6d28d9] flex items-center justify-center shrink-0">
                  <User size={14} />
                </span>
              )}
            </div>
          ))}
          {busy && <p className="text-xs text-slate-500 pl-9">{isPublic ? "3D Assistant replying…" : "3D AI Bot solving step by step…"}</p>}
          <div ref={endRef} />
        </div>

        {/* Clickable Math Symbols Bar inside Student Portal */}
        {!isPublic && (
          <div className="mt-2 pt-2 border-t border-slate-100 flex flex-wrap gap-1">
            {MATH_SYMBOLS.map(([label, token]) => (
              <button
                key={label}
                type="button"
                onClick={() => insertSymbol(token)}
                className="px-2 py-1 rounded-lg bg-[#f5f3ff] hover:bg-[#ede9fe] border border-violet-200 text-xs font-bold text-[#5b21b6] transition-colors"
                title={`Insert ${label}`}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        {/* Quick Admissions & Student Portal CTAs on Public Home Website */}
        {isPublic && (
          <div className="mt-2 pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
            <Link
              to="/admission"
              className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 text-xs font-semibold"
            >
              Take Online Admission <ArrowRight size={13} />
            </Link>
            <Link
              to="/login"
              className="inline-flex items-center gap-1 rounded-xl bg-[#f5f3ff] hover:bg-[#ede9fe] border border-violet-200 text-[#5b21b6] px-3 py-1.5 text-xs font-semibold"
            >
              Open Student Portal (Free Math AI) <ArrowRight size={13} />
            </Link>
          </div>
        )}

        {attachment && !isPublic && (
          <div className="mt-2 px-3 py-1.5 rounded-xl bg-violet-50 border border-violet-200 flex items-center justify-between gap-2 text-xs text-violet-900">
            <span className="truncate font-medium">
              {attachment.type === "video" ? "Video attached:" : "Photo attached:"} {attachment.name}
            </span>
            <button type="button" onClick={() => setAttachment(null)} className="text-violet-600 hover:text-red-600">
              <X size={14} />
            </button>
          </div>
        )}

        <form
          onSubmit={(e) => { e.preventDefault(); ask(); }}
          className="flex flex-wrap sm:flex-nowrap items-center gap-2 pt-2.5 mt-2 border-t border-slate-100"
        >
          {!isPublic && (
            <div className="flex items-center gap-1.5 shrink-0">
              <label
                className={`p-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-violet-50 text-slate-700 hover:text-[#7c6dfa] cursor-pointer ${uploading ? "opacity-50 pointer-events-none" : ""}`}
                title="Attach Question Photo"
              >
                {uploading ? <Loader2 size={16} className="animate-spin" /> : <ImageIcon size={16} />}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleUploadFromInput(e, "image")}
                />
              </label>
              <label
                className={`p-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-violet-50 text-slate-700 hover:text-[#7c6dfa] cursor-pointer ${uploading ? "opacity-50 pointer-events-none" : ""}`}
                title="Attach Math Video"
              >
                <Video size={16} />
                <input
                  type="file"
                  accept="video/mp4,video/webm"
                  className="hidden"
                  onChange={(e) => handleUploadFromInput(e, "video")}
                />
              </label>
            </div>
          )}
          <input
            ref={inputRef}
            className="flex-1 min-w-0 bg-[#f8fafc] border border-slate-200 focus:border-[#7c6dfa] rounded-xl px-3.5 py-2.5 text-sm text-slate-900 outline-none"
            placeholder={
              isPublic
                ? "Ask about admission, courses, fees, batches…"
                : "Type math question, tap symbols above, or attach photo/video…"
            }
            value={input}
            onChange={(e) => setInput(e.target.value)}
            data-testid="ai-bot-input"
          />
          <button
            type="submit"
            disabled={busy || (!input.trim() && !attachment)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#7c6dfa] hover:bg-[#6a5af5] text-white text-sm font-semibold disabled:opacity-50 shrink-0"
            data-testid="ai-bot-send"
          >
            <Send size={14} /> Ask
          </button>
        </form>
      </div>
    </div>
  );
}
