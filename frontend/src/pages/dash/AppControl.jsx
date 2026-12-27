import { useEffect, useState, useCallback } from "react";
import { Smartphone, Trophy, Sparkles, Plus, Trash2, Save, RefreshCw, Download } from "lucide-react";
import { toast } from "sonner";
import { api, errMsg, fileUrl } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { PageTitle, Panel, Loading, Empty, inp, btn, btnGhost } from "../../components/dash/ui";
import { RankCard } from "../../components/site/ScorecardSection";

export function ScorecardsAdmin() {
  const [courses, setCourses] = useState([]);
  const [entries, setEntries] = useState(null);
  const [form, setForm] = useState({
    course_id: "",
    rank: 1,
    student_id: "",
    student_name: "",
    student_code: "",
    photo: "",
    exam_title: "Overall Performance",
    score: 95,
    total: 100,
    remarks: "",
    published: true,
  });
  const [matches, setMatches] = useState([]);
  const [showMatches, setShowMatches] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    Promise.all([api.get("/content/courses"), api.get("/scorecards/admin")])
      .then(([c, s]) => {
        const list = c.data || [];
        setCourses(list);
        setEntries(s.data || []);
        setForm((f) => (f.course_id ? f : { ...f, course_id: list[0]?.id || "" }));
      })
      .catch((e) => {
        toast.error(errMsg(e));
        setEntries([]);
      });
  }, []);

  useEffect(() => { load(); }, [load]);

  const searchStudents = useCallback(async (q) => {
    const term = (q || "").trim();
    if (term.length < 1) {
      setMatches([]);
      return;
    }
    try {
      const { data } = await api.get(`/students/lookup?q=${encodeURIComponent(term)}`);
      const list = data || [];
      setMatches(list);
      setShowMatches(list.length > 0);
      // Auto-link exact match by Student ID or full Name so photo attaches immediately
      const exact = list.find(
        (s) =>
          (s.student_id && s.student_id.toLowerCase() === term.toLowerCase()) ||
          (s.name && s.name.toLowerCase() === term.toLowerCase())
      );
      if (exact) {
        setForm((f) => ({
          ...f,
          student_id: exact.id,
          student_code: exact.student_id || f.student_code,
          photo: exact.photo || f.photo,
        }));
      }
    } catch {
      setMatches([]);
    }
  }, []);

  const pickStudent = (stu) => {
    setForm((f) => ({
      ...f,
      student_id: stu.id,
      student_name: stu.name,
      student_code: stu.student_id || "",
      photo: stu.photo || "",
      course_id: stu.course_id || f.course_id,
    }));
    setShowMatches(false);
    setMatches([]);
  };

  const save = async (e) => {
    e.preventDefault();
    if (!form.course_id || !form.student_name.trim()) {
      toast.error("Select a course and enter student name.");
      return;
    }
    setBusy(true);
    try {
      await api.post("/scorecards", {
        ...form,
        rank: Number(form.rank),
        score: Number(form.score),
        total: Number(form.total),
      });
      toast.success("Scorecard entry added with student face photo!");
      setForm((f) => ({ ...f, student_id: "", student_name: "", student_code: "", photo: "", remarks: "" }));
      load();
    } catch (er) {
      toast.error(errMsg(er));
    } finally {
      setBusy(false);
    }
  };

  const autoGenerate = async (courseId) => {
    if (!courseId) return;
    setBusy(true);
    try {
      const { data } = await api.post(`/scorecards/auto-generate/${courseId}`);
      toast.success(`Auto-ranked ${data.entries.length} topper(s) from published tests!`);
      load();
    } catch (er) {
      toast.error(errMsg(er));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id) => {
    if (!window.confirm("Remove this scorecard entry?")) return;
    try {
      await api.delete(`/scorecards/${id}`);
      toast.success("Removed");
      load();
    } catch (er) {
      toast.error(errMsg(er));
    }
  };

  if (entries === null) return <Loading />;

  return (
    <div className="space-y-6" data-testid="admin-scorecards">
      <PageTitle
        title="Course Scorecards (1st, 2nd & 3rd)"
        sub="Manage top-3 rankers for each course or auto-generate them from published online tests."
      />

      <Panel className="p-6">
        <form onSubmit={save} className="grid md:grid-cols-3 gap-4">
          <label className="text-xs font-medium text-[#475569]">
            Course
            <select
              className={`${inp} mt-1`}
              value={form.course_id}
              onChange={(e) => setForm({ ...form, course_id: e.target.value })}
            >
              {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
            </select>
          </label>
          <label className="text-xs font-medium text-[#475569]">
            Rank
            <select
              className={`${inp} mt-1`}
              value={form.rank}
              onChange={(e) => setForm({ ...form, rank: Number(e.target.value) })}
            >
              <option value={1}>1st Place</option>
              <option value={2}>2nd Place</option>
              <option value={3}>3rd Place</option>
            </select>
          </label>
          <label className="text-xs font-medium text-[#475569] relative">
            Student Name * (auto-links face)
            <input
              className={`${inp} mt-1`}
              value={form.student_name}
              onChange={(e) => {
                const val = e.target.value;
                setForm({ ...form, student_name: val });
                searchStudents(val);
              }}
              onFocus={() => { if (matches.length) setShowMatches(true); }}
              onBlur={() => setTimeout(() => setShowMatches(false), 180)}
              placeholder="Type name or ID…"
              autoComplete="off"
            />
            {showMatches && matches.length > 0 && (
              <div className="absolute left-0 right-0 top-full mt-1 z-30 bg-white border border-slate-300 rounded-lg shadow-xl max-h-56 overflow-y-auto">
                {matches.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onMouseDown={(ev) => { ev.preventDefault(); pickStudent(s); }}
                    className="w-full px-3 py-2 flex items-center gap-2.5 text-left hover:bg-slate-100 border-b border-slate-100 last:border-0"
                  >
                    {s.photo ? (
                      <img src={fileUrl(s.photo)} alt="" className="w-8 h-8 rounded-full object-cover border border-slate-300 shrink-0" />
                    ) : (
                      <span className="w-8 h-8 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center text-xs font-bold shrink-0">
                        {(s.name || "S").slice(0, 1).toUpperCase()}
                      </span>
                    )}
                    <span className="min-w-0">
                      <span className="block text-xs font-semibold text-slate-900 truncate">{s.name}</span>
                      <span className="block text-[10px] text-slate-500 font-mono-me truncate">{s.student_id || "No ID"}</span>
                    </span>
                  </button>
                ))}
              </div>
            )}
          </label>
          <label className="text-xs font-medium text-[#475569]">
            Student ID (auto-fills name & face)
            <input
              className={`${inp} mt-1`}
              value={form.student_code}
              onChange={(e) => {
                const val = e.target.value;
                setForm({ ...form, student_code: val });
                searchStudents(val);
              }}
              placeholder="ME-STU-2026-..."
              autoComplete="off"
            />
          </label>
          {(form.photo || form.student_id) && (
            <div className="md:col-span-3 flex items-center gap-3 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs">
              {form.photo ? (
                <img src={fileUrl(form.photo)} alt={form.student_name} className="w-11 h-11 rounded-full object-cover border-2 border-emerald-500 shrink-0" />
              ) : (
                <span className="w-11 h-11 rounded-full bg-emerald-200 flex items-center justify-center font-bold shrink-0">
                  {(form.student_name || "S").slice(0, 1).toUpperCase()}
                </span>
              )}
              <div>
                <p className="font-semibold">Student linked: {form.student_name} {form.student_code ? `(${form.student_code})` : ""}</p>
                <p>{form.photo ? "Face photo will appear directly on this Scorecard." : "No profile photo uploaded yet — once the student uploads one, it will appear automatically."}</p>
              </div>
            </div>
          )}
          <label className="text-xs font-medium text-[#475569]">
            Exam / Title
            <input
              className={`${inp} mt-1`}
              value={form.exam_title}
              onChange={(e) => setForm({ ...form, exam_title: e.target.value })}
            />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="text-xs font-medium text-[#475569]">
              Score
              <input
                type="number"
                step="0.5"
                className={`${inp} mt-1`}
                value={form.score}
                onChange={(e) => setForm({ ...form, score: e.target.value })}
              />
            </label>
            <label className="text-xs font-medium text-[#475569]">
              Out of
              <input
                type="number"
                step="0.5"
                className={`${inp} mt-1`}
                value={form.total}
                onChange={(e) => setForm({ ...form, total: e.target.value })}
              />
            </label>
          </div>
          <label className="text-xs font-medium text-[#475569] md:col-span-2">
            Remarks (optional)
            <input
              className={`${inp} mt-1`}
              value={form.remarks}
              onChange={(e) => setForm({ ...form, remarks: e.target.value })}
              placeholder="Outstanding problem solving"
            />
          </label>
          <div className="flex items-end gap-2">
            <button type="submit" disabled={busy} className={btn}>
              <Plus size={15} /> Add Ranker
            </button>
            <button
              type="button"
              disabled={busy || !form.course_id}
              onClick={() => autoGenerate(form.course_id)}
              className={btnGhost}
            >
              <RefreshCw size={14} /> Auto-Rank
            </button>
          </div>
        </form>
      </Panel>

      {entries.length === 0 ? (
        <Panel className="p-6"><Empty text="No scorecard entries yet. Add 1st/2nd/3rd rankers above or click Auto-Rank." /></Panel>
      ) : (
        <div className="space-y-6">
          {courses
            .filter((c) => entries.some((e) => e.course_id === c.id))
            .map((c) => {
              const list = entries.filter((e) => e.course_id === c.id).sort((a, b) => a.rank - b.rank);
              return (
                <Panel key={c.id} className="p-5 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-semibold text-lg flex items-center gap-2">
                      <Trophy size={18} className="text-[#0f766e]" /> {c.title}
                    </h3>
                    <button
                      type="button"
                      onClick={() => autoGenerate(c.id)}
                      className="text-xs text-[#0f766e] hover:underline flex items-center gap-1"
                    >
                      <RefreshCw size={12} /> Refresh from Tests
                    </button>
                  </div>
                  <div className="grid md:grid-cols-3 gap-4">
                    {list.map((e) => (
                      <div key={e.id} className="space-y-2">
                        <RankCard entry={e} light />
                        <button
                          type="button"
                          onClick={() => remove(e.id)}
                          className="text-xs text-red-600 hover:underline inline-flex items-center gap-1"
                        >
                          <Trash2 size={12} /> Remove
                        </button>
                      </div>
                    ))}
                  </div>
                </Panel>
              );
            })}
        </div>
      )}
    </div>
  );
}

