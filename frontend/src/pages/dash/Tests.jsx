
import { useEffect, useState, useCallback } from "react";
import MathText from "../../components/MathText";
import { Plus, Pencil, ClipboardPaste, Users, RotateCcw, Bell, Trash2, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { api, errMsg, fmtDate, waLink } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { PageTitle, Panel, Empty, Loading, Modal, DeleteButton, Badge, statusTone, inp, btn, btnGhost } from "../../components/dash/ui";

const SCHEMES = {
  jeeMain: {
    label: "JEE Main (+4 / -1)",
    correct: 4,
    incorrect: -1,
    unanswered: 0,
  },
  jeeAdvanced: {
    label: "JEE Advanced",
    correct: 3,
    incorrect: -1,
    unanswered: 0,
  },
  custom: {
    label: "Custom marking",
    correct: 1,
    incorrect: 0,
    unanswered: 0,
  },
};

const advancedRules = (type, marks = 1) => {
  if (type === "multipleCorrect") {
    return { correct: 4, incorrect: -2, unanswered: 0, partial: true };
  }
  if (type === "numerical") {
    return { correct: 4, incorrect: 0, unanswered: 0, partial: false };
  }
  if (type === "singleCorrect" || type === "mcq") {
    return { correct: 3, incorrect: -1, unanswered: 0, partial: false };
  }
  return { correct: Number(marks) || 1, incorrect: 0, unanswered: 0, partial: true };
};

const rulesFor = (scheme, type, marks = 1, config = {}) => {
  if (scheme === "jeeAdvanced") return advancedRules(type, marks);
  if (scheme === "jeeMain") {
    return { correct: 4, incorrect: -1, unanswered: 0, partial: false };
  }
  return {
    correct: Number(config.correct ?? marks) || 0,
    incorrect: Number(config.incorrect ?? 0),
    unanswered: Number(config.unanswered ?? 0),
    partial: Boolean(config.partial ?? false),
  };
};

const blankQ = (type, scheme = "custom") => {
  const marks = scheme === "jeeMain" ? 4 : scheme === "jeeAdvanced" ? (type === "multipleCorrect" || type === "numerical" ? 4 : type === "singleCorrect" ? 3 : 1) : 1;
  return {
    id: Math.random().toString(36).slice(2, 12),
    type,
    text: "",
    options: ["mcq", "singleCorrect", "multipleCorrect"].includes(type) ? ["", "", "", ""] : [],
    answer: type === "multipleCorrect" ? [] : ["mcq", "singleCorrect"].includes(type) ? 0 : "",
    marks,
    marking: rulesFor(scheme, type, marks),
  };
};

const toLocal = (s) => {
  if (!s) return "";
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return "";
  const offset = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - offset).toISOString().slice(0, 16);
};

function PasteImport({ onAdd, scheme }) {
  const [qt, setQt] = useState("");
  const [kt, setKt] = useState("");
  const [marks, setMarks] = useState(scheme === "jeeMain" ? 4 : 1);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setMarks(scheme === "jeeMain" ? 4 : 1);
  }, [scheme]);

  const go = async () => {
    setBusy(true);
    try {
      const { data } = await api.post("/tests/parse", {
        questions_text: qt,
        answer_key_text: kt,
        marks_each: Number(marks) || 1,
      });
      onAdd(data.questions);
      toast.success(`${data.questions.length} questions created`);
      if (data.missing_answers?.length) {
        toast.warning(`No answer key for question(s): ${data.missing_answers.join(", ")}`);
      }
      setQt("");
      setKt("");
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="border border-dashed border-[#D4AF37]/40 p-4 rounded-sm space-y-3" data-testid="paste-import">
      <p className="text-sm text-[#D4AF37] flex items-center gap-2">
        <ClipboardPaste size={15} /> Paste questions & answer key — the portal builds the test and auto-marks supported questions
      </p>
      <div className="grid md:grid-cols-2 gap-3">
        <textarea
          className={`${inp} font-mono-me`}
          rows={9}
          value={qt}
          onChange={(e) => setQt(e.target.value)}
          data-testid="paste-questions"
          placeholder={"1. What is 2 + 2?\nA) 3\nB) 4\nC) 5\nD) 6\n\n2. Prove that √2 is irrational."}
        />
        <textarea
          className={`${inp} font-mono-me`}
          rows={9}
          value={kt}
          onChange={(e) => setKt(e.target.value)}
          data-testid="paste-answer-key"
          placeholder={"Answer key:\n1-B\n2 (descriptive, leave blank)\n\nAlso works: 1.B 2.C 3.A"}
        />
      </div>
      <div className="flex items-center gap-3 flex-wrap">
        <span className="text-xs text-[#9AA3B8]">Marks per imported question</span>
        <input
          type="number"
          min="0"
          step="0.5"
          className={`${inp} w-24`}
          value={marks}
          onChange={(e) => setMarks(e.target.value)}
          data-testid="paste-marks"
        />
        <button className={btn} onClick={go} disabled={busy || !qt.trim()} data-testid="paste-create-btn">
          {busy ? "Reading…" : "Create questions"}
        </button>
      </div>
    </div>
  );
}

