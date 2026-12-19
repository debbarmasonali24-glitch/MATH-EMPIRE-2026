import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Users, ClipboardList, MessageSquare, Bell } from "lucide-react";
import { api } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { PageTitle, Panel, Loading } from "../../components/dash/ui";

export default function TeacherOverview() {
  const { user } = useAuth();
  const [data, setData] = useState(null);

  useEffect(() => {
    Promise.all([
      api.get("/stats"),
      api.get("/tests"),
      api.get("/messages"),
      api.get("/notifications"),
    ])
      .then(([stats, tests, messages, notifications]) => {
        setData({
          stats: stats.data || {},
          tests: tests.data || [],
          messages: messages.data || [],
          notifications: notifications.data || {},
        });
      })
      .catch(() =>
        setData({
          stats: {},
          tests: [],
          messages: [],
          notifications: {},
        })
      );
  }, []);

  if (!data) return <Loading />;

  const cards = [
    {
      title: "Students",
      value: data.stats.students ?? 0,
      icon: Users,
      link: "/dashboard/students",
    },
    {
      title: "Online Tests",
      value: data.tests.length,
      icon: ClipboardList,
      link: "/dashboard/tests",
    },
    {
      title: "Messages",
      value: data.messages.length,
      icon: MessageSquare,
      link: "/dashboard/messages",
    },
    {
      title: "Notifications",
      value: data.notifications.unread ?? 0,
      icon: Bell,
      link: "/dashboard/notifications",
    },
  ];

  return (
    <div data-testid="teacher-overview">
      <PageTitle
        title={`Welcome, ${user.name}`}
        sub="Teacher Dashboard · Math Empire"
      />

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.title}
              to={card.link}
              className="bg-[#1C2541] border border-[#2a3558] hover:border-[#D4AF37] rounded-md p-5"
            >
              <Icon className="text-[#D4AF37]" size={24} />
              <p className="text-xs text-[#9AA3B8] mt-4">{card.title}</p>
              <p className="text-3xl font-bold text-white mt-2">
                {card.value}
              </p>
            </Link>
          );
        })}
      </div>

      <Panel className="p-6 mt-6">
        <h2 className="font-display text-2xl mb-4">Teacher Quick Actions</h2>

        <div className="grid sm:grid-cols-2 gap-3">
          <Link to="/dashboard/tests" className="p-4 bg-[#0B132B] rounded-md hover:text-[#D4AF37]">
            <ClipboardList className="inline mr-2" size={18} />
            Manage Online Tests
          </Link>

          <Link to="/dashboard/students" className="p-4 bg-[#0B132B] rounded-md hover:text-[#D4AF37]">
            <Users className="inline mr-2" size={18} />
            View Students
          </Link>

          <Link to="/dashboard/messages" className="p-4 bg-[#0B132B] rounded-md hover:text-[#D4AF37]">
            <MessageSquare className="inline mr-2" size={18} />
            Student Messages
          </Link>

          <Link to="/dashboard/notifications" className="p-4 bg-[#0B132B] rounded-md hover:text-[#D4AF37]">
            <Bell className="inline mr-2" size={18} />
            Notifications
          </Link>
        </div>
      </Panel>
    </div>
  );
}
