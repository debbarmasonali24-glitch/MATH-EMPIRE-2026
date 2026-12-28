import { useState, useRef, useEffect } from "react";
import { Sparkles, Send, Bot, User, Image as ImageIcon, Video, X, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { api, errMsg, fileUrl, uploadFile } from "../../lib/api";

/**
 * Animated CSS-3D Futuristic Math Bot Mascot
 */
export function Robot3DAvatar({ size = "md", thinking = false }) {
  const dim = size === "lg" ? "w-20 h-20" : size === "sm" ? "w-10 h-10" : "w-14 h-14";
  const eyeW = size === "lg" ? "w-3.5 h-3.5" : size === "sm" ? "w-1.5 h-1.5" : "w-2.5 h-2.5";

  return (
    <div className="relative inline-flex items-center justify-center select-none" style={{ perspective: "500px" }}>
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
        className={`${dim} relative rounded-[26%] flex flex-col items-center justify-center border border-white/60`}
        style={{
          transformStyle: "preserve-3d",
          animation: "meBotFloat3D 4s ease-in-out infinite",
          background: "linear-gradient(145deg, #ffffff 0%, #e0e7ff 52%, #c7d2fe 100%)",
          boxShadow: thinking
            ? "0 14px 28px -8px rgba(124, 109, 250, 0.65), inset 0 2px 6px rgba(255,255,255,0.9)"
            : "0 12px 24px -8px rgba(79, 70, 229, 0.42), inset 0 2px 6px rgba(255,255,255,0.9)",
        }}
      >
        {/* Glowing Antenna */}
        <span
          className="absolute -top-2.5 w-2.5 h-2.5 rounded-full border border-white"
          style={{
            background: thinking ? "#22c55e" : "#7c6dfa",
            boxShadow: thinking ? "0 0 10px #22c55e" : "0 0 10px #7c6dfa",
          }}
        />
        {/* Side 3D Ear Pods */}
        <span className="absolute -left-1.5 w-1.5 h-5 rounded-full bg-[#7c6dfa]" />
        <span className="absolute -right-1.5 w-1.5 h-5 rounded-full bg-[#7c6dfa]" />

        {/* Visor Screen */}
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

const QUICK_PROMPTS = [
  "differentiate 3x^3 - 5x^2 + 7x",
  "integrate 6x^2 + 4x - 3",
  "2x^2 - 5x + 2 = 0",
  "3x + 7 = 22",
  "lcm of 12, 18, 24",
  "25% of 480",
];

export default function MathAiBot({ isPublic = false, compact = false }) {
  const [messages, setMessages] = useState([
    {
      role: "bot",
      text: "Hello! I am the **Math Empire 3D AI Tutor**. Ask me **any math question** (Equations, Calculus, Trigonometry, Percentages, HCF/LCM, Matrices, JEE formulas) or **attach a Question Photo or Video**!",
    },
  ]);
  const [input, setInput] = useState("");
  const [attachment, setAttachment] = useState(null); // { url, type, name }
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleAttach = async (file, mediaType) => {
    if (!file) return;
    setUploading(true);
    try {
      const data = await uploadFile(file, { publicApplicant: true });
      setAttachment({ url: data.url, type: mediaType, name: file.name });
      toast.success(`${mediaType === "video" ? "Video" : "Photo"} attached! Type your question or tap Ask.`);
    } catch (er) {
      // Fallback for video on public upload endpoint (which only allows image/pdf unless logged in)
      if (!isPublic && mediaType === "video") {
        try {
          const data = await uploadFile(file, { isPrivate: false });
          setAttachment({ url: data.url, type: "video", name: file.name });
          toast.success("Video attached!");
          return;
        } catch (err2) {
          toast.error(errMsg(err2));
          return;
        }
      }
      toast.error(errMsg(er));
    } finally {
      setUploading(false);
    }
  };

  const handleUploadFromInput = async (e, mediaType) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploading(true);
    try {
      // Logged-in users (or images/videos for staff/students) use /files/upload when not strictly public;
      // public users use /public/upload for images/PDFs or create local preview for video
      let uploaded;
      if (!isPublic || mediaType === "image") {
        uploaded = await uploadFile(file, { publicApplicant: isPublic });
      } else {
        // Public visitor attaching a short video preview
        uploaded = { url: URL.createObjectURL(file), name: file.name };
      }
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
        attachment_url: sentAttachment?.url || "",
        attachment_type: sentAttachment?.type || "",
        attachment_name: sentAttachment?.name || "",
      });
      setMessages((prev) => [...prev, { role: "bot", text: data.reply || "Try another math question!" }]);
    } catch (e) {
      toast.error(errMsg(e));
      setMessages((prev) => [...prev, { role: "bot", text: "Could not reach the AI Tutor right now. Please try again." }]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4 w-full" data-testid="student-math-ai-bot">
      <div className="flex flex-wrap gap-1.5">
        {QUICK_PROMPTS.map((qp) => (
          <button
            key={qp}
            type="button"
            onClick={() => ask(qp)}
            className="px-3 py-1 rounded-full text-[11px] font-semibold bg-violet-50 text-[#6d28d9] border border-violet-200 hover:bg-violet-100 transition-colors"
          >
            {qp}
          </button>
        ))}
      </div>

      <div className={`bg-white border border-slate-200 rounded-3xl shadow-sm p-4 flex flex-col ${compact ? "h-[430px]" : "h-[540px]"}`}>
        <div className="flex items-center justify-between gap-3 pb-3 mb-3 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <Robot3DAvatar size="sm" thinking={busy} />
            <div>
              <p className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                Math Empire 3D AI Bot <Sparkles size={13} className="text-[#7c6dfa]" />
              </p>
              <p className="text-[11px] text-slate-500">Attach Photo / Video or ask any Mathematics problem</p>
            </div>
          </div>
          <span className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
            Online 24×7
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
                className={`max-w-[84%] rounded-2xl px-4 py-2.5 text-sm whitespace-pre-wrap leading-relaxed ${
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
                {m.text}
              </div>
              {m.role === "user" && (
                <span className="w-7 h-7 rounded-full bg-violet-100 text-[#6d28d9] flex items-center justify-center shrink-0">
                  <User size={14} />
                </span>
              )}
            </div>
          ))}
          {busy && <p className="text-xs text-slate-500 pl-9">3D AI Bot solving step by step…</p>}
          <div ref={endRef} />
        </div>

        {attachment && (
          <div className="mt-2 px-3 py-1.5 rounded-xl bg-violet-50 border border-violet-200 flex items-center justify-between gap-2 text-xs text-violet-900">
            <span className="truncate font-medium">
              {attachment.type === "video" ? "🎥 Video attached:" : "📷 Photo attached:"} {attachment.name}
            </span>
            <button type="button" onClick={() => setAttachment(null)} className="text-violet-600 hover:text-red-600">
              <X size={14} />
            </button>
          </div>
        )}

        <form
          onSubmit={(e) => { e.preventDefault(); ask(); }}
          className="flex flex-wrap sm:flex-nowrap items-center gap-2 pt-3 mt-2 border-t border-slate-100"
        >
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
          <input
            className="flex-1 min-w-0 bg-[#f8fafc] border border-slate-200 focus:border-[#7c6dfa] rounded-xl px-3.5 py-2.5 text-sm text-slate-900 outline-none"
            placeholder="Type any math question, equation, or attach photo/video…"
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