function QuestionEditor({ q, i, scheme, set, remove }) {
  const options = q.options || [];
  const marking = q.marking || rulesFor(scheme, q.type, q.marks);

  const updateMarking = (key, value) => {
    set({ ...q, marking: { ...marking, [key]: value } });
  };

  const isChoice = ["mcq", "singleCorrect", "multipleCorrect"].includes(q.type);

  const changeType = (type) => {
    const next = blankQ(type, scheme);
    set({
      ...q,
      ...next,
      id: q.id,
      text: q.text,
    });
  };

  const toggleMultipleAnswer = (index) => {
    const current = Array.isArray(q.answer) ? q.answer : [];
    const next = current.includes(index)
      ? current.filter((x) => x !== index)
      : [...current, index].sort((a, b) => a - b);
    set({ ...q, answer: next });
  };

  return (
    <div className="border border-[#2a3558] p-4 rounded-sm space-y-3" data-testid={`question-${i}`}>
      <div className="flex justify-between items-center gap-3 flex-wrap">
        <span className="text-xs uppercase tracking-wider text-[#D4AF37]">
          Q{i + 1}
        </span>
        <div className="flex items-center gap-2">
          <span className="text-xs text-[#9AA3B8]">Question type</span>
          <select
            className={`${inp} w-44`}
            value={q.type}
            onChange={(e) => changeType(e.target.value)}
            aria-label={`Question ${i + 1} type`}
          >
            <option value="mcq">MCQ</option>
            <option value="singleCorrect">Single correct</option>
            <option value="multipleCorrect">Multiple correct</option>
            <option value="numerical">Numerical answer</option>
            <option value="descriptive">Descriptive</option>
          </select>
          <button onClick={remove} className="text-red-300" aria-label="Remove question" data-testid={`remove-question-${i}`}>
            <Trash2 size={15} />
          </button>
        </div>
      </div>

      <textarea
        className={inp}
        rows={2}
        value={q.text || ""}
        onChange={(e) => set({ ...q, text: e.target.value })}
        placeholder="Question text"
      />
      {q.text?.trim() && (
        <div className="rounded border border-[#2a3558] bg-black/20 p-3">
          <p className="mb-2 text-[10px] uppercase tracking-wider text-[#9AA3B8]">Formula preview</p>
          <MathText text={q.text} />
        </div>
      )}

      {isChoice && (
        <div className="space-y-2">
          <p className="text-xs text-[#9AA3B8]">
            {q.type === "multipleCorrect" ? "Select every correct option." : "Select the correct option."}
          </p>
          {options.map((o, j) => (
            <div key={j} className="flex items-center gap-2">
              <input
                type={q.type === "multipleCorrect" ? "checkbox" : "radio"}
                checked={q.type === "multipleCorrect"
                  ? (Array.isArray(q.answer) && q.answer.includes(j))
                  : Number(q.answer) === j}
                onChange={() => q.type === "multipleCorrect"
                  ? toggleMultipleAnswer(j)
                  : set({ ...q, answer: j })}
                aria-label={`Correct option ${j + 1}`}
              />
              <span className="text-xs w-4">{String.fromCharCode(65 + j)}</span>
              <div className="min-w-0 flex-1">
                <input
                  className={`${inp} w-full`}
                  value={o}
                  onChange={(e) => set({
                    ...q,
                    options: options.map((x, k) => k === j ? e.target.value : x),
                  })}
                  placeholder={`Option ${String.fromCharCode(65 + j)}`}
                />
                {o?.trim() && (
                  <div className="mt-2 rounded border border-[#2a3558] bg-black/20 p-2">
                    <MathText text={o} />
                  </div>
                )}
              </div>
              {options.length > 2 && (
                <button
                  className="text-red-300 text-xs"
                  onClick={() => {
                    const nextOptions = options.filter((_, k) => k !== j);
                    let nextAnswer = q.answer;
                    if (q.type === "multipleCorrect") {
                      nextAnswer = (Array.isArray(q.answer) ? q.answer : [])
                        .filter((x) => x !== j)
                        .map((x) => x > j ? x - 1 : x);
                    } else if (Number(q.answer) === j) {
                      nextAnswer = null;
                    } else if (Number(q.answer) > j) {
                      nextAnswer = Number(q.answer) - 1;
                    }
                    set({ ...q, options: nextOptions, answer: nextAnswer });
                  }}
                  aria-label={`Remove option ${j + 1}`}
                >
                  ×
                </button>
              )}
            </div>
          ))}
          <button
            className="text-xs text-[#D4AF37]"
            onClick={() => set({ ...q, options: [...options, ""] })}
          >
            + Add option
          </button>
        </div>
      )}

      {q.type === "numerical" && (
        <label className="block text-xs text-[#9AA3B8]">
          Correct numerical answer
          <input
            className={`${inp} mt-1`}
            value={q.answer ?? ""}
            onChange={(e) => set({ ...q, answer: e.target.value })}
            placeholder="Enter the correct numerical answer"
          />
        </label>
      )}

      <div className="border-t border-[#2a3558] pt-3 space-y-3">
        <p className="text-xs uppercase tracking-wider text-[#D4AF37]">Question marking</p>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <label className="text-xs text-[#9AA3B8]">
            Maximum marks
            <input
              type="number"
              min="0"
              step="0.5"
              className={`${inp} mt-1`}
              value={q.marks ?? 1}
              onChange={(e) => {
                const value = e.target.value;
                const updated = { ...q, marks: value };
                if (scheme === "custom") {
                  updated.marking = { ...marking, correct: Number(value) || 0 };
                }
                set(updated);
              }}
            />
          </label>
          <label className="text-xs text-[#9AA3B8]">
            Correct (+)
            <input
              type="number"
              step="0.5"
              className={`${inp} mt-1`}
              value={marking.correct ?? q.marks ?? 1}
              onChange={(e) => updateMarking("correct", e.target.value)}
            />
          </label>
          <label className="text-xs text-[#9AA3B8]">
            Incorrect (− / +)
            <input
              type="number"
              step="0.5"
              className={`${inp} mt-1`}
              value={marking.incorrect ?? 0}
              onChange={(e) => updateMarking("incorrect", e.target.value)}
            />
          </label>
          <label className="text-xs text-[#9AA3B8]">
            Unanswered
            <input
              type="number"
              step="0.5"
              className={`${inp} mt-1`}
              value={marking.unanswered ?? 0}
              onChange={(e) => updateMarking("unanswered", e.target.value)}
            />
          </label>
        </div>
        <label className="flex items-center gap-2 text-xs text-[#cbd5e1]">
          <input
            type="checkbox"
            checked={Boolean(marking.partial)}
            onChange={(e) => updateMarking("partial", e.target.checked)}
          />
          Allow partial credit for this question
        </label>
      </div>
    </div>
  );
}

