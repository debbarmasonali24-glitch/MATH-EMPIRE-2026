import { useEffect, useState, useCallback } from "react";
import { Smartphone, Trophy, Sparkles, Plus, Trash2, Save, RefreshCw, Download } from "lucide-react";
import { toast } from "sonner";
import { api, errMsg } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { PageTitle, Panel, Loading, Empty, inp, btn, btnGhost } from "../../components/dash/ui";
import { RankCard } from "../../components/site/ScorecardSection";

export function ScorecardsAdmin() {
  const [courses, setCourses] = useState([]);
  const [entries, setEntries] = useState(null);
  const [form, setForm] = useState({
    course_id: "",
    rank: 1,
    student_name: "",
    student_code: "",
    exam_title: "Overall Performance",
    score: 95,
    total: 100,
    remarks: "",
    published: true,
  });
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
      toast.success("Scorecard entry added");
      setForm((f) => ({ ...f, student_name: "", student_code: "", remarks: "" }));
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
          <label className="text-xs font-medium text-[#475569]">
            Student Name *
            <input
              className={`${inp} mt-1`}
              value={form.student_name}
              onChange={(e) => setForm({ ...form, student_name: e.target.value })}
              placeholder="e.g., PABITRA"
            />
          </label>
          <label className="text-xs font-medium text-[#475569]">
            Student ID (optional)
            <input
              className={`${inp} mt-1`}
              value={form.student_code}
              onChange={(e) => setForm({ ...form, student_code: e.target.value })}
              placeholder="ME-STU-2026-..."
            />
          </label>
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

  return (
    <div className="space-y-6" data-testid="admin-app-control">
      <PageTitle
        title="App, APK & Modern Integrations"
        sub="Manage your Android APK download link, version, Face Unlock policy, Scorecard visibility, and live announcements."
      />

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
