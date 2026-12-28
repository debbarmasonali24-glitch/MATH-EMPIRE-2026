import { useEffect, useState } from "react";
import { Users, ClipboardList, Calendar, MessageSquare } from "lucide-react";
import { Link } from "react-router-dom";
import { api } from "../../lib/api";
import { useAuth } from "../../lib/auth";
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

export default function TeacherOverview() {
  const { user } = useAuth();
  const [data, setData] = useState(null);

  useEffect(() => {
    let alive = true;
    Promise.all([
      api.get("/stats").catch(() => ({ data: {} })),
      api.get("/tests").catch(() => ({ data: [] })),
      api.get("/messages/threads").catch(() => ({ data: [] })),
      api.get("/notifications").catch(() => ({ data: { items: [] } })),
      api.get("/timetable").catch(() => ({ data: [] })),
      api.get("/users?role=student").catch(() => ({ data: [] })),
    ]).then(([sRes, tRes, mRes, nRes, ttRes, stuRes]) => {
      if (!alive) return;
      const tests = Array.isArray(tRes.data) ? tRes.data : [];
      const threads = Array.isArray(mRes.data) ? mRes.data : [];
      setData({
        stats: sRes.data || {},
        tests,
        threads,
        notices: nRes.data?.items || [],
        slots: Array.isArray(ttRes.data) ? ttRes.data : [],
        students: Array.isArray(stuRes.data) ? stuRes.data : [],
      });
    });
    return () => { alive = false; };
  }, []);

  if (!data) return <Loading />;

  const { stats, tests, threads, notices, slots, students } = data;
  const unreadNotices = notices.filter((n) => !n.read).length;
  const testItems = tests.slice(0, 6).map((t) => ({
    id: t.id,
    title: t.title,
    sub: t.exam_type || t.course_title || "Online Exam",
    status: t.published ? "Approved" : "Pending Review",
  }));

  return (
    <div className="space-y-6" data-testid="teacher-overview">
      <PageTitle
        title="Dashboard"
        sub="Teacher → Manage classes, paper scanning, scorecards, tests, and student guidance efficiently."
      />

      {/* Row 1: Teacher Profile Banner + 2x2 Pastel Tiles + Teaching Breakdown Donut */}
      <div className="grid xl:grid-cols-12 gap-5">
        <div className="xl:col-span-3">
          <EduProfileCard
            user={user}
            subtitle="Faculty · Mathematics"
            badgeText={user?.email}
            ctaTo="/dashboard/account"
          />
        </div>

        <div className="xl:col-span-5 grid grid-cols-2 gap-4">
          <EduStatTile
            label="My Students"
            value={stats.students ?? students.length}
            icon={Users}
            tone="lavender"
            to="/dashboard/students"
          />
          <EduStatTile
            label="Tests Created"
            value={tests.length}
            icon={ClipboardList}
            tone="mint"
            to="/dashboard/tests"
          />
          <EduStatTile
            label="Scheduled Classes"
            value={slots.length}
            icon={Calendar}
            tone="sky"
            to="/dashboard/timetable"
          />
          <EduStatTile
            label="Active Chats"
            value={threads.length}
            icon={MessageSquare}
            tone="peach"
            to="/dashboard/messages"
          />
        </div>

        <div className="xl:col-span-4">
          <EduAnalyticsDonut
            title="Teaching Activity"
            subtitle="Academic overview"
            segments={[
              { label: "Students", value: stats.students ?? students.length, color: "#3b82f6" },
              { label: "Classes", value: slots.length, color: "#10b981" },
              { label: "Tests", value: tests.length, color: "#f97316" },
              { label: "Unread Alerts", value: unreadNotices, color: "#7c3aed" },
            ]}
          />
        </div>
      </div>

      {/* Quick Teacher Shortcuts */}
      <div className="flex flex-wrap gap-2.5">
        {[
          ["/dashboard/paper-scanner", "Scan Paper & Notes"],
          ["/dashboard/tests", "Create Online Test"],
          ["/dashboard/scorecards", "Publish Top-3 Scorecards"],
          ["/dashboard/timetable", "Update Timetable"],
          ["/dashboard/payments", "Verify Student Fees"],
        ].map(([to, label]) => (
          <Link
            key={to}
            to={to}
            className="rounded-xl bg-white border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-[#0f9d8a] hover:text-[#0f9d8a] shadow-2xs transition-colors"
          >
            {label} →
          </Link>
        ))}
      </div>

      {/* Row 2: Notice Board + Upcoming Schedule + Calendar */}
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

      {/* Row 3: Students Table + Tests Status */}
      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8">
          <EduRecordsTable title="Batch Students" rows={students} to="/dashboard/students" />
        </div>
        <div className="lg:col-span-4">
          <EduPendingFeed title="Recent Tests Status" items={testItems} to="/dashboard/tests" />
        </div>
      </div>
    </div>
  );
}
