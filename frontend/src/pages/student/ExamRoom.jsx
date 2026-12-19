
import { useEffect, useRef, useState, useCallback } from "react";
import MathText from "../../components/MathText";
import { useNavigate, useParams } from "react-router-dom";
import { ShieldAlert, Clock, Maximize, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { api, errMsg } from "../../lib/api";

const fsSupported = () => !!document.documentElement.requestFullscreen;

export default function ExamRoom() {
  const { id } = useParams();
  const nav = useNavigate();

  const [phase, setPhase] = useState("intro");
  const [test, setTest] = useState(null);
  const [deadline, setDeadline] = useState(null);
  const [answers, setAnswers] = useState({});
  const [left, setLeft] = useState(0);
  const [reason, setReason] = useState("");
  const [result, setResult] = useState(null);
  const [confirm, setConfirm] = useState(false);
  const [selectedSlotId, setSelectedSlotId] = useState("");
  const [loadingExam, setLoadingExam] = useState(true);

  useEffect(() => {
    let cancelled = false;

    const loadExam = async () => {
      try {
        const { data } = await api.get("/tests");
        const found = data.find((item) => item.id === id);

        if (!found) {
          throw new Error("Exam not found or not available.");
        }

        if (!cancelled) {
          setTest(found);
          setSelectedSlotId(found.my_submission?.slot_id || "");
        }
      } catch (e) {
        if (!cancelled) {
          toast.error(errMsg(e));
          nav("/student");
        }
      } finally {
        if (!cancelled) setLoadingExam(false);
      }
    };

    loadExam();
    return () => { cancelled = true; };
  }, [id, nav]);

  const active = useRef(false);
  const answersRef = useRef({});
  answersRef.current = answers;

  const exitFs = () => {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
  };

  const violate = useCallback(async (why) => {
    if (!active.current) return;

    active.current = false;
    setReason(why);
    setPhase("cancelled");

    try {
      await api.post(`/tests/${id}/violation`, { reason: why });
    } catch {
      // Exam remains blocked locally.
    }

    exitFs();
  }, [id]);

  const submit = useCallback(async () => {
    if (!active.current) return;

    active.current = false;
    setPhase("submitting");

    try {
      const { data } = await api.post(`/tests/${id}/submit`, {
        answers: answersRef.current
      });

      setResult(data);
      setPhase("done");
    } catch (e) {
      toast.error(errMsg(e));
      setPhase("done");
    }

    exitFs();
  }, [id]);

  useEffect(() => {
    if (phase !== "running") return undefined;

    const onFs = () => {
      if (fsSupported() && !document.fullscreenElement) {
        violate("Left full-screen mode");
      }
    };

    const onVis = () => {
      if (document.hidden) violate("Switched to another tab or app");
    };

    const onBlur = () => violate("Switched to another window or app");

    const block = (label) => (e) => {
      e.preventDefault();
      violate(label);
    };

    const onCopy = block("Copy attempted");
    const onPaste = block("Paste attempted");
    const onCut = block("Cut attempted");
    const onCtx = block("Right-click attempted");

    const onKey = (e) => {
      if (
        (e.ctrlKey || e.metaKey) &&
        ["c", "v", "x", "a", "p", "s", "u"].includes(e.key.toLowerCase())
      ) {
        e.preventDefault();
        violate(`Keyboard shortcut ${e.key.toUpperCase()} attempted`);
      }

      if (e.key === "PrintScreen" || e.key === "F12") {
        violate(`${e.key} pressed`);
      }
    };

    document.addEventListener("fullscreenchange", onFs);
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("blur", onBlur);
    document.addEventListener("copy", onCopy);
    document.addEventListener("paste", onPaste);
    document.addEventListener("cut", onCut);
    document.addEventListener("contextmenu", onCtx);
    document.addEventListener("keydown", onKey);

    return () => {
      document.removeEventListener("fullscreenchange", onFs);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("copy", onCopy);
      document.removeEventListener("paste", onPaste);
      document.removeEventListener("cut", onCut);
      document.removeEventListener("contextmenu", onCtx);
      document.removeEventListener("keydown", onKey);
    };
  }, [phase, violate]);

  useEffect(() => {
    if (phase !== "running" || !deadline) return undefined;

    const t = setInterval(() => {
      const seconds = Math.max(
        0,
        Math.floor((deadline - Date.now()) / 1000)
      );

      setLeft(seconds);

      if (seconds === 0) submit();
    }, 500);

    return () => clearInterval(t);
  }, [phase, deadline, submit]);

  useEffect(() => {
    if (phase !== "running") return undefined;

    const saveTimer = setInterval(async () => {
      if (!active.current) return;

      try {
        await api.post(`/tests/${id}/autosave`, {
          answers: answersRef.current
        });
      } catch (e) {
        console.warn("Exam autosave failed:", errMsg(e));
      }
    }, 5000);

    return () => clearInterval(saveTimer);
  }, [phase, id]);

  const start = async () => {
    try {
      const slots = test?.slots || [];
      if (slots.length && !selectedSlotId) {
        toast.error("Please select an exam slot first.");
        return;
      }

      const existing = test?.my_submission;
      if (existing?.status === "in_progress" && existing.slot_id &&
          existing.slot_id !== selectedSlotId) {
        toast.error("Continue with your originally selected slot.");
        return;
      }

      if (fsSupported()) {
        await document.documentElement.requestFullscreen();
      }

      const { data } = await api.post(
        `/tests/${id}/start`,
        slots.length ? { slot_id: selectedSlotId } : {}
      );

      setTest(data.test);
      setDeadline(new Date(data.submission.deadline).getTime());
      setAnswers(data.submission.answers || {});

      setTimeout(() => {
        active.current = true;
        setPhase("running");
      }, 400);
    } catch (e) {
      toast.error(errMsg(e));
      exitFs();
    }
  };

  const setAnswer = (questionId, value) => {
    setAnswers((previous) => ({
      ...previous,
      [questionId]: value
    }));
  };

  const toggleMultipleOption = (questionId, optionIndex) => {
    setAnswers((previous) => {
      const current = Array.isArray(previous[questionId])
        ? previous[questionId]
        : [];

      const exists = current.some(
        (value) => String(value) === String(optionIndex)
      );

      const updated = exists
        ? current.filter((value) => String(value) !== String(optionIndex))
        : [...current, optionIndex];

      return {
        ...previous,
        [questionId]: updated
      };
    });
  };

  if (phase === "cancelled") {
    return (
      <div
        className="fixed inset-0 z-[200] bg-[#2a0606] flex items-center justify-center p-6"
        role="alertdialog"
        data-testid="exam-cancelled-popup"
      >
        <div className="max-w-lg text-center">
          <ShieldAlert size={72} className="mx-auto text-red-500" />

          <h1 className="font-display text-5xl text-white mt-6">
            Exam cancelled
          </h1>

          <p className="text-red-200 mt-4">
            Rule violation detected:{" "}
            <b data-testid="exam-cancel-reason">{reason}</b>
          </p>

          <p className="text-red-100/80 mt-4 text-sm">
            Your teacher and all staff panels have been alerted, and a warning
            has been sent to your parent's email. Only your teacher can restore
            this exam and give you another chance.
          </p>

          <button
            className="me-btn mt-8"
            onClick={() => nav("/student")}
            data-testid="exam-cancelled-back"
          >
            Back to my panel
          </button>
        </div>
      </div>
    );
  }

  if (phase === "done" || phase === "submitting") {
    return (
      <div
        className="min-h-screen flex items-center justify-center bg-[#0B132B] p-6"
        data-testid="exam-result"
      >
        <div className="text-center">
          {phase === "submitting" ? (
            <Loader2
              className="animate-spin mx-auto text-[#D4AF37]"
              size={40}
            />
          ) : (
            <>
              <h1 className="font-display text-5xl text-[#FFFFF0]">
                Submitted
              </h1>

              {result && (
                <p className="mt-4 text-lg">
                  Auto-marked score:{" "}
                  <b className="text-[#D4AF37]" data-testid="exam-score">
                    {result.score} / {result.total}
                  </b>
                </p>
              )}

              {result?.status === "pending_review" && (
                <p className="text-sm text-[#9AA3B8] mt-2">
                  Descriptive answers will be marked by your teacher.
                </p>
              )}

              <button
                className="me-btn mt-8"
                onClick={() => nav("/student")}
                data-testid="exam-done-back"
              >
                Back to my panel
              </button>
            </>
          )}
        </div>
      </div>
    );
  }

  if (phase === "intro") {
    if (loadingExam || !test) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#0B132B] text-[#FFFFF0]">
          <Loader2 className="animate-spin mr-3" /> Loading exam...
        </div>
      );
    }

    const slots = test.slots || [];
    const existing = test.my_submission;
    const lockedSubmission = existing &&
      ["submitted", "graded", "pending_review", "cancelled"].includes(existing.status);

    return (
      <div
        className="min-h-screen flex items-center justify-center bg-[#0B132B] p-6"
        data-testid="exam-intro"
      >
        <div className="max-w-xl w-full bg-[#1C2541] border border-[#D4AF37]/30 p-8 rounded-md">
          <h1 className="font-display text-4xl text-[#FFFFF0]">
            {test.title || "Proctored online test"}
          </h1>

          {slots.length === 4 && (
            <div className="mt-6">
              <h2 className="text-lg text-[#D4AF37] font-semibold">
                Select your exam slot
              </h2>
              <p className="text-xs text-[#9AA3B8] mt-1">
                Choose one slot. You must start within its scheduled time.
              </p>

              <div className="mt-4 space-y-3">
                {slots.map((slot, index) => {
                  const now = Date.now();
                  const startAt = new Date(slot.start_at).getTime();
                  const endAt = new Date(slot.end_at).getTime();
                  const available = Number.isFinite(startAt) &&
                    Number.isFinite(endAt) && now >= startAt && now < endAt;
                  const original = existing?.slot_id === slot.id;
                  const disabled = !available ||
                    (existing?.slot_id && !original);

                  return (
                    <label
                      key={slot.id || index}
                      className={`block rounded-md border p-4 ${
                        selectedSlotId === slot.id
                          ? "border-[#D4AF37] bg-[#D4AF37]/10"
                          : "border-[#2a3558]"
                      } ${disabled ? "opacity-50" : "cursor-pointer"}`}
                    >
                      <div className="flex items-center gap-3">
                        <input
                          type="radio"
                          name="exam-slot"
                          value={slot.id}
                          checked={selectedSlotId === slot.id}
                          disabled={disabled}
                          onChange={() => setSelectedSlotId(slot.id)}
                        />
                        <div className="flex-1">
                          <p className="text-[#FFFFF0] font-semibold">
                            {slot.label || `Slot ${index + 1}`}
                          </p>
                          <p className="text-xs text-[#9AA3B8] mt-1">
                            {new Date(slot.start_at).toLocaleString("en-IN")}
                            {" — "}
                            {new Date(slot.end_at).toLocaleString("en-IN")}
                          </p>
                        </div>
                        <span className="text-xs text-[#D4AF37]">
                          {original && existing.status === "in_progress"
                            ? "Your slot"
                            : available ? "Available now"
                            : now < startAt ? "Not started"
                            : "Closed"}
                        </span>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          {lockedSubmission && (
            <p className="text-red-300 text-sm mt-5">
              {existing.status === "cancelled"
                ? "This exam was cancelled. Contact your teacher."
                : "You have already submitted this exam."}
            </p>
          )}

          <ul className="mt-6 space-y-2 text-sm list-disc pl-5 text-[#E8E6DA]">
            <li>The test runs in full-screen mode. Leaving full-screen cancels the exam.</li>
            <li>Switching to another tab, window, app or AI tool cancels the exam.</li>
            <li>Copy, paste, cut, right-click and shortcuts are not allowed.</li>
            <li>On cancellation, your teacher, staff and parents are alerted. Only a teacher can restore it.</li>
            <li>The test is submitted automatically when time runs out.</li>
          </ul>

          <div className="flex gap-3 mt-8">
            <button
              className="me-btn"
              onClick={start}
              disabled={lockedSubmission}
              data-testid="exam-start-btn"
            >
              <Maximize size={16} />
              {existing?.status === "in_progress"
                ? "Resume exam in full-screen"
                : "I agree — start in full-screen"}
            </button>

            <button
              className="me-btn me-btn-ghost"
              onClick={() => nav("/student")}
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    );
  }

  const mm = String(Math.floor(left / 60)).padStart(2, "0");
  const ss = String(left % 60).padStart(2, "0");

  return (
    <div
      className="min-h-screen bg-[#0B132B] select-none"
      data-testid="exam-running"
    >
      <header className="sticky top-0 z-10 bg-[#1C2541] border-b border-[#2a3558] px-6 py-4 flex justify-between items-center">
        <p className="font-display text-2xl text-[#FFFFF0]">
          {test.title}
        </p>

        <p
          className={`font-mono-me text-2xl flex items-center gap-2 ${
            left < 60 ? "text-red-400" : "text-[#D4AF37]"
          }`}
          data-testid="exam-timer"
        >
          <Clock size={20} /> {mm}:{ss}
        </p>
      </header>

      <div className="max-w-3xl mx-auto p-6 space-y-6">
        {test.description && (
          <p className="text-sm text-[#9AA3B8]">{test.description}</p>
        )}

        {test.questions.map((q, i) => {
          const type = q.type || "mcq";
          const options = Array.isArray(q.options) ? q.options : [];
          const selected = Array.isArray(answers[q.id])
            ? answers[q.id]
            : [];

          return (
            <div
              key={q.id}
              className="bg-[#1C2541] border border-[#2a3558] rounded-md p-6"
              data-testid={`exam-question-${i}`}
            >
              <p className="text-xs text-[#D4AF37] uppercase tracking-wider">
                Question {i + 1} · {q.marks} mark{q.marks !== 1 && "s"}
              </p>

              <div className="mt-2 whitespace-pre-wrap text-[#FFFFF0]">
                <MathText text={q.text} />
              </div>

              {(type === "mcq" || type === "singleCorrect") && (
                <div className="mt-4 space-y-2">
                  {options.map((option, j) => (
                    <label
                      key={j}
                      className={`flex gap-3 p-3 rounded-sm border cursor-pointer ${
                        String(answers[q.id]) === String(j)
                          ? "border-[#D4AF37] bg-[#D4AF37]/10"
                          : "border-[#2a3558]"
                      }`}
                    >
                      <input
                        type="radio"
                        name={q.id}
                        checked={String(answers[q.id]) === String(j)}
                        onChange={() => setAnswer(q.id, j)}
                        data-testid={`exam-q${i}-opt${j}`}
                      />

                      <span>
                        <b>{String.fromCharCode(65 + j)}.</b> <MathText text={option} />
                      </span>
                    </label>
                  ))}
                </div>
              )}

              {type === "multipleCorrect" && (
                <div className="mt-4 space-y-2">
                  <p className="text-xs text-[#D4AF37] mb-2">
                    Select all correct options.
                  </p>

                  {options.map((option, j) => {
                    const checked = selected.some(
                      (value) => String(value) === String(j)
                    );

                    return (
                      <label
                        key={j}
                        className={`flex gap-3 p-3 rounded-sm border cursor-pointer ${
                          checked
                            ? "border-[#D4AF37] bg-[#D4AF37]/10"
                            : "border-[#2a3558]"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleMultipleOption(q.id, j)}
                          data-testid={`exam-q${i}-opt${j}`}
                        />

                        <div className="min-w-0">
                          <b>{String.fromCharCode(65 + j)}.</b>{" "}
                          <MathText text={option} />
                        </div>
                      </label>
                    );
                  })}
                </div>
              )}

              {type === "numerical" && (
                <div className="mt-4">
                  <label className="block text-sm text-[#D4AF37] mb-2">
                    Enter your numerical answer
                  </label>

                  <input
                    type="number"
                    step="any"
                    inputMode="decimal"
                    className="w-full bg-[#0B132B] border border-[#2a3558] p-3 rounded-sm text-[#FFFFF0]"
                    value={answers[q.id] ?? ""}
                    onChange={(e) => setAnswer(q.id, e.target.value)}
                    placeholder="Enter answer"
                    data-testid={`exam-q${i}-numerical`}
                  />
                </div>
              )}

              {type === "descriptive" && (
                <textarea
                  className="mt-4 w-full bg-[#0B132B] border border-[#2a3558] p-3 rounded-sm text-[#FFFFF0]"
                  rows={6}
                  value={answers[q.id] ?? ""}
                  onChange={(e) => setAnswer(q.id, e.target.value)}
                  placeholder="Write your answer here..."
                  data-testid={`exam-q${i}-text`}
                />
              )}

              {![
                "mcq",
                "singleCorrect",
                "multipleCorrect",
                "numerical",
                "descriptive"
              ].includes(type) && (
                <p className="mt-4 text-sm text-red-300">
                  Unsupported question type: {type}
                </p>
              )}
            </div>
          );
        })}

        {confirm ? (
          <div className="flex gap-3 items-center">
            <span className="text-sm">
              Submit now? You cannot change answers after.
            </span>

            <button
              className="me-btn"
              onClick={submit}
              data-testid="exam-confirm-submit"
            >
              Yes, submit
            </button>

            <button
              className="me-btn me-btn-ghost"
              onClick={() => setConfirm(false)}
            >
              No
            </button>
          </div>
        ) : (
          <button
            className="me-btn"
            onClick={() => setConfirm(true)}
            data-testid="exam-submit-btn"
          >
            Submit test
          </button>
        )}
      </div>
    </div>
  );
}
