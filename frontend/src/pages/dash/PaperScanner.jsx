import { useEffect, useState } from "react";
import { Camera, Upload, Send, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { api, errMsg } from "../../lib/api";
import { PageTitle, Panel, inp, btn, btnGhost } from "../../components/dash/ui";

export default function PaperScanner() {
  const [courses, setCourses] = useState([]);
  const [kind, setKind] = useState("questionPapers"); // questionPapers | materials
  const [courseId, setCourseId] = useState("");
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("Mathematics");
  const [classLevel, setClassLevel] = useState("");
  const [examDate, setExamDate] = useState(new Date().toISOString().slice(0, 16));
  const [description, setDescription] = useState("");
  const [fileUrl, setFileUrl] = useState("");
  const [fileName, setFileName] = useState("");
  const [uploading, setUploading] = useState(false);
  const [publishing, setPublishing] = useState(false);

  useEffect(() => {
    api.get("/content/courses").then((r) => {
      const list = r.data || [];
      setCourses(list);
      if (list[0]) setCourseId(list[0].id);
    }).catch(() => {});
  }, []);

  const uploadScan = async (file) => {
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const { data } = await api.post("/files/upload?private=true", fd);
      setFileUrl(data.url);
      setFileName(file.name);
      toast.success("Scanned photo / PDF uploaded to cloud!");
    } catch (er) {
      toast.error(errMsg(er));
    } finally {
      setUploading(false);
    }
  };

  const publish = async (e) => {
    e.preventDefault();
    if (!title.trim()) return toast.error("Enter a title.");
    if (!fileUrl) return toast.error("Scan/click a photo or upload a file first.");
    setPublishing(true);
    try {
      const courseObj = courses.find((c) => c.id === courseId);
      await api.post(`/content/${kind}`, {
        title: title.trim(),
        subject: subject.trim(),
        class_level: classLevel || courseObj?.class_level || "",
        course_id: courseId,
        year: examDate ? examDate.slice(0, 4) : String(new Date().getFullYear()),
        description: `${description ? description + " · " : ""}Published: ${examDate.replace("T", " ")}`,
        file: fileUrl,
      });
      toast.success(`Published directly to ${courseObj?.title || "students"}!`);
      setTitle("");
      setDescription("");
      setFileUrl("");
      setFileName("");
    } catch (er) {
      toast.error(errMsg(er));
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="space-y-6" data-testid="paper-scanner-page">
      <PageTitle
        title="Question Paper & Notes Scanner"
        sub="Click a photo directly with your camera or upload a PDF, choose class & date/time, and publish straight to students."
      />

      <Panel className="p-6 max-w-2xl">
        <form onSubmit={publish} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            {[
              ["questionPapers", "Question Paper"],
              ["materials", "Study Notes / Material"],
            ].map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setKind(k)}
                className={`py-2.5 rounded-lg text-sm font-semibold border ${
                  kind === k ? "bg-[#0f766e] text-white border-[#0f766e]" : "bg-white text-slate-700 border-slate-300"
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-3">
            <label className={`${btn} cursor-pointer ${uploading ? "opacity-60 pointer-events-none" : ""}`}>
              <Camera size={16} /> {uploading ? "Uploading…" : "Click Photo / Scan"}
              <input
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => { uploadScan(e.target.files?.[0]); e.target.value = ""; }}
              />
            </label>
            <label className={`${btnGhost} cursor-pointer ${uploading ? "opacity-60 pointer-events-none" : ""}`}>
              <Upload size={16} /> Upload Image / PDF
              <input
                type="file"
                accept="image/*,application/pdf"
                className="hidden"
                onChange={(e) => { uploadScan(e.target.files?.[0]); e.target.value = ""; }}
              />
            </label>
          </div>

          {fileUrl && (
            <div className="flex items-center gap-2 text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 font-semibold">
              <CheckCircle2 size={15} /> Ready to publish: {fileName || "Uploaded file"}
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-3">
            <label className="text-xs font-medium text-slate-600">
              Course / Class
              <select className={`${inp} mt-1`} value={courseId} onChange={(e) => setCourseId(e.target.value)}>
                <option value="">All Courses</option>
                {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
              </select>
            </label>
            <label className="text-xs font-medium text-slate-600">
              Date &amp; Time
              <input type="datetime-local" className={`${inp} mt-1`} value={examDate} onChange={(e) => setExamDate(e.target.value)} />
            </label>
            <label className="text-xs font-medium text-slate-600">
              Title *
              <input className={`${inp} mt-1`} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g., Unit Test 3 — Calculus" required />
            </label>
            <label className="text-xs font-medium text-slate-600">
              Subject
              <input className={`${inp} mt-1`} value={subject} onChange={(e) => setSubject(e.target.value)} />
            </label>
            <label className="text-xs font-medium text-slate-600">
              Class Level (optional)
              <input className={`${inp} mt-1`} value={classLevel} onChange={(e) => setClassLevel(e.target.value)} placeholder="Class 12 / JEE" />
            </label>
          </div>

          <label className="block text-xs font-medium text-slate-600">
            Instructions / Notes
            <textarea rows={2} className={`${inp} mt-1`} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Time allowed, chapters covered…" />
          </label>

          <button type="submit" disabled={publishing || uploading} className={`${btn} w-full justify-center`}>
            <Send size={15} /> {publishing ? "Publishing…" : "Publish Directly to Students"}
          </button>
        </form>
      </Panel>
    </div>
  );
}
