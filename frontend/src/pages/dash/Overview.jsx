import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Users,
  FileUser,
  ShieldCheck,
  GraduationCap,
  ClipboardList,
  ShieldAlert,
  MessageSquare,
  Bell,
  Palette,
  FileText,
} from "lucide-react";
import { api } from "../../lib/api";
import { useAuth, PANEL_NAMES } from "../../lib/auth";
import { PageTitle, Panel, Loading, Badge, statusTone } from "../../components/dash/ui";

export default function Overview() {
  const { user, can } = useAuth();
  const [data, setData] = useState(null);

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
  }, [can]);

  if (!data) return <Loading />;

  const s = data.stats;
  const cards = [
    {
      title: "Total Students",
      value: s.students ?? 0,
      icon: Users,
      link: "/dashboard/students",
      show: can("manage_students", "create_student_credentials"),
    },
    {
      title: "Pending Applications",
      value: s.applications_pending ?? 0,
      icon: FileUser,
      link: "/dashboard/applications",
      show: can("view_admissions", "approve_admissions"),
    },
    {
      title: "Approved Students",
      value: s.students_approved ?? 0,
      icon: ShieldCheck,
      link: "/dashboard/students",
      show: can("manage_students", "create_student_credentials"),
    },
    {
      title: "Rejected Applications",
      value: s.applications_rejected ?? 0,
      icon: ShieldAlert,
      link: "/dashboard/applications",
      show: can("view_admissions", "approve_admissions"),
    },
    {
      title: "Total Courses",
      value: s.courses ?? 0,
      icon: GraduationCap,
      link: "/dashboard/courses",
      show: can("manage_courses"),
    },
    {
      title: "Total Achievements",
      value: s.achievements ?? 0,
      icon: ClipboardList,
      link: "/dashboard/achievements",
      show: can("manage_achievements"),
    },
    {
      title: "Total Toppers",
      value: s.toppers ?? 0,
      icon: Palette,
      link: "/dashboard/toppers",
      show: can("manage_toppers"),
    },
    {
      title: "Unread Notifications",
      value: data.notifications.unread ?? 0,
      icon: Bell,
      link: "/dashboard/notifications",
      show: true,
    },
  ].filter((c) => c.show);

  return (
    <div data-testid="admin-overview">
      <PageTitle
        title={`Welcome, ${user.name}`}
        sub={`${PANEL_NAMES[user.role] || user.role_name || "Staff Panel"} · Math Empire`}
      />

      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.title}
              to={card.link}
              className="bg-[#1C2541] border border-[#2a3558] hover:border-[#D4AF37] rounded-md p-5 transition-colors"
            >
              <Icon className="text-[#D4AF37]" size={22} />
              <p className="text-xs text-[#9AA3B8] mt-4">{card.title}</p>
              <p className="text-3xl font-bold text-white mt-2">{card.value}</p>
            </Link>
          );
        })}
      </div>

      <div className="grid lg:grid-cols-2 gap-6 mt-6">
        {can("view_admissions", "approve_admissions") && (
          <Panel className="p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-2xl">Pending Admissions</h2>
              <Link to="/dashboard/applications" className="text-xs text-[#D4AF37] hover:underline">
                View all
              </Link>
            </div>
            {data.pendingApps.length === 0 ? (
              <p className="text-sm text-[#9AA3B8]">No applications awaiting review.</p>
            ) : (
              <div className="space-y-3">
                {data.pendingApps.slice(0, 5).map((a) => (
                  <div key={a.id} className="flex items-center justify-between gap-3 border-b border-[#2a3558]/50 pb-2 text-sm">
                    <div>
                      <p className="font-medium text-[#FFFFF0]">{a.full_name}</p>
                      <p className="text-xs text-[#9AA3B8]">
                        {a.application_id} · {a.course_title}
                      </p>
                    </div>
                    <Badge tone={statusTone(a.status)}>{a.status}</Badge>
                  </div>
                ))}
              </div>
            )}
          </Panel>
        )}

        <Panel className="p-6">
          <h2 className="font-display text-2xl mb-4">Quick Actions</h2>
          <div className="grid sm:grid-cols-2 gap-3 text-sm">
            {can("view_admissions", "approve_admissions") && (
              <Link to="/dashboard/applications" className="p-4 bg-[#0B132B] rounded-md hover:text-[#D4AF37]">
                <FileUser className="inline mr-2" size={16} />
                Review Admissions
              </Link>
            )}
            {can("manage_students", "create_student_credentials") && (
              <Link to="/dashboard/students" className="p-4 bg-[#0B132B] rounded-md hover:text-[#D4AF37]">
                <Users className="inline mr-2" size={16} />
                Manage Students
              </Link>
            )}
            {can("manage_tests", "restore_exams") && (
              <Link to="/dashboard/tests" className="p-4 bg-[#0B132B] rounded-md hover:text-[#D4AF37]">
                <ClipboardList className="inline mr-2" size={16} />
                Online Tests ({data.cancelled.length} cancelled)
              </Link>
            )}
            {can("manage_website") && (
              <Link to="/dashboard/designer" className="p-4 bg-[#0B132B] rounded-md hover:text-[#D4AF37]">
                <Palette className="inline mr-2" size={16} />
                Website Designer
              </Link>
            )}
            {can("manage_papers") && (
              <Link to="/dashboard/questionPapers" className="p-4 bg-[#0B132B] rounded-md hover:text-[#D4AF37]">
                <FileText className="inline mr-2" size={16} />
                Question Papers
              </Link>
            )}
            {can("send_messages") && (
              <Link to="/dashboard/messages" className="p-4 bg-[#0B132B] rounded-md hover:text-[#D4AF37]">
                <MessageSquare className="inline mr-2" size={16} />
                Messages
              </Link>
            )}
          </div>
        </Panel>
      </div>
    </div>
  );
}