function TestEditor({ initial, courses, onSaved, onClose }) {
  const [t, setT] = useState(() => ({
    ...initial,
    questions: (initial.questions || []).map((q) => ({
      ...q,
      marking: q.marking || rulesFor(initial.marking_scheme || "custom", q.type, q.marks),
    })),
    marking_scheme: initial.marking_scheme || "custom",
    marking_config: initial.marking_config || {},
    slots: Array.from({ length: 4 }, (_, i) => ({
      id: initial.slots?.[i]?.id || `slot-${i + 1}`,
      label: `Slot ${i + 1}`,
      start_at: initial.slots?.[i]?.start_at ? toLocal(initial.slots[i].start_at) : "",
      end_at: initial.slots?.[i]?.end_at ? toLocal(initial.slots[i].end_at) : "",
    })),
  }));
  const [busy, setBusy] = useState(false);

  const changeScheme = (scheme) => {
    const config = t.marking_config || {};
    setT((old) => ({
      ...old,
      marking_scheme: scheme,
      questions: old.questions.map((q) => ({
        ...q,
        marking: rulesFor(scheme, q.type, q.marks, config),
      })),
    }));
  };

  const updateGlobalConfig = (key, value) => {
    const config = { ...(t.marking_config || {}), [key]: value };
    setT((old) => ({
      ...old,
      marking_config: config,
      questions: old.marking_scheme === "custom"
        ? old.questions.map((q) => ({
            ...q,
            marking: { ...(q.marking || {}), [key]: value },
          }))
        : old.questions,
    }));
  };

  const save = async () => {
    if (!t.title?.trim()) return toast.error("Title is required");
    if (!t.questions.length) return toast.error("Add at least one question");
    if (t.questions.some((q) => !q.text?.trim())) return toast.error("Every question needs question text");
    if (["jeeMain", "jeeAdvanced"].includes(t.marking_scheme)) {
      const filled = (t.slots || []).filter((slot) => slot.start_at || slot.end_at);
      if (filled.length < 1) {
        return toast.error("Please enter valid start and end times for at least 1 JEE slot");
      }
      if (filled.some((slot) => !slot.start_at || !slot.end_at || new Date(slot.end_at) <= new Date(slot.start_at))) {
        return toast.error("Each filled JEE slot must have a valid start and end time");
      }
    }

    setBusy(true);
    const payload = {
      ...t,
      marking_scheme: t.marking_scheme || "custom",
      marking_config: t.marking_config || {},
      questions: t.questions.map((q) => ({
        ...q,
        marks: Number(q.marks) || 0,
        marking: {
          correct: Number(q.marking?.correct ?? q.marks) || 0,
          incorrect: Number(q.marking?.incorrect ?? 0),
          unanswered: Number(q.marking?.unanswered ?? 0),
          partial: Boolean(q.marking?.partial),
        },
      })),
      start_at: t.start_at ? new Date(t.start_at).toISOString() : "",
      end_at: t.end_at ? new Date(t.end_at).toISOString() : "",
      slots: ["jeeMain", "jeeAdvanced"].includes(t.marking_scheme)
        ? (t.slots || [])
            .filter((slot) => slot.start_at && slot.end_at)
            .map((slot, i) => ({
              id: slot.id || `slot-${i + 1}`,
              label: slot.label || `Slot ${i + 1}`,
              start_at: new Date(slot.start_at).toISOString(),
              end_at: new Date(slot.end_at).toISOString(),
            }))
        : [],
      duration_min: Number(t.duration_min) || 30,
    };

    try {
      if (t.id) await api.put(`/tests/${t.id}`, payload);
      else await api.post("/tests", payload);
      toast.success("Test saved");
      onSaved();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  const total = t.questions.reduce((s, q) => s + Number(q.marks || 0), 0);
  const config = t.marking_config || {};

  return (
    <div className="space-y-4">
      <div className="grid md:grid-cols-2 gap-3">
        <input
          className={inp}
          placeholder="Test title"
          value={t.title || ""}
          onChange={(e) => setT({ ...t, title: e.target.value })}
          data-testid="test-title"
        />
        <select
          className={inp}
          value={t.course_id || ""}
          onChange={(e) => setT({ ...t, course_id: e.target.value })}
          data-testid="test-course"
        >
          <option value="">All courses</option>
          {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
        </select>
        <label className="text-xs text-[#9AA3B8]">
          Duration (minutes)
          <input type="number" className={`${inp} mt-1`} value={t.duration_min ?? 30} onChange={(e) => setT({ ...t, duration_min: e.target.value })} data-testid="test-duration" />
        </label>
        {!["jeeMain", "jeeAdvanced"].includes(t.marking_scheme) && <>
          <label className="text-xs text-[#9AA3B8]">
            Starts
            <input type="datetime-local" className={`${inp} mt-1`} value={toLocal(t.start_at)} onChange={(e) => setT({ ...t, start_at: e.target.value })} data-testid="test-start" />
          </label>
          <label className="text-xs text-[#9AA3B8]">
            Ends
            <input type="datetime-local" className={`${inp} mt-1`} value={toLocal(t.end_at)} onChange={(e) => setT({ ...t, end_at: e.target.value })} data-testid="test-end" />
          </label>
        </>}
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={Boolean(t.published)} onChange={(e) => setT({ ...t, published: e.target.checked })} data-testid="test-published" />
          Published (visible to students)
        </label>
      </div>

      {["jeeMain", "jeeAdvanced"].includes(t.marking_scheme) && (
        <div className="border border-[#D4AF37]/40 rounded-sm p-4 space-y-3">
          <div>
            <p className="text-sm text-[#D4AF37] font-medium">JEE Exam Slots</p>
            <p className="text-xs text-[#9AA3B8] mt-1">Configure 1 to 4 exam slots. Only fill the slot(s) you need — leave extra slots blank.</p>
          </div>
          {t.slots.map((slot, i) => (
            <div key={slot.id || i} className="grid md:grid-cols-2 gap-3 border-t border-[#2a3558] pt-3">
              <p className="md:col-span-2 text-sm text-[#FFFFF0]">Slot {i + 1}</p>
              <label className="text-xs text-[#9AA3B8]">
                Starts
                <input
                  type="datetime-local"
                  className={`${inp} mt-1`}
                  value={slot.start_at || ""}
                  onChange={(e) => setT((old) => ({
                    ...old,
                    slots: old.slots.map((x, j) => j === i ? { ...x, start_at: e.target.value } : x)
                  }))}
                  data-testid={`test-slot-${i + 1}-start`}
                />
              </label>
              <label className="text-xs text-[#9AA3B8]">
                Ends
                <input
                  type="datetime-local"
                  className={`${inp} mt-1`}
                  value={slot.end_at || ""}
                  onChange={(e) => setT((old) => ({
                    ...old,
                    slots: old.slots.map((x, j) => j === i ? { ...x, end_at: e.target.value } : x)
                  }))}
                  data-testid={`test-slot-${i + 1}-end`}
                />
              </label>
            </div>
          ))}
        </div>
      )}

      <textarea className={inp} rows={2} placeholder="Instructions" value={t.description || ""} onChange={(e) => setT({ ...t, description: e.target.value })} />

      <div className="border border-[#D4AF37]/40 rounded-sm p-4 space-y-3">
        <div>
          <p className="text-sm text-[#D4AF37] font-medium">Marking scheme</p>
          <p className="text-xs text-[#9AA3B8] mt-1">Choose a preset or configure your own marks for each question.</p>
        </div>
        <select
          className={inp}
          value={t.marking_scheme}
          onChange={(e) => changeScheme(e.target.value)}
          data-testid="marking-scheme"
        >
          <option value="jeeMain">JEE Main (+4 / −1)</option>
          <option value="jeeAdvanced">JEE Advanced (question-type rules)</option>
          <option value="custom">Custom marking</option>
        </select>

        {t.marking_scheme === "custom" && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <label className="text-xs text-[#9AA3B8]">
              Default correct marks
              <input type="number" step="0.5" className={`${inp} mt-1`} value={config.correct ?? 1} onChange={(e) => updateGlobalConfig("correct", e.target.value)} />
            </label>
            <label className="text-xs text-[#9AA3B8]">
              Default incorrect marks
              <input type="number" step="0.5" className={`${inp} mt-1`} value={config.incorrect ?? 0} onChange={(e) => updateGlobalConfig("incorrect", e.target.value)} />
            </label>
            <label className="text-xs text-[#9AA3B8]">
              Default unanswered marks
              <input type="number" step="0.5" className={`${inp} mt-1`} value={config.unanswered ?? 0} onChange={(e) => updateGlobalConfig("unanswered", e.target.value)} />
            </label>
          </div>
        )}

        {t.marking_scheme === "jeeMain" && (
          <p className="text-xs text-[#9AA3B8]">Correct: +4 · Incorrect: −1 · Unanswered: 0. These preset values are applied to all questions.</p>
        )}
        {t.marking_scheme === "jeeAdvanced" && (
          <p className="text-xs text-[#9AA3B8]">Single correct: +3/−1 · Multiple correct: +4/−2 · Numerical: +4/0. You can adjust individual questions below.</p>
        )}
      </div>

      <PasteImport
        scheme={t.marking_scheme}
        onAdd={(qs) => setT((x) => ({
          ...x,
          questions: [
            ...x.questions,
            ...qs.map((q) => ({
              ...q,
              id: q.id || Math.random().toString(36).slice(2, 12),
              marking: rulesFor(x.marking_scheme, q.type || "mcq", q.marks || 1, x.marking_config || {}),
            })),
          ],
        }))}
      />

      <div className="flex justify-between items-center flex-wrap gap-3">
        <p className="text-sm">{t.questions.length} questions · {total} maximum marks</p>
        <div className="flex gap-2 flex-wrap">
          <button className={btnGhost} onClick={() => setT({ ...t, questions: [...t.questions, blankQ("mcq", t.marking_scheme)] })} data-testid="add-mcq-btn"><Plus size={13} /> MCQ</button>
          <button className={btnGhost} onClick={() => setT({ ...t, questions: [...t.questions, blankQ("singleCorrect", t.marking_scheme)] })}><Plus size={13} /> Single correct</button>
          <button className={btnGhost} onClick={() => setT({ ...t, questions: [...t.questions, blankQ("multipleCorrect", t.marking_scheme)] })}><Plus size={13} /> Multiple correct</button>
          <button className={btnGhost} onClick={() => setT({ ...t, questions: [...t.questions, blankQ("numerical", t.marking_scheme)] })}><Plus size={13} /> Numerical</button>
          <button className={btnGhost} onClick={() => setT({ ...t, questions: [...t.questions, blankQ("descriptive", t.marking_scheme)] })}><Plus size={13} /> Descriptive</button>
        </div>
      </div>

      <div className="space-y-3">
        {t.questions.map((q, i) => (
          <QuestionEditor
            key={q.id || i}
            q={q}
            i={i}
            scheme={t.marking_scheme}
            set={(nq) => setT((x) => ({
              ...x,
              questions: x.questions.map((y, k) => k === i ? nq : y),
            }))}
            remove={() => setT((x) => ({
              ...x,
              questions: x.questions.filter((_, k) => k !== i),
            }))}
          />
        ))}
      </div>

      <div className="flex justify-end gap-2 sticky bottom-0 bg-[#1C2541] py-3">
        <button className={btnGhost} onClick={onClose}>Cancel</button>
        <button className={btn} onClick={save} disabled={busy} data-testid="test-save-btn">
          {busy ? "Saving…" : "Save test"}
        </button>
      </div>
    </div>
  );
}


function Submissions({ test, onChange }) {
  const { can } = useAuth();
  const [subs, setSubs] = useState(null);
  const [grading, setGrading] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api.get(`/tests/${test.id}/submissions`)
      .then((r) => setSubs(r.data))
      .catch((e) => {
        toast.error(errMsg(e));
        setSubs([]);
      });
  }, [test.id]);

  useEffect(() => {
    load();
  }, [load]);

  const restore = async (s) => {
    try {
      await api.post(`/submissions/${s.id}/restore`);
      toast.success("Exam restored");
      load();
      onChange();
    } catch (e) {
      toast.error(errMsg(e));
    }
  };

  const grade = async () => {
    if (!grading) return;

    setBusy(true);
    try {
      await api.post(`/submissions/${grading.id}/grade`, {
        scores: grading.scores
      });

      toast.success("Marks saved. Results are still private.");
      setGrading(null);
      load();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  const publish = async (s) => {
    if (!window.confirm(
      `Publish the result for ${s.student_name}? The student will be able to see their result.`
    )) return;

    setBusy(true);
    try {
      await api.post(`/submissions/${s.id}/publish`);

      toast.success(`Result published for ${s.student_name}`);
      load();
      onChange();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  const startGrading = (s) => {
    const existingScores = Array.isArray(s.scores)
      ? Object.fromEntries(
          s.scores.map((x) => [x.question_id, x.score])
        )
      : (s.scores || {});

    setGrading({
      ...s,
      scores: Object.fromEntries(
        (test.questions || []).map((q) => [
          q.id,
          existingScores[q.id] ?? 0
        ])
      )
    });
  };

  if (!subs) return <Loading />;

  if (grading) {
    return (
      <div className="space-y-4">
        <p className="text-sm">
          {grading.student_name} · Auto score: {grading.auto_score ?? "—"}
        </p>

        {(test.questions || []).map((q, i) => {
          const answer = grading.answers?.[q.id];

          const shownAnswer = Array.isArray(answer)
            ? answer.map((x) => String.fromCharCode(65 + Number(x))).join(", ")
            : ["mcq", "singleCorrect"].includes(q.type) && answer != null
              ? String.fromCharCode(65 + Number(answer))
              : answer ?? "—";

          const correctAnswer = Array.isArray(q.answer)
            ? q.answer.map((x) => String.fromCharCode(65 + Number(x))).join(", ")
            : ["mcq", "singleCorrect"].includes(q.type) && q.answer != null
              ? String.fromCharCode(65 + Number(q.answer))
              : q.answer ?? "—";

          return (
            <div
              key={q.id}
              className="border border-[#2a3558] p-3 rounded-sm text-sm"
            >
              <div className="text-[#D4AF37]">
                <MathText text={`Q${i + 1}. ${q.text || ""}`} />
              </div>

              <p className="mt-1 whitespace-pre-wrap">
                Student answer: {String(shownAnswer)}
              </p>

              <p className="text-xs text-[#9AA3B8] mt-1">
                Correct answer: {String(correctAnswer)}
              </p>

              <div className="flex items-center gap-2 mt-2">
                <span className="text-xs text-[#9AA3B8]">
                  Marks (max {q.marks})
                </span>

                <input
                  type="number"
                  max={q.marks}
                  step="0.5"
                  className={`${inp} w-24`}
                  value={grading.scores?.[q.id] ?? 0}
                  onChange={(e) => setGrading({
                    ...grading,
                    scores: {
                      ...grading.scores,
                      [q.id]: e.target.value
                    }
                  })}
                  data-testid={`grade-${i}`}
                />
              </div>
            </div>
          );
        })}

        <div className="flex justify-end gap-2">
          <button
            className={btnGhost}
            onClick={() => setGrading(null)}
            disabled={busy}
          >
            Back
          </button>

          <button
            className={btn}
            onClick={grade}
            disabled={busy}
            data-testid="grade-save-btn"
          >
            {busy ? "Saving..." : "Save marks"}
          </button>
        </div>
      </div>
    );
  }

  if (subs.length === 0) {
    return <Empty text="No submissions yet." />;
  }

  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="text-left text-xs text-[#9AA3B8] border-b border-[#2a3558]">
          <th className="py-2">Student</th>
          <th>Status</th>
          <th>Score</th>
          <th>Attempt</th>
          <th className="text-right">Actions</th>
        </tr>
      </thead>

      <tbody>
        {subs.map((s) => (
          <tr
            key={s.id}
            className="border-b border-[#2a3558]/60"
            data-testid={`submission-${s.id}`}
          >
            <td className="py-2">
              {s.student_name}
              <br />
              <span className="text-xs font-mono-me text-[#9AA3B8]">
                {s.student_code}
              </span>
            </td>

            <td>
              {s.results_published ? (
                <Badge tone="green">Published</Badge>
              ) : (
                <Badge tone={statusTone(s.status)}>
                  {s.status.replace("_", " ")}
                </Badge>
              )}

              {s.cancel_reason && (
                <p className="text-xs text-red-300 mt-1">
                  {s.cancel_reason}
                </p>
              )}
            </td>

            <td>
              {s.score != null
                ? `${s.score} / ${s.total}`
                : "—"}
            </td>

            <td className="text-xs text-[#9AA3B8]">
              Attempt {s.attempt}
            </td>

            <td className="text-right space-x-2">
              {s.status === "cancelled" && can("restore_exams") && (
                <button
                  className={btnGhost}
                  onClick={() => restore(s)}
                  data-testid={`restore-${s.id}`}
                >
                  <RotateCcw size={13} /> Restore
                </button>
              )}

              {["pending_review", "graded"].includes(s.status) &&
                can("manage_tests") && (
                  <button
                    className={btnGhost}
                    onClick={() => startGrading(s)}
                    data-testid={`review-${s.id}`}
                  >
                    Review / Grade
                  </button>
                )}

              {s.status === "graded" &&
                !s.results_published &&
                can("manage_tests") && (
                  <button
                    className={btn}
                    onClick={() => publish(s)}
                    disabled={busy}
                    data-testid={`publish-${s.id}`}
                  >
                    <Bell size={13} /> Publish Results
                  </button>
                )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default function Tests() {
  const { can } = useAuth();
  const [tests, setTests] = useState(null);
  const [cancelled, setCancelled] = useState([]);
  const [courses, setCourses] = useState([]);
  const [edit, setEdit] = useState(null);
  const [subsFor, setSubsFor] = useState(null);

  const load = useCallback(() => {
    api.get("/tests").then((r) => setTests(r.data)).catch((e) => {
      toast.error(errMsg(e));
      setTests([]);
    });
    api.get("/submissions/cancelled").then((r) => setCancelled(r.data)).catch(() => {});
  }, []);

  useEffect(() => {
    load();
    api.get("/content/courses").then((r) => setCourses(r.data)).catch(() => {});
  }, [load]);

  const restore = async (s) => {
    try {
      await api.post(`/submissions/${s.id}/restore`);
      toast.success("Exam restored");
      load();
    } catch (e) {
      toast.error(errMsg(e));
    }
  };

  return (
    <div>
      <PageTitle
        title="Online Tests"
        sub="Proctored: leaving full-screen, switching tab/app, copy, paste or right-click cancels the exam instantly."
      >
        {can("manage_tests") && (
          <button
            className={btn}
            onClick={() => setEdit({
              title: "",
              description: "",
              course_id: "",
              duration_min: 30,
              start_at: "",
              end_at: "",
              published: false,
              marking_scheme: "custom",
              marking_config: { correct: 1, incorrect: 0, unanswered: 0 },
              questions: [],
            })}
            data-testid="add-test-btn"
          >
            <Plus size={15} /> New test
          </button>
        )}
      </PageTitle>

      {cancelled.length > 0 && (
        <Panel className="p-5 mb-6 border-red-500/40" data-testid="cancelled-exams-panel">
          <p className="font-display text-2xl text-red-300 mb-3">Cancelled exams awaiting decision</p>
          {cancelled.map((s) => (
            <div key={s.id} className="flex flex-wrap justify-between gap-2 py-2 border-b border-[#2a3558]/60 text-sm">
              <span>
                {s.student_name}{" "}
                <span className="font-mono-me text-xs text-[#9AA3B8]">{s.student_code}</span>
                {" · "}{s.test_title} · <span className="text-red-300">{s.cancel_reason}</span> · {fmtDate(s.cancelled_at)}
              </span>
              <span className="flex gap-2">
                <a
                  className={btnGhost}
                  target="_blank"
                  rel="noreferrer"
                  href={waLink("919612160236", `EXAM CANCELLED - ${s.student_name} (${s.student_code}) - ${s.test_title} - ${s.cancel_reason}`)}
                >
                  <MessageCircle size={13} /> WhatsApp
                </a>
                {can("restore_exams") && (
                  <button className={btn} onClick={() => restore(s)} data-testid={`restore-cancelled-${s.id}`}>
                    <RotateCcw size={13} /> Restore & allow retake
                  </button>
                )}
              </span>
            </div>
          ))}
        </Panel>
      )}

      <Panel className="overflow-x-auto dash-scroll">
        {tests === null ? <Loading /> : tests.length === 0 ? <Empty text="No tests yet." /> : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs uppercase tracking-wider text-[#9AA3B8] border-b border-[#2a3558]">
                {["Title", "Course", "Questions", "Duration", "Window", "Status", ""].map((h) => (
                  <th key={h} className="px-4 py-3 font-medium">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {tests.map((t) => (
                <tr key={t.id} className="border-b border-[#2a3558]/60" data-testid={`test-row-${t.id}`}>
                  <td className="px-4 py-3">{t.title}</td>
                  <td className="px-4 py-3">{courses.find((c) => c.id === t.course_id)?.title || "All"}</td>
                  <td className="px-4 py-3">{t.questions.length} · {t.total_marks} marks</td>
                  <td className="px-4 py-3">{t.duration_min} min</td>
                  <td className="px-4 py-3 text-xs text-[#9AA3B8]">
                    {t.start_at ? fmtDate(t.start_at) : "Any time"}{t.end_at && ` → ${fmtDate(t.end_at)}`}
                  </td>
                  <td className="px-4 py-3">
                    {t.published ? <Badge tone="green">Published</Badge> : <Badge tone="gray">Draft</Badge>}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-2 flex-wrap">
                      <button className={btnGhost} onClick={() => setSubsFor(t)} data-testid={`subs-${t.id}`}>
                        <Users size={13} /> {t.submission_count}
                      </button>
                      {can("manage_tests") && (
                        <>
                          <button
                            className={btnGhost}
                            onClick={async () => {
                              try {
                                await api.post(`/tests/${t.id}/remind`);
                                toast.success("Reminder sent");
                              } catch (e) {
                                toast.error(errMsg(e));
                              }
                            }}
                            aria-label="Send reminder"
                          >
                            <Bell size={13} />
                          </button>
                          <button className={btnGhost} onClick={() => setEdit(t)} data-testid={`edit-test-${t.id}`}>
                            <Pencil size={13} /> Edit
                          </button>
                          <DeleteButton
                            what={t.title}
                            onConfirm={async () => {
                              try {
                                await api.delete(`/tests/${t.id}`);
                                load();
                              } catch (e) {
                                toast.error(errMsg(e));
                              }
                            }}
                            testid={`delete-test-${t.id}`}
                          />
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Panel>

      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? "Edit test" : "New test"} wide>
        {edit && (
          <TestEditor
            initial={edit}
            courses={courses}
            onClose={() => setEdit(null)}
            onSaved={() => {
              setEdit(null);
              load();
            }}
          />
        )}
      </Modal>

      <Modal open={!!subsFor} onClose={() => setSubsFor(null)} title={`Submissions · ${subsFor?.title}`} wide>
        {subsFor && <Submissions test={subsFor} onChange={load} />}
      </Modal>
    </div>
  );
}
