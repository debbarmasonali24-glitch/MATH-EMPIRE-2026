import { useEffect, useState, useCallback } from "react";
import { FlaskConical, CheckCircle2, XCircle, RefreshCw, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { api, errMsg, fmtDate } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { PageTitle, Panel, Loading, btn } from "../../components/dash/ui";

export default function TestingRoom() {
  const { user } = useAuth();
  const [report, setReport] = useState(null);
  const [busy, setBusy] = useState(false);

  const runChecks = useCallback(async () => {
    setBusy(true);
    try {
      const { data } = await api.get("/admin/testing-room/status");
      setReport(data);
      toast.success(data.all_ok ? "All system checks passed!" : "Some checks need attention.");
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    if (user?.role === "super_admin") runChecks();
  }, [user, runChecks]);

  if (user?.role !== "super_admin" || user?._master_access) {
    return (
      <Panel className="p-8 text-center">
        <p className="font-semibold text-red-600">Testing Room is strictly restricted to Advanced Admin only.</p>
      </Panel>
    );
  }

  return (
    <div className="space-y-6" data-testid="admin-testing-room">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <PageTitle
          title="Advanced Admin Testing Room"
          sub="Private pre-launch sandbox to test database, GridFS storage, strict Payment AI, 12h chat rooms, and every live route before students use them."
        />
        <button type="button" onClick={runChecks} disabled={busy} className={btn}>
          <RefreshCw size={15} className={busy ? "animate-spin" : ""} /> {busy ? "Running…" : "Re-Run All Tests"}
        </button>
      </div>

      {!report ? (
        <Loading />
      ) : (
        <div className="space-y-4">
          <Panel className={`p-5 border-l-4 ${report.all_ok ? "border-emerald-500" : "border-amber-500"}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-semibold text-base flex items-center gap-2 text-slate-900">
                <FlaskConical size={18} className="text-blue-600" />
                System Status: {report.all_ok ? "ALL HEALTHY & READY" : "NEEDS ATTENTION"}
              </p>
              <span className="text-xs text-slate-500">Last run: {fmtDate(report.checked_at)}</span>
            </div>
          </Panel>

          <div className="grid md:grid-cols-2 gap-4">
            {report.checks.map((c) => (
              <Panel key={c.name} className="p-4 flex items-start gap-3">
                {c.ok ? (
                  <CheckCircle2 size={20} className="text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <XCircle size={20} className="text-red-600 shrink-0 mt-0.5" />
                )}
                <div className="min-w-0">
                  <p className="font-semibold text-sm text-slate-900">{c.name}</p>
                  <p className="text-xs text-slate-600 mt-1 break-words">{c.detail}</p>
                </div>
              </Panel>
            ))}
          </div>

          <Panel className="p-5 space-y-3">
            <h3 className="font-semibold text-sm text-slate-900">Quick Module Launch Checks</h3>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs font-semibold">
              {[
                ["Public Website", "#/"],
                ["Online Admission", "#/admission"],
                ["Official App Page", "#/app"],
                ["Fees AI & Face Lock", "#/dashboard/payments"],
                ["Paper Scanner", "#/dashboard/paper-scanner"],
                ["Admin QR Hub", "#/dashboard/admin-hub"],
                ["Scorecards", "#/dashboard/scorecards"],
                ["Timetable", "#/dashboard/timetable"],
              ].map(([lbl, href]) => (
                <a
                  key={lbl}
                  href={href}
                  target="_blank"
                  rel="noreferrer"
                  className="p-3 rounded-xl bg-slate-50 border border-slate-200 hover:border-blue-400 hover:bg-blue-50 flex items-center justify-between text-slate-800"
                >
                  {lbl} <ExternalLink size={13} className="text-slate-400" />
                </a>
              ))}
            </div>
          </Panel>
        </div>
      )}
    </div>
  );
}