export default function AppControl() {
  const { user } = useAuth();
  const isSuper = user?.role === "super_admin";
  const [cfg, setCfg] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get("/app/settings").then((r) => setCfg(r.data)).catch((e) => toast.error(errMsg(e)));
  }, []);

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { data } = await api.put("/app/settings", cfg);
      setCfg(data);
      toast.success("App & APK settings saved! Public download section updated.");
    } catch (er) {
      toast.error(errMsg(er));
    } finally {
      setSaving(false);
    }
  };

  if (!cfg) return <Loading />;

  const qrPreview = cfg.apk_url
    ? `https://api.qrserver.com/v1/create-qr-code/?size=160x160&margin=6&data=${encodeURIComponent(cfg.apk_url)}`
    : "";

  const APK_LIST = [
    {
      name: "Student App APK",
      pkg: "Math Empire (com.mathempire.student)",
      desc: "Student Portal, 3D Face ID, Timetable, Scorecards (1st/2nd/3rd), Tests & UPI QR Fees.",
      url: cfg.apk_url || "https://github.com/debbarmasonali24-glitch/MATH-EMPIRE-2026/releases/latest/download/MathEmpire-Student.apk",
      file: "MathEmpire-Student.apk",
      color: "bg-[#0f766e] hover:bg-[#0d655e]",
    },
    {
      name: "Advanced Admin Scanner APK",
      pkg: "ME Admin Scanner (com.mathempire.adminscanner)",
      desc: "Strictly Super Admin: Student/Staff QR Pass directory, Call/WhatsApp, Fingerprint & Scanner.",
      url: "https://github.com/debbarmasonali24-glitch/MATH-EMPIRE-2026/releases/latest/download/MathEmpire-Admin-Scanner.apk",
      file: "MathEmpire-Admin-Scanner.apk",
      color: "bg-[#2563eb] hover:bg-[#1d4ed8]",
    },
    {
      name: "Teacher Paper Scanner APK",
      pkg: "ME Paper Scanner (com.mathempire.paperscanner)",
      desc: "Click photos or scan Question Papers & Notes and publish directly to students.",
      url: "https://github.com/debbarmasonali24-glitch/MATH-EMPIRE-2026/releases/latest/download/MathEmpire-Paper-Scanner.apk",
      file: "MathEmpire-Paper-Scanner.apk",
      color: "bg-[#7c3aed] hover:bg-[#6d28d9]",
    },
  ];

  return (
    <div className="space-y-6" data-testid="admin-app-control">
      <PageTitle
        title="Download APKs & App Control"
        sub="Download all 3 Math Empire Android APKs directly, share QR codes, and manage app policies."
      />

      {isSuper && (
        <div className="space-y-3" data-testid="admin-apk-downloads">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900">Download All 3 Android APKs</h2>
            <a
              href="https://github.com/debbarmasonali24-glitch/MATH-EMPIRE-2026/actions"
              target="_blank"
              rel="noreferrer"
              className="text-xs font-semibold text-[#2563eb] hover:underline"
            >
              Check GitHub Actions Build Status ↗
            </a>
          </div>
          <div className="grid md:grid-cols-3 gap-4">
            {APK_LIST.map((apk) => (
              <Panel key={apk.file} className="p-5 flex flex-col justify-between space-y-4">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-slate-100 text-slate-800">
                      <Smartphone size={18} />
                    </span>
                    <img
                      src={`https://api.qrserver.com/v1/create-qr-code/?size=72x72&margin=2&data=${encodeURIComponent(apk.url)}`}
                      alt={apk.name}
                      className="w-14 h-14 rounded-lg border border-slate-200 bg-white p-0.5"
                    />
                  </div>
                  <p className="font-bold text-base text-slate-900 pt-1">{apk.name}</p>
                  <p className="text-[11px] font-mono-me text-slate-500">{apk.pkg}</p>
                  <p className="text-xs text-slate-600 leading-relaxed">{apk.desc}</p>
                </div>
                <div className="space-y-2">
                  <a
                    href={apk.url}
                    download={apk.file}
                    className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold transition-colors ${apk.color}`}
                    style={{ color: "#ffffff" }}
                  >
                    <Download size={14} /> Download {apk.file}
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(apk.url);
                      toast.success(`${apk.name} link copied!`);
                    }}
                    className="w-full py-1.5 rounded-lg border border-slate-200 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Copy Direct Link
                  </button>
                </div>
              </Panel>
            ))}
          </div>
        </div>
      )}

      {!isSuper ? (
        <Panel className="p-6 text-sm text-[#475569]">
          Only Advanced Admin can edit App & APK configuration.
        </Panel>
      ) : (
        <form onSubmit={save} className="grid lg:grid-cols-[1.4fr_0.6fr] gap-6">
          <Panel className="p-6 space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <label className="text-xs font-medium text-[#475569]">
                App Name
                <input
                  className={`${inp} mt-1`}
                  value={cfg.app_name || ""}
                  onChange={(e) => setCfg({ ...cfg, app_name: e.target.value })}
                />
              </label>
              <label className="text-xs font-medium text-[#475569]">
                App Version
                <input
                  className={`${inp} mt-1`}
                  value={cfg.version || ""}
                  onChange={(e) => setCfg({ ...cfg, version: e.target.value })}
                  placeholder="1.0.0"
                />
              </label>
              <label className="text-xs font-medium text-[#475569]">
                File Size (optional)
                <input
                  className={`${inp} mt-1`}
                  value={cfg.file_size || ""}
                  onChange={(e) => setCfg({ ...cfg, file_size: e.target.value })}
                  placeholder="e.g., 14.2 MB"
                />
              </label>
              <label className="text-xs font-medium text-[#475569]">
                APK Download URL (GitHub Release / Drive / HTTPS)
                <input
                  className={`${inp} mt-1`}
                  value={cfg.apk_url || ""}
                  onChange={(e) => setCfg({ ...cfg, apk_url: e.target.value })}
                  placeholder="https://.../MathEmpire-v1.0.apk"
                />
              </label>
              <label className="text-xs font-medium text-[#475569] sm:col-span-2">
                Google Play Store URL (optional)
                <input
                  className={`${inp} mt-1`}
                  value={cfg.play_store_url || ""}
                  onChange={(e) => setCfg({ ...cfg, play_store_url: e.target.value })}
                  placeholder="https://play.google.com/store/apps/details?id=..."
                />
              </label>
            </div>

            <label className="block text-xs font-medium text-[#475569]">
              Release Notes / App Description
              <textarea
                rows={3}
                className={`${inp} mt-1`}
                value={cfg.release_notes || ""}
                onChange={(e) => setCfg({ ...cfg, release_notes: e.target.value })}
              />
            </label>

            <label className="block text-xs font-medium text-[#475569]">
              <span className="inline-flex items-center gap-1"><Sparkles size={13} /> Live Announcement Banner (shown in App Download section)</span>
              <input
                className={`${inp} mt-1`}
                value={cfg.live_announcement || ""}
                onChange={(e) => setCfg({ ...cfg, live_announcement: e.target.value })}
                placeholder="e.g., New Math Empire v1.0 APK with Face Unlock is live!"
              />
            </label>

            <div className="grid sm:grid-cols-2 gap-3 pt-2 text-sm">
              <label className="flex items-center gap-2"><input type="checkbox" checked={cfg.enabled !== false} onChange={(e) => setCfg({ ...cfg, enabled: e.target.checked })} /> Show APK Download Section</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={cfg.face_unlock_enabled !== false} onChange={(e) => setCfg({ ...cfg, face_unlock_enabled: e.target.checked })} /> Enable Student Face Unlock</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={cfg.scorecard_public !== false} onChange={(e) => setCfg({ ...cfg, scorecard_public: e.target.checked })} /> Show Public 1st/2nd/3rd Scorecards</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={cfg.pwa_install_enabled !== false} onChange={(e) => setCfg({ ...cfg, pwa_install_enabled: e.target.checked })} /> Allow PWA Web-App Install</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={!!cfg.force_update} onChange={(e) => setCfg({ ...cfg, force_update: e.target.checked })} /> Force App Update Prompt</label>
            </div>

            <div className="pt-2">
              <button type="submit" disabled={saving} className={btn}>
                <Save size={15} /> {saving ? "Saving…" : "Save App Settings"}
              </button>
            </div>
          </Panel>

          <Panel className="p-6 text-center space-y-4 h-fit">
            <Smartphone size={32} className="mx-auto text-[#0f766e]" />
            <h3 className="font-semibold text-base">{cfg.app_name || "Math Empire App"}</h3>
            <p className="text-xs text-[#64748b]">Version {cfg.version || "1.0.0"}</p>
            {qrPreview ? (
              <div className="border border-[#cbd5e1] rounded-lg p-3 inline-block bg-white">
                <img src={qrPreview} alt="APK QR Code" className="w-36 h-36" />
              </div>
            ) : (
              <p className="text-xs text-[#64748b] bg-slate-50 p-4 rounded-lg border border-dashed border-slate-300">
                Add an APK URL to generate a live download QR code for students.
              </p>
            )}
            {cfg.apk_url && (
              <a href={cfg.apk_url} target="_blank" rel="noopener noreferrer" className={`${btnGhost} w-full justify-center`}>
                <Download size={14} /> Test APK Link
              </a>
            )}
          </Panel>
        </form>
      )}
    </div>
  );
}
