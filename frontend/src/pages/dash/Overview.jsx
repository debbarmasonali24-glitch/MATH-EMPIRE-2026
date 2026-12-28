import { useEffect, useState } from "react";
import { Users, FileUser, GraduationCap, ClipboardList } from "lucide-react";
import { api } from "../../lib/api";
import { useAuth, PANEL_NAMES } from "../../lib/auth";
import { PageTitle, Loading } from "../../components/dash/ui";
import {
  EduProfileCard,
  EduStatTile,
  EduAnalyticsDonut,
  EduNoticeBoard,
  EduUpcomingSchedule,
  EduCalendarCard,
  EduRecordsTable,
  EduPendingFeed,
} from "../../components/dash/EduDashBento";

export default function Overview() {
  const { user, can } = useAuth();
  const [data, setData] = useState(null);

  useEffect(() => {
    let alive = true;
    const reqs = [
      api.get("/stats").catch(() => ({ data: {} })),
      api.get("/notifications").catch(() => ({ data: { items: [] } })),
      api.get("/timetable").catch(() => ({ data: [] })),
      can("manage_students", "create_student_credentials")
        ? api.get("/users?role=student").catch(() => ({ data: [] }))
        : Promise.resolve({ data: [] }),
      can("view_admissions", "approve_admissions")
        ? api.get("/applications").catch(() => ({ data: [] }))
        : Promise.resolve({ data: [] }),
    ];
    Promise.all(reqs).then(([sRes, nRes, tRes, uRes, aRes]) => {
      if (!alive) return;
      setData({
        stats: sRes.data || {},
        notices: nRes.data?.items || [],
        slots: Array.isArray(tRes.data) ? tRes.data : [],
        students: Array.isArray(uRes.data) ? uRes.data : [],
        apps: Array.isArray(aRes.data) ? aRes.data : [],
      });
    });
    return () => { alive = false; };
  }, [can]);

  if (!data) return <Loading />;

  const { stats, notices, slots, students, apps } = data;
  const approved = stats.students_approved ?? 0;
  const pendingApps = stats.applications_pending ?? 0;
  const rejectedApps = stats.applications_rejected ?? 0;
  const courses = stats.courses ?? 0;
  const totalStudents = stats.students ?? 0;

  return (
    <div className="space-y-6" data-testid="overview-stats">
      <PageTitle
        title="Dashboard"
        sub={`${PANEL_NAMES[user?.role] || user?.role_name || "Staff"} → Manage students, courses, fees, tests, and admissions from one place.`}
      />

      {/* Row 1: Profile Banner + 2x2 Pastel Metrics + Donut Overview */}
      <div className="grid xl:grid-cols-12 gap-5">
        <div className="xl:col-span-3">
          <EduProfileCard
            user={user}
            subtitle={PANEL_NAMES[user?.role] || user?.role_name}
            badgeText={user?.support_alias || user?.email}
            ctaTo="/dashboard/account"
          />
        </div>

        <div className="xl:col-span-5 grid grid-cols-2 gap-4">
          <div data-testid="stat-students">
            <EduStatTile
              label="Total Students"
              value={totalStudents}
              icon={Users}
              tone="lavender"
              to="/dashboard/students"
            />
          </div>
          <div data-testid="stat-approved">
            <EduStatTile
              label="Approved Students"
              value={approved}
              icon={GraduationCap}
              tone="mint"
              to="/dashboard/students"
            />
          </div>
          <div data-testid="stat-courses">
            <EduStatTile
              label="Total Courses"
              value={courses}
              icon={ClipboardList}
              tone="sky"
              to="/dashboard/courses"
            />
          </div>
          <div data-testid="stat-pending">
            <EduStatTile
              label="Pending Reviews"
              value={pendingApps}
              icon={FileUser}
              tone="peach"
              to="/dashboard/applications"
            />
          </div>
        </div>

        <div className="xl:col-span-4">
          <EduAnalyticsDonut
            title="Institute Breakdown"
            subtitle="Students & academic units"
            segments={[
              { label: "Approved", value: approved, color: "#3b82f6" },
              { label: "Pending", value: pendingApps, color: "#f97316" },
              { label: "Courses", value: courses, color: "#10b981" },
              { label: "Rejected", value: rejectedApps, color: "#7c3aed" },
            ]}
          />
        </div>
      </div>

      {/* Row 2: Notice Board + Upcoming Schedule + Interactive Calendar */}
      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-4">
          <EduNoticeBoard items={notices} to="/dashboard/notifications" />
        </div>
        <div className="lg:col-span-4">
          <EduUpcomingSchedule slots={slots} to="/dashboard/timetable" />
        </div>
        <div className="lg:col-span-4">
          <EduCalendarCard />
        </div>
      </div>

      {/* Row 3: Students Table + Application Status */}
      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8">
          <EduRecordsTable title="Recent Students" rows={students} to="/dashboard/students" />
        </div>
        <div className="lg:col-span-4">
          <EduPendingFeed title="Applications Status" items={apps} to="/dashboard/applications" />
        </div>
      </div>
    </div>
  );
}
