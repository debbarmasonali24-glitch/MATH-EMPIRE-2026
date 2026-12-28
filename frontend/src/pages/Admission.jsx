import { useEffect, useState } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { toast } from "sonner";
import { Check, Upload, MessageCircle, Loader2, FileText, X, School, AlertCircle } from "lucide-react";
import { api, errMsg, uploadFile } from "../lib/api";
import { matchAgartalaSchools } from "../data/agartalaSchools";

const STEPS = ["Student", "Parent / Guardian", "Academic", "Course & Address", "Documents & Review"];
const FIELDS = [
  [["full_name", "Student full name"], ["dob", "Date of birth", "date"], ["gender", "Gender", "select", ["Male", "Female", "Other"]], ["phone", "Phone number", "tel"], ["email", "Email", "email"]],
  [["parent_name", "Parent / guardian full name (Compulsory)"], ["parent_phone", "Parent phone", "tel"], ["parent_email", "Parent email (optional)", "email", null, true]],
  [["school", "School name (Agartala short form or full name)"], ["class_level", "Class", "select", ["Class VIII", "Class IX", "Class X", "Class XI", "Class XII"]], ["board", "Board", "select", ["CBSE", "TBSE", "ICSE", "ISC", "Other"]], ["academic_info", "Academic information (last exam marks, goals)", "textarea", null, true]],
  [["course_id", "Selected course", "course"], ["address", "Full address", "textarea"]],
];
const inputCls = "w-full bg-white border border-slate-300 focus:border-[#0f9d8a] focus:ring-2 focus:ring-[#0f9d8a]/15 outline-none px-4 py-3 rounded-xl text-slate-900 text-sm transition-all";

