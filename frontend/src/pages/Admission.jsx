import { useEffect, useState } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { toast } from "sonner";
import { Check, Upload, MessageCircle, Loader2, FileText, X } from "lucide-react";
import { api, errMsg, uploadFile } from "../lib/api";

const STEPS = ["Student", "Parent / Guardian", "Academic", "Course & Address", "Documents & Review"];
const FIELDS = [
  [["full_name", "Student full name"], ["dob", "Date of birth", "date"], ["gender", "Gender", "select", ["Male", "Female", "Other"]], ["phone", "Phone number", "tel"], ["email", "Email", "email"]],
  [["parent_name", "Parent / guardian name"], ["parent_phone", "Parent phone", "tel"], ["parent_email", "Parent email (optional)", "email", null, true]],
  [["school", "School name"], ["class_level", "Class", "select", ["Class VIII", "Class IX", "Class X", "Class XI", "Class XII"]], ["board", "Board", "select", ["CBSE", "TBSE", "ICSE", "ISC", "Other"]], ["academic_info", "Academic information (last exam marks, goals)", "textarea", null, true]],
  [["course_id", "Selected course", "course"], ["address", "Full address", "textarea"]],
];
const inputCls = "w-full bg-white border border-slate-300 focus:border-[#115e3b] outline-none px-4 py-3 rounded-lg text-slate-900 transition-colors";

function Field({ f, form, set, courses }) {
  const [key, label, type = "text", opts, optional] = f;
  const common = { id: key, value: form[key] || "", onChange: (e) => set(key, e.target.value), className: inputCls, "data-testid": `admission-${key}`, required: !optional };
  return (
    <label className="block" htmlFor={key}>
      <span className="text-xs uppercase tracking-widest text-[#9AA3B8]">{label}{!optional && " *"}</span>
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
    <div className="text-center py-10" data-testid="admission-success">
      <div className="w-16 h-16 mx-auto rounded-full bg-[#D4AF37] flex items-center justify-center"><Check className="text-[#0B132B]" /></div>
      <h2 className="font-display text-4xl mt-8 text-[#FFFFF0]">Application submitted</h2>
      <p className="mt-4 text-[#9AA3B8]">Your application ID is</p>
      <p className="font-mono-me text-2xl text-[#D4AF37] mt-1" data-testid="admission-app-id">{res.application_id}</p>
      {res.student_id && res.temp_password && (
        <div className="mt-6 max-w-md mx-auto bg-[#0B132B] border border-[#D4AF37]/40 rounded-md p-5 text-left space-y-2" data-testid="admission-credentials">
          <p className="text-xs uppercase tracking-widest text-[#D4AF37]">Your Student Login Credentials</p>
          <p className="text-sm text-[#E8E6DA]">Student ID: <b className="font-mono-me text-[#D4AF37]" data-testid="admission-student-id">{res.student_id}</b></p>
          <p className="text-sm text-[#E8E6DA]">Temporary Password: <b className="font-mono-me text-[#D4AF37]" data-testid="admission-temp-password">{res.temp_password}</b></p>
          <p className="text-xs text-[#9AA3B8] pt-1">Save these credentials now. You can log in immediately to view your application status. You will be asked to change the temporary password on your first login.</p>
          <button type="button" onClick={copy} className="mt-2 text-xs text-[#D4AF37] underline">Copy credentials</button>
        </div>
      )}
      <p className="mt-5 text-sm text-amber-300">Status: Pending Review — Your application is under review. Please wait for administrator approval to unlock study materials and exams.</p>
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
    if (missing.length) { toast.error(`Please fill: ${missing.map((m) => m[1]).join(", ")}`); return false; }
    if (step === 0 && !/^\S+@\S+\.\S+$/.test(form.email || "")) { toast.error("Enter a valid email"); return false; }
    if (step === 0 && (form.phone || "").replace(/\D/g, "").length < 10) { toast.error("Phone must have 10 digits"); return false; }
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
    setBusy(true);
    try { const { data } = await api.post("/applications", { ...form, documents: docs }); setRes(data); }
    catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };

  return (
    <section className="pt-36 pb-24 min-h-screen bg-[#f3efe6]">
      <div className="max-w-3xl mx-auto px-6">
        <p className="uppercase tracking-[0.28em] text-xs font-semibold text-[#9a6e10]">Online Admission {new Date().getFullYear()}</p>
        <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl mt-3 text-[#0f291e] font-bold">Apply to Math Empire</h1>
        <div className="mt-8 bg-white border border-[#d8d0bf] shadow-sm p-6 md:p-10 rounded-2xl">
          {res ? <Done res={res} /> : (
            <>
              <ol className="flex gap-2 mb-10" data-testid="admission-stepper">
                {STEPS.map((s, i) => (
                  <li key={s} className="flex-1">
                    <div className={`h-1 rounded ${i <= step ? "bg-[#D4AF37]" : "bg-[#2a3558]"}`} />
                    <p className={`text-[10px] md:text-xs mt-2 uppercase tracking-wider ${i === step ? "text-[#D4AF37]" : "text-[#9AA3B8]"}`}>{i + 1}. <span className="hidden md:inline">{s}</span></p>
                  </li>
                ))}
              </ol>
              {step < 4 ? (
                <div className="grid md:grid-cols-2 gap-6">{FIELDS[step].map((f) => <div key={f[0]} className={f[2] === "textarea" ? "md:col-span-2" : ""}><Field f={f} form={form} set={set} courses={courses} /></div>)}</div>
              ) : (
                <div className="space-y-6">
                  <div>
                    <p className="text-xs uppercase tracking-widest text-[#9AA3B8]">Required documents (photo, marksheet, ID — JPG/PNG/PDF, max 10MB)</p>
                    <label className="mt-3 flex items-center gap-3 border border-dashed border-[#D4AF37]/40 p-5 cursor-pointer hover:bg-[#D4AF37]/5" data-testid="admission-doc-upload">
                      {busy ? <Loader2 className="animate-spin" size={18} /> : <Upload size={18} className="text-[#D4AF37]" />} Upload a document
                      <input type="file" accept="image/*,application/pdf" className="hidden" onChange={onUpload} />
                    </label>
                    {docs.map((d, i) => (
                      <p key={d.id} className="flex items-center gap-2 text-sm mt-2"><FileText size={14} /> {d.name}
                        <button onClick={() => setDocs(docs.filter((_, j) => j !== i))} aria-label="Remove document"><X size={14} /></button></p>
                    ))}
                  </div>
                  <div className="grid sm:grid-cols-2 gap-x-8 gap-y-2 text-sm border-t border-[#2a3558] pt-6" data-testid="admission-review">
                    {FIELDS.flat().map(([k, l]) => (
                      <p key={k}><span className="text-[#9AA3B8]">{l}: </span>{k === "course_id" ? courses.find((c) => c.id === form[k])?.title : form[k] || "—"}</p>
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
