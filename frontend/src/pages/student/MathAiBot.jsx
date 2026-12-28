import { useState, useRef, useEffect } from "react";
import { Sparkles, Send, Bot, User } from "lucide-react";
import { toast } from "sonner";
import { api, errMsg } from "../../lib/api";
import { Panel, inp, btn } from "../../components/dash/ui";

const QUICK_PROMPTS = [
  "Derivative formulas",
  "Integration formulas",
  "x^2 - 5x + 6 = 0",
  "Trigonometry identities",
  "Probability Bayes theorem",
  "25*4 + 12/3",
];

export default function MathAiBot() {
  const [messages, setMessages] = useState([
    {
      role: "bot",
      text: "Hello! I am the **Math Empire AI Tutor**. Ask me any algebra/arithmetic calculation (like `25*4 + 12/3`), a quadratic equation (like `x^2 - 5x + 6 = 0`), or any Board/JEE formula topic (calculus, trigonometry, matrices, probability, limits, AP/GP).",
    },
  ]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const ask = async (textOverride) => {
    const q = (textOverride ?? input).trim();
    if (!q || busy) return;
    setMessages((prev) => [...prev, { role: "user", text: q }]);
    if (!textOverride) setInput("");
    setBusy(true);
    try {
      const { data } = await api.post("/ai/math-tutor", { question: q });
      setMessages((prev) => [...prev, { role: "bot", text: data.reply || "Try another math question!" }]);
    } catch (e) {
      toast.error(errMsg(e));
      setMessages((prev) => [...prev, { role: "bot", text: "Sorry, could not reach the AI Tutor right now. Please try again." }]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4 max-w-3xl" data-testid="student-math-ai-bot">
      <div className="flex flex-wrap gap-2">
        {QUICK_PROMPTS.map((qp) => (
          <button
            key={qp}
            type="button"
            onClick={() => ask(qp)}
            className="px-3 py-1.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100"
          >
            {qp}
          </button>
        ))}
      </div>

      <Panel className="p-4 flex flex-col h-[520px]">
        <div className="flex items-center gap-2 pb-3 mb-3 border-b border-slate-200">
          <span className="w-8 h-8 rounded-full bg-blue-600 text-white flex items-center justify-center">
            <Sparkles size={16} />
          </span>
          <div>
            <p className="text-sm font-bold text-slate-900">Math Empire AI Tutor</p>
            <p className="text-[11px] text-slate-500">Step-by-step guidance &amp; formula assistant</p>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto space-y-3 pr-1">
          {messages.map((m, i) => (
            <div key={i} className={`flex gap-2.5 ${m.role === "user" ? "justify-end" : "justify-start"}`}>
              {m.role === "bot" && (
                <span className="w-7 h-7 rounded-full bg-slate-100 text-blue-600 border border-slate-200 flex items-center justify-center shrink-0">
                  <Bot size={14} />
                </span>
              )}
              <div
                className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-sm whitespace-pre-wrap leading-relaxed ${
                  m.role === "user"
                    ? "bg-[#2563eb] text-white rounded-br-sm"
                    : "bg-slate-100 text-slate-800 border border-slate-200 rounded-bl-sm"
                }`}
              >
                {m.text}
              </div>
              {m.role === "user" && (
                <span className="w-7 h-7 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
                  <User size={14} />
                </span>
              )}
            </div>
          ))}
          {busy && <p className="text-xs text-slate-500 pl-9">Thinking step by step…</p>}
          <div ref={endRef} />
        </div>

        <form
          onSubmit={(e) => { e.preventDefault(); ask(); }}
          className="flex gap-2 pt-3 mt-3 border-t border-slate-200"
        >
          <input
            className={inp}
            placeholder="Ask a math problem, equation, or formula…"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            data-testid="ai-bot-input"
          />
          <button type="submit" disabled={busy || !input.trim()} className={btn} data-testid="ai-bot-send">
            <Send size={14} /> Ask
          </button>
        </form>
      </Panel>
    </div>
  );
}