function AgartalaSchoolField({ value, onChange, onPickBoard }) {
  const [openList, setOpenList] = useState(false);
  const [autoMatchedFrom, setAutoMatchedFrom] = useState("");
  const { matches, exactShortMatches } = matchAgartalaSchools(value);

  const pickSchool = (s, viaShort = "") => {
    onChange(s.name);
    setAutoMatchedFrom(viaShort);
    setOpenList(false);
    if (onPickBoard && s.board) {
      const firstBoard = s.board.split("/")[0].trim();
      if (["CBSE", "TBSE", "ICSE", "ISC"].includes(firstBoard)) {
        onPickBoard(firstBoard);
      }
    }
  };

  const handleInput = (val) => {
    setAutoMatchedFrom("");
    onChange(val);
    const clean = val.trim().toUpperCase().replace(/[^A-Z0-9 ]/g, "");
    const { exactShortMatches: exacts, matches: list } = matchAgartalaSchools(val);
    // Automatic completion when short form uniquely identifies 1 Agartala school;
    // If multiple schools share similar short form (e.g., KV, BVM, ST, HS), keep dropdown open so student chooses.
    if (clean.length >= 2 && exacts.length === 1 && list.length === 1) {
      pickSchool(exacts[0], clean);
      toast.success(`School matched: ${exacts[0].name}`);
      return;
    }
    setOpenList(val.trim().length >= 2 && list.length > 0);
  };

  return (
    <div className="relative">
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <School size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            id="school"
            data-testid="admission-school"
            className={`${inputCls} pl-10`}
            placeholder="Type short form (e.g. HCS, DBS, KV, UKA, BTVM, DPS) or school name…"
            value={value || ""}
            onFocus={() => setOpenList(matches.length > 0)}
            onChange={(e) => handleInput(e.target.value)}
            required
          />
        </div>
        {autoMatchedFrom && (
          <button
            type="button"
            onClick={() => { onChange(""); setAutoMatchedFrom(""); }}
            className="text-xs px-3 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold shrink-0"
          >
            Change
          </button>
        )}
      </div>

      {autoMatchedFrom && (
        <p className="mt-1.5 text-xs font-semibold text-emerald-700">
          ✓ Auto-filled from short form “{autoMatchedFrom}”
        </p>
      )}

      {!autoMatchedFrom && exactShortMatches.length > 1 && (
        <p className="mt-1.5 text-xs font-semibold text-amber-800">
          Multiple schools share similar short form “{value.trim().toUpperCase()}” — please choose your school below:
        </p>
      )}

      {openList && matches.length > 0 && (
        <div
          className="absolute z-30 left-0 right-0 mt-1.5 max-h-60 overflow-y-auto bg-white border border-slate-300 rounded-2xl shadow-xl divide-y divide-slate-100"
          data-testid="school-suggestions"
        >
          <div className="px-3.5 py-2 bg-[#f8fafc] text-[11px] font-bold uppercase tracking-wider text-slate-500 sticky top-0">
            {matches.length > 1
              ? `Similar matches (${matches.length}) — Tap to choose your school`
              : "Tap to confirm your school"}
          </div>
          {matches.map((s) => (
            <button
              key={s.name}
              type="button"
              onClick={() => pickSchool(s)}
              className="w-full text-left px-3.5 py-2.5 hover:bg-teal-50 flex items-center justify-between gap-3 transition-colors"
            >
              <div>
                <p className="text-sm font-semibold text-slate-900">{s.name}</p>
                <p className="text-[11px] text-slate-500">{s.board} · {s.area}</p>
              </div>
              <span className="shrink-0 text-[10px] font-mono-me font-bold px-2 py-0.5 rounded-md bg-violet-50 text-violet-700 border border-violet-200">
                {s.short[0]}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Field({ f, form, set, courses }) {
  const [key, label, type = "text", opts, optional] = f;
  if (key === "school") {
    return (
      <label className="block" htmlFor={key}>
        <span className="text-xs font-bold uppercase tracking-wider text-slate-600">{label} *</span>
        <div className="mt-2">
          <AgartalaSchoolField
            value={form.school}
            onChange={(v) => set("school", v)}
            onPickBoard={(b) => !form.board && set("board", b)}
          />
        </div>
      </label>
    );
  }
  const common = { id: key, value: form[key] || "", onChange: (e) => set(key, e.target.value), className: inputCls, "data-testid": `admission-${key}`, required: !optional };
  return (
    <label className="block" htmlFor={key}>
      <span className="text-xs font-bold uppercase tracking-wider text-slate-600">{label}{!optional && " *"}</span>
      <div className="mt-2">
        {type === "textarea" ? <textarea rows={3} {...common} /> : type === "select" ? (
          <select {...common}><option value="">Select…</option>{opts.map((o) => <option key={o}>{o}</option>)}</select>
        ) : type === "course" ? (
          <select {...common}><option value="">Select a course…</option>{courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</select>
        ) : <input type={type} {...common} />}
      </div>
    </label>
  );
}

function Done({ res }) {
  const copy = () => {
    navigator.clipboard.writeText(
      `Application ID: ${res.application_id}\nStudent ID: ${res.student_id || ""}\nTemporary Password: ${res.temp_password || ""}`
    );
    toast.success("Login credentials copied");
  };
  return (
    <div className="text-center py-8" data-testid="admission-success">
      <div className="w-16 h-16 mx-auto rounded-full bg-emerald-600 flex items-center justify-center shadow-md"><Check className="text-white" /></div>
      <h2 className="font-display text-3xl sm:text-4xl font-bold mt-6 text-[#0f291e]">Application submitted</h2>
      <p className="mt-3 text-slate-600 text-sm">Your application ID is</p>
      <p className="font-mono-me text-2xl font-bold text-[#0f9d8a] mt-1" data-testid="admission-app-id">{res.application_id}</p>
      {res.student_id && res.temp_password && (
        <div className="mt-6 max-w-md mx-auto bg-[#f8fafc] border border-slate-200 rounded-2xl p-5 text-left space-y-2 shadow-2xs" data-testid="admission-credentials">
          <p className="text-xs font-bold uppercase tracking-widest text-[#5b47e0]">Your Student Login Credentials</p>
          <p className="text-sm text-slate-800">Student ID: <b className="font-mono-me text-[#0f291e]" data-testid="admission-student-id">{res.student_id}</b></p>
          <p className="text-sm text-slate-800">Temporary Password: <b className="font-mono-me text-[#0f291e]" data-testid="admission-temp-password">{res.temp_password}</b></p>
          <p className="text-xs text-slate-600 pt-1">Save these credentials now. You can log in immediately to view your application status. You will be asked to change the temporary password on your first login.</p>
          <button type="button" onClick={copy} className="mt-2 text-xs font-semibold text-[#5b47e0] underline">Copy credentials</button>
        </div>
      )}
      <div className="mt-5 max-w-lg mx-auto rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-950">
        Status: Pending Review — Your application is under review. Please wait for administrator approval to unlock study materials and exams.
      </div>
      <div className="flex flex-wrap gap-3 justify-center mt-8">
        <Link to="/login" className="me-btn" data-testid="admission-login-btn">Login to Student Portal</Link>
        <a href={res.whatsapp_url} target="_blank" rel="noreferrer" className="me-btn me-btn-ghost" data-testid="admission-whatsapp-btn"><MessageCircle size={16} /> Inform teacher on WhatsApp</a>
        <Link to="/" className="me-btn me-btn-ghost">Back to Home</Link>
      </div>
    </div>
  );
}

export default function Admission() {
  const [params] = useSearchParams();
  const [step, setStep] = useState(0);
  const [form, setForm] = useState({ course_id: params.get("course") || "" });
  const [docs, setDocs] = useState([]);
  const [courses, setCourses] = useState([]);
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState(null);
  useEffect(() => {
    document.title = "Student Admission | Math Empire";
    api.get("/content/courses").then((r) => setCourses(r.data)).catch(() => {});
  }, []);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const validStep = () => {
    const missing = (FIELDS[step] || []).filter((f) => !f[4] && !String(form[f[0]] || "").trim());
    if (missing.length) {
      toast.error(`Compulsory field missing: ${missing.map((m) => m[1].replace(" (Compulsory)", "")).join(", ")}`);
      return false;
    }
    if (step === 0 && !/^\S+@\S+\.\S+$/.test(form.email || "")) { toast.error("Enter a valid email"); return false; }
    if (step === 0 && (form.phone || "").replace(/\D/g, "").length < 10) { toast.error("Phone must have 10 digits"); return false; }
    if (step === 1 && !String(form.parent_name || "").trim()) {
      toast.error("Parent / Guardian Name is compulsory. Form cannot proceed without it.");
      return false;
    }
    if (step === 1 && (form.parent_phone || "").replace(/\D/g, "").length < 10) {
      toast.error("Parent Phone must have 10 digits");
      return false;
    }
    return true;
  };
  const onUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try { const d = await uploadFile(file, { publicApplicant: true }); setDocs((x) => [...x, d]); toast.success("Document uploaded"); }
    catch (er) { toast.error(errMsg(er)); } finally { setBusy(false); e.target.value = ""; }
  };
  const submit = async () => {
    if (!String(form.parent_name || "").trim()) {
      toast.error("Parent / Guardian Name is compulsory! Please fill Parent Name to submit.");
      setStep(1);
      return;
    }
    if (!String(form.parent_phone || "").trim()) {
      toast.error("Parent phone is compulsory!");
      setStep(1);
      return;
    }
    setBusy(true);
    try { const { data } = await api.post("/applications", { ...form, documents: docs }); setRes(data); }
    catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };

  return (
    <section className="pt-36 pb-24 min-h-screen bg-[#f3efe6]">
      <div className="max-w-3xl mx-auto px-6">
        <p className="uppercase tracking-[0.28em] text-xs font-semibold text-[#9a6e10]">Online Admission {new Date().getFullYear()}</p>
        <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl mt-3 text-[#0f291e] font-bold">Apply to Math Empire</h1>
        <div className="mt-8 bg-white border border-[#d8d0bf] shadow-sm p-6 md:p-10 rounded-2xl text-slate-900">
          {res ? <Done res={res} /> : (
            <>
              <ol className="flex gap-2 mb-10" data-testid="admission-stepper">
                {STEPS.map((s, i) => (
                  <li key={s} className="flex-1">
                    <div className={`h-1.5 rounded-full ${i <= step ? "bg-[#0f9d8a]" : "bg-slate-200"}`} />
                    <p className={`text-[10px] md:text-xs mt-2 font-semibold uppercase tracking-wider ${i === step ? "text-[#0f9d8a]" : "text-slate-400"}`}>{i + 1}. <span className="hidden md:inline">{s}</span></p>
                  </li>
                ))}
              </ol>

              {step === 1 && (
                <div className="mb-6 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-semibold text-amber-950 flex items-center gap-2">
                  <AlertCircle size={15} className="text-amber-700 shrink-0" />
                  Parent / Guardian Name &amp; Phone are compulsory to submit this admission application.
                </div>
              )}

              {step < 4 ? (
                <div className="grid md:grid-cols-2 gap-6">{FIELDS[step].map((f) => <div key={f[0]} className={f[2] === "textarea" || f[0] === "school" ? "md:col-span-2" : ""}><Field f={f} form={form} set={set} courses={courses} /></div>)}</div>
              ) : (
                <div className="space-y-6">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-widest text-slate-500">Required documents (photo, marksheet, ID — JPG/PNG/PDF, max 10MB)</p>
                    <label className="mt-3 flex items-center gap-3 rounded-xl border border-dashed border-[#0f9d8a]/50 bg-[#f8fafc] p-5 cursor-pointer hover:bg-teal-50/40 text-sm font-medium text-slate-700" data-testid="admission-doc-upload">
                      {busy ? <Loader2 className="animate-spin" size={18} /> : <Upload size={18} className="text-[#0f9d8a]" />} Upload a document
                      <input type="file" accept="image/*,application/pdf" className="hidden" onChange={onUpload} />
                    </label>
                    {docs.map((d, i) => (
                      <p key={d.id} className="flex items-center gap-2 text-sm text-slate-800 mt-2"><FileText size={14} /> {d.name}
                        <button onClick={() => setDocs(docs.filter((_, j) => j !== i))} aria-label="Remove document" className="text-red-600"><X size={14} /></button></p>
                    ))}
                  </div>
                  <div className="grid sm:grid-cols-2 gap-x-8 gap-y-2.5 text-sm border-t border-slate-200 pt-6" data-testid="admission-review">
                    {FIELDS.flat().map(([k, l]) => (
                      <p key={k} className="text-slate-900"><span className="text-slate-500">{l}: </span><span className="font-semibold">{k === "course_id" ? courses.find((c) => c.id === form[k])?.title : form[k] || "—"}</span></p>
                    ))}
                  </div>
                </div>
              )}
              <div className="flex justify-between mt-10">
                <button className="me-btn me-btn-ghost" disabled={step === 0} onClick={() => setStep(step - 1)} data-testid="admission-back-btn">Back</button>
                {step < 4 ? (
                  <button className="me-btn" onClick={() => validStep() && setStep(step + 1)} data-testid="admission-next-btn">Continue</button>
                ) : (
                  <button className="me-btn" disabled={busy} onClick={submit} data-testid="admission-submit-btn">{busy && <Loader2 className="animate-spin" size={16} />} Submit application</button>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
