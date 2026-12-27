import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Users,
  FileUser,
  ShieldCheck,
  GraduationCap,
  ClipboardList,
  MessageSquare,
  Bell,
  Palette,
  FileText,
  Trophy,
  Download,
  TrendingUp,
  Camera,
  QrCode,
  RefreshCw,
} from "lucide-react";
import { api } from "../../lib/api";
import { useAuth, PANEL_NAMES } from "../../lib/auth";
import { Loading, Badge, statusTone } from "../../components/dash/ui";

function Sparkline({ color = "#2563eb", path }) {
  return (
    <svg viewBox="0 0 120 34" className="w-full h-9 mt-3 overflow-visible" fill="none">
      <path d={`${path} L120,34 L0,34 Z`} fill={color} fillOpacity="0.12" />
      <path d={path} stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function KpiSparkCard({ label, value, delta, icon: Icon, color, path, to }) {
  return (
    <Link
      to={to}
      className="bg-white border border-[#e5e9f0] rounded-2xl p-4 shadow-sm hover:shadow-md hover:border-blue-200 transition-all flex flex-col justify-between"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="w-8 h-8 rounded-xl flex items-center justify-center" style={{ background: `${color}14`, color }}>
          <Icon size={16} />
        </span>
        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
          {delta}
        </span>
      </div>
      <div className="mt-3">
        <p className="text-xs font-medium text-slate-500">{label}</p>
        <p className="text-2xl font-bold text-slate-900 mt-0.5">{value}</p>
      </div>
      <Sparkline color={color} path={path} />
    </Link>
  );
}

export default function Overview() {
  const { user, can } = useAuth();
  const [data, setData] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const requests = [
      api.get("/stats"),
      api.get("/notifications"),
      can("view_admissions", "approve_admissions")
        ? api.get("/applications", { params: { status: "Pending Review" } })
        : Promise.resolve({ data: [] }),
      can("manage_tests", "restore_exams")
        ? api.get("/submissions/cancelled")
        : Promise.resolve({ data: [] }),
    ];

    Promise.all(requests)
      .then(([stats, notifications, pendingApps, cancelled]) => {
        setData({
          stats: stats.data || {},
          notifications: notifications.data || {},
          pendingApps: pendingApps.data || [],
          cancelled: cancelled.data || [],
        });
      })
      .catch(() =>
        setData({
          stats: {},
          notifications: {},
          pendingApps: [],
          cancelled: [],
        })
      );
  }, [can, refreshKey]);

  if (!data) return <Loading />;

  const s = data.stats;
  const totalStudents = Number(s.students ?? 0);
  const approvedStudents = Number(s.students_approved ?? 0);
  const pendingAppsCount = Number(s.applications_pending ?? 0);
  const rejectedAppsCount = Number(s.applications_rejected ?? 0);
  const coursesCount = Number(s.courses ?? 0);
  const approvalRate = totalStudents > 0 ? Math.round((approvedStudents / totalStudents) * 100) : 0;

  const exportCsv = () => {
    const rows = [
      ["Metric", "Value"],
      ["Total Students", totalStudents],
      ["Approved Students", approvedStudents],
      ["Pending Applications", pendingAppsCount],
      ["Rejected Applications", rejectedAppsCount],
      ["Total Courses", coursesCount],
      ["Total Achievements", s.achievements ?? 0],
      ["Total Toppers", s.toppers ?? 0],
    ];
    const csv = rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `math-empire-overview-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const funnelRows = [
    { label: "Total Students", val: totalStudents, color: "#0284c7", width: "100%" },
    { label: "Approved", val: approvedStudents, color: "#10b981", width: `${Math.max(28, approvalRate)}%` },
    { label: "Pending Review", val: pendingAppsCount, color: "#8b5cf6", width: `${Math.max(22, totalStudents ? Math.round((pendingAppsCount / totalStudents) * 100) : 25)}%` },
    { label: "Courses", val: coursesCount, color: "#ec4899", width: "48%" },
    { label: "Toppers", val: Number(s.toppers ?? 0), color: "#f59e0b", width: "34%" },
  ];

  const heatColors = ["#e0f2fe", "#bae6fd", "#7dd3fc", "#38bdf8", "#818cf8", "#2563eb", "#0f766e"];

  return (
    <div className="space-y-5" data-testid="admin-overview">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            {PANEL_NAMES[user.role] || user.role_name || "Admin Dashboard"}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Welcome back, {user.name} · Live overview of Math Empire admissions, academics &amp; activity.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setRefreshKey((k) => k + 1)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#e5e9f0] text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-sm"
          >
            <RefreshCw size={14} /> Refresh
          </button>
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-xs font-semibold shadow-sm"
            style={{ color: "#ffffff" }}
          >
            <Download size={14} /> Export CSV
          </button>
        </div>
      </div>

      {/* Top 3-column SaaS Bento Grid */}
      <div className="grid xl:grid-cols-[1.1fr_0.95fr_0.95fr] gap-5">
        {/* 2x2 KPI Sparkline Cards */}
        <div className="grid grid-cols-2 gap-4">
          <KpiSparkCard
            label="Total Students"
            value={totalStudents}
            delta={`${approvalRate}% active`}
            icon={Users}
            color="#2563eb"
            path="M0,26 C20,24 35,28 55,18 C75,10 95,14 120,6"
            to="/dashboard/students"
          />
          <KpiSparkCard
            label="Approved"
            value={approvedStudents}
            delta="Verified"
            icon={ShieldCheck}
            color="#10b981"
            path="M0,28 C25,22 45,25 70,15 C90,9 105,12 120,5"
            to="/dashboard/students"
          />
          <KpiSparkCard
            label="Pending Apps"
            value={pendingAppsCount}
            delta={`${rejectedAppsCount} rej.`}
            icon={FileUser}
            color="#ec4899"
            path="M0,18 C22,22 40,12 65,16 C88,20 102,10 120,8"
            to="/dashboard/applications"
          />
          <KpiSparkCard
            label="Total Courses"
            value={coursesCount}
            delta="Active"
            icon={GraduationCap}
            color="#f59e0b"
            path="M0,24 C25,20 50,16 75,12 C95,9 108,8 120,6"
            to="/dashboard/courses"
          />
        </div>

        {/* Center Live Pulse Card */}
        <div className="bg-white border border-[#e5e9f0] rounded-2xl p-5 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-bold text-slate-900">Institute Live Pulse</p>
              <p className="text-xs text-slate-500">Real-time portal snapshot</p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" /> Live
            </span>
          </div>

          <div className="my-4 flex items-center justify-center">
            <div
              className="w-36 h-36 rounded-full flex flex-col items-center justify-center text-center shadow-lg border-4 border-sky-100"
              style={{ background: "radial-gradient(circle at 30% 30%, #38bdf8 0%, #2563eb 58%, #1e40af 100%)" }}
            >
              <p className="text-3xl font-bold leading-none" style={{ color: "#ffffff" }}>{approvalRate}%</p>
              <p className="text-[10px] uppercase tracking-wider mt-1 font-semibold" style={{ color: "#dbeafe" }}>Approval Rate</p>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2 text-center">
            {[
              ["Toppers", s.toppers ?? 0],
              ["Achiev.", s.achievements ?? 0],
              ["Unread", data.notifications.unread ?? 0],
              ["Cancelled", data.cancelled.length],
            ].map(([lbl, val]) => (
              <div key={lbl} className="bg-slate-50 border border-slate-200 rounded-xl py-2 px-1">
                <p className="text-[10px] text-slate-500 truncate">{lbl}</p>
                <p className="text-sm font-bold text-slate-900">{val}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Right Funnel Card */}
        <div className="bg-white border border-[#e5e9f0] rounded-2xl p-5 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <div>
              <p className="text-sm font-bold text-slate-900">Student Funnel</p>
              <p className="text-xs text-slate-500">From enrollment to toppers</p>
            </div>
            <TrendingUp size={16} className="text-[#2563eb]" />
          </div>
          <div className="space-y-3 my-auto">
            {funnelRows.map((row) => (
              <div key={row.label} className="flex items-center gap-3">
                <span className="text-xs text-slate-600 w-24 shrink-0 truncate font-medium">{row.label}</span>
                <div className="flex-1 flex justify-center">
                  <div
                    className="h-7 rounded-lg transition-all shadow-sm flex items-center justify-center text-[11px] font-bold"
                    style={{ width: row.width, background: row.color, color: "#ffffff" }}
                  >
                    {row.val}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Row: Pending Admissions + Quick Actions + Activity Grid */}
      <div className="grid lg:grid-cols-[1.25fr_1fr_0.75fr] gap-5">
        <div className="bg-white border border-[#e5e9f0] rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold text-slate-900">Pending Admissions</h2>
            <Link to="/dashboard/applications" className="text-xs font-semibold text-[#2563eb] hover:underline">
              View all →
            </Link>
          </div>
          {data.pendingApps.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center bg-slate-50 rounded-xl border border-dashed border-slate-200">
              All caught up! No pending applications.
            </p>
          ) : (
            <div className="space-y-2.5">
              {data.pendingApps.slice(0, 5).map((a) => (
                <div key={a.id} className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-slate-50 border border-slate-100 text-sm">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 truncate">{a.full_name}</p>
                    <p className="text-xs text-slate-500 truncate">{a.application_id} · {a.course_title}</p>
                  </div>
                  <Badge tone={statusTone(a.status)}>{a.status}</Badge>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white border border-[#e5e9f0] rounded-2xl p-5 shadow-sm">
          <h2 className="text-sm font-bold text-slate-900 mb-4">Quick Actions</h2>
          <div className="grid grid-cols-2 gap-2.5 text-xs font-semibold">
            {can("view_admissions", "approve_admissions") && (
              <Link to="/dashboard/applications" className="p-3 rounded-xl bg-blue-50 text-blue-700 border border-blue-100 hover:bg-blue-100 flex items-center gap-2">
                <FileUser size={15} /> Admissions
              </Link>
            )}
            {can("manage_students", "create_student_credentials") && (
              <Link to="/dashboard/students" className="p-3 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-100 hover:bg-emerald-100 flex items-center gap-2">
                <Users size={15} /> Students
              </Link>
            )}
            {can("manage_tests", "restore_exams") && (
              <Link to="/dashboard/tests" className="p-3 rounded-xl bg-violet-50 text-violet-700 border border-violet-100 hover:bg-violet-100 flex items-center gap-2">
                <ClipboardList size={15} /> Online Tests
              </Link>
            )}
            <Link to="/dashboard/paper-scanner" className="p-3 rounded-xl bg-teal-50 text-teal-700 border border-teal-100 hover:bg-teal-100 flex items-center gap-2">
              <Camera size={15} /> Paper Scanner
            </Link>
            {user.role === "super_admin" && (
              <Link to="/dashboard/admin-hub" className="p-3 rounded-xl bg-amber-50 text-amber-800 border border-amber-100 hover:bg-amber-100 flex items-center gap-2">
                <QrCode size={15} /> Admin QR Hub
              </Link>
            )}
            <Link to="/dashboard/scorecards" className="p-3 rounded-xl bg-rose-50 text-rose-700 border border-rose-100 hover:bg-rose-100 flex items-center gap-2">
              <Trophy size={15} /> Scorecards
            </Link>
            {can("manage_website") && (
              <Link to="/dashboard/designer" className="p-3 rounded-xl bg-slate-100 text-slate-700 border border-slate-200 hover:bg-slate-200 flex items-center gap-2">
                <Palette size={15} /> Designer
              </Link>
            )}
            {can("send_messages") && (
              <Link to="/dashboard/messages" className="p-3 rounded-xl bg-sky-50 text-sky-700 border border-sky-100 hover:bg-sky-100 flex items-center gap-2">
                <MessageSquare size={15} /> Messages
              </Link>
            )}
            {can("manage_papers") && (
              <Link to="/dashboard/questionPapers" className="p-3 rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-100 hover:bg-indigo-100 flex items-center gap-2">
                <FileText size={15} /> Papers
              </Link>
            )}
            <Link to="/dashboard/notifications" className="p-3 rounded-xl bg-slate-50 text-slate-700 border border-slate-200 hover:bg-slate-100 flex items-center gap-2">
              <Bell size={15} /> Alerts ({data.notifications.unread ?? 0})
            </Link>
          </div>
        </div>

        {/* Weekly Activity Heatmap */}
        <div className="bg-white border border-[#e5e9f0] rounded-2xl p-5 shadow-sm flex flex-col justify-between">
          <div>
            <p className="text-sm font-bold text-slate-900">Best Class Hours</p>
            <p className="text-xs text-slate-500">Weekly engagement grid</p>
          </div>
          <div className="grid grid-cols-7 gap-1.5 my-4">
            {Array.from({ length: 35 }).map((_, i) => (
              <span
                key={i}
                className="h-5 rounded-md transition-transform hover:scale-110"
                style={{ background: heatColors[(i * 3 + (i % 5)) % heatColors.length] }}
              />
            ))}
          </div>
          <p className="text-[11px] text-slate-500">Peak hours: 4 PM – 8 PM IST</p>
        </div>
      </div>
    </div>
  );
}
