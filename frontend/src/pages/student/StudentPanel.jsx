import { useEffect, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import { User, Video, FileText, FolderOpen, ClipboardList, Trophy, MessageSquare, Bell, KeyRound, LogOut, Play, ShieldAlert, Send, Menu, ScanFace, Smartphone, Medal, CheckCircle2, Camera, QrCode, Calendar, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { api, errMsg, fmtDate, privateUrl, ytThumb, ytId, fileUrl } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { PageTitle, Panel, Empty, Loading, Badge, statusTone, inp, btn } from "../../components/dash/ui";
import { NotificationList } from "../dash/NotificationsPage";
import { PasswordForm } from "../ChangePassword";
import MathText from "../../components/MathText";
import { RankCard } from "../../components/site/ScorecardSection";
import AppDownloadSection from "../../components/site/AppDownloadSection";
import StudentFeesTab from "./StudentFeesTab";
import StudentTimetableTab from "./StudentTimetableTab";
import MathAiBot from "./MathAiBot";
import "./StudentPanelClassic.css";

const TABS = [
  ["profile", "My Profile", User],
  ["ai-bot", "AI Math Tutor", Sparkles],
  ["timetable", "Timetable", Calendar],
  ["fees", "Fees & QR Pay", QrCode],
  ["scorecards", "Scorecards (Top 3)", Medal],
  ["videos", "Classroom Videos", Video],
  ["papers", "Question Papers", FileText],
  ["materials", "Study Materials", FolderOpen],
  ["tests", "Online Tests", ClipboardList],
  ["results", "Results", Trophy],
  ["messages", "Messages", MessageSquare],
  ["notifications", "Notifications", Bell],
  ["face", "Face Unlock", ScanFace],
  ["app", "Mobile App / APK", Smartphone],
  ["password", "Change Password", KeyRound],
];

const useGet = (url) => {
  const [d, setD] = useState(null);
  const load = useCallback(() => api.get(url).then((r) => setD(r.data)).catch(() => setD([])), [url]);
  useEffect(() => {
    load();
  }, [load]);
  return [d, load];
};

function Profile({ reloadKey = 0 }) {
  const [p, reloadProfile] = useGet(`/my/profile?_r=${reloadKey}`);

  if (!p || Array.isArray(p)) return <Loading />;
  const u = p.user;
  const approval = (p.approval_status || u.approval_status || "APPROVED").toUpperCase();
  const remarks = p.approval_remarks || u.approval_remarks || p.application?.remarks || "";
  const rows = [
    ["Student ID", u.student_id],
    ["Approval Status", approval],
    ["Name", u.name],
    ["Email", u.email],
    ["Phone", u.phone],
    ["Enrolled course", p.course?.title || "Not assigned"],
    ["Class group", p.course ? `${p.course.title} group · ${p.group_size} students` : "—"],
    ["Class", u.class_level],
    ["School", u.school],
    ["Parent", `${u.parent_name || "—"} ${u.parent_phone ? `· ${u.parent_phone}` : ""}`],
  ];
  return (
    <div className="space-y-6">
      {approval === "PENDING" && (
        <div
          className="p-5 rounded-2xl border-2 border-amber-400 bg-amber-50 text-amber-950 shadow-2xs"
          data-testid="student-pending-banner"
        >
          <p className="font-bold text-base text-amber-950">
            Your application is under review. Please wait for administrator approval.
          </p>
          <p className="text-xs font-medium text-amber-900 mt-1.5">
            Before approval, academic resources (study materials, question papers, classroom videos, tests, and results) are restricted. Free AI Math Bot, Schedule, Fees &amp; Face Lock remain open below.
          </p>
        </div>
      )}
      {approval === "COMPLETED" && (
        <div
          className="p-5 rounded-2xl border-2 border-blue-300 bg-blue-50 text-blue-950 shadow-2xs"
          data-testid="student-completed-banner"
        >
          <p className="font-bold text-base text-blue-950">
            Course Completed — Alumni Access Active
          </p>
          <p className="text-xs font-medium text-blue-900 mt-1">
            {remarks || "Congratulations on completing your course! You can access your Course Fees Card, Results, Scorecards, and AI Math Bot anytime."}
          </p>
        </div>
      )}
      {approval === "REJECTED" && (
        <div
          className="p-5 rounded-2xl border-2 border-red-400 bg-red-50 text-red-950 shadow-2xs"
          data-testid="student-rejected-banner"
        >
          <p className="font-bold text-base text-red-900">Application Rejected</p>
          <p className="text-sm text-red-800 mt-1">
            {remarks || "Your application was not approved at this time. Please contact the institute for further information."}
          </p>
        </div>
      )}
      <div className="grid lg:grid-cols-[1.3fr_1fr] gap-6">
        <Panel className="p-6">
          <p className="font-display text-2xl font-bold text-[#0f172a] mb-4">About &amp; Details</p>
          {rows.map(([l, v]) => (
            <p key={l} className="py-2.5 border-b border-slate-100 last:border-0 text-sm flex justify-between gap-4">
              <span className="text-slate-500 font-medium">{l}</span>
              <span className="text-[#0f172a] font-semibold text-right" data-testid={`profile-${l.toLowerCase().replace(/\s/g, "-")}`}>{v || "—"}</span>
            </p>
          ))}
        </Panel>
        <div className="space-y-6">
          <Panel className="p-6">
            <p className="font-display text-2xl font-bold text-[#0f172a] mb-3">Faculty</p>
            <p className="text-sm font-medium text-[#0f172a]">
              Dr. Subrata Saha <span className="text-slate-500 font-normal">· Founder &amp; Mathematics</span>
            </p>
            {p.teachers.map((t) => (
              <p key={t.support_alias + t.name} className="text-sm text-[#0f172a] mt-1.5">
                {t.name} <span className="font-mono-me text-xs text-slate-500">{t.support_alias}</span>
              </p>
            ))}
          </Panel>
          {p.application && (
            <Panel className="p-6">
              <p className="font-display text-2xl font-bold text-[#0f172a] mb-3">Admission information</p>
              <p className="text-sm text-[#0f172a]">
                Application <span className="font-mono-me font-bold text-[#5b47e0]">{p.application.application_id}</span> ·{" "}
                <Badge tone={statusTone(p.application.status)}>{p.application.status}</Badge>
              </p>
              <p className="text-xs text-slate-600 mt-2">
                Course: {p.application.course_title || p.course?.title || "—"}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Submitted {fmtDate(p.application.created_at)}{p.application.decided_at && ` · decided ${fmtDate(p.application.decided_at)}`}
              </p>
              {remarks && <p className="text-xs text-slate-800 mt-2 font-medium">Remarks: {remarks}</p>}
            </Panel>
          )}
        </div>
      </div>
    </div>
  );
}

function Videos() {
  const [v] = useGet("/content/videos");
  const [play, setPlay] = useState(null);
  if (!v) return <Loading />;
  if (!v.length) return <Empty text="No videos for your course yet." />;
  return (
    <>
      {play && <div className="mb-6 aspect-video">{ytThumb(play.youtube_url) ? <iframe className="w-full h-full" title={play.title} src={`https://www.youtube.com/embed/${ytId(play.youtube_url)}`} allowFullScreen /> : <video className="w-full h-full" src={fileUrl(play.video_file)} controls />}</div>}
      <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">{v.map((x) => (
        <button key={x.id} onClick={() => setPlay(x)} className="text-left bg-[#1C2541] border border-[#2a3558] rounded-md overflow-hidden hover:border-[#D4AF37]/50" data-testid={`student-video-${x.id}`}>
          <div className="aspect-video bg-black relative">{(ytThumb(x.youtube_url) || x.thumbnail) && <img src={fileUrl(x.thumbnail) || ytThumb(x.youtube_url)} alt="" className="w-full h-full object-cover" />}<Play className="absolute bottom-3 right-3 text-white" /></div>
          <div className="p-4"><p className="text-sm text-[#FFFFF0]">{x.title}</p><p className="text-xs text-[#9AA3B8] mt-1 line-clamp-2">{x.description}</p></div>
        </button>))}</div>
    </>
  );
}

function Files({ kind }) {
  const [items] = useGet(`/content/${kind}`);
  if (!items) return <Loading />;
  if (!items.length) return <Empty text="Nothing shared with your course yet." />;
  return <Panel>{items.map((x) => (
    <div key={x.id} className="flex flex-wrap justify-between gap-3 p-4 border-b border-[#2a3558]/60">
      <div><p className="text-sm text-[#FFFFF0]">{x.title}</p><p className="text-xs text-[#9AA3B8]">{[x.subject, x.class_level, x.year].filter(Boolean).join(" · ")} {x.description}</p></div>
      <div className="flex gap-2">{x.file && <a className={btn} href={privateUrl(x.file)} target="_blank" rel="noreferrer" data-testid={`open-file-${x.id}`}>Open</a>}{x.link && <a className={btn} href={x.link} target="_blank" rel="noreferrer">Open link</a>}</div>
    </div>))}</Panel>;
}

function Tests() {
  const [tests] = useGet("/tests");
  if (!tests) return <Loading />;
  if (!tests.length) return <Empty text="No tests published for your course." />;
  return <div className="grid md:grid-cols-2 gap-4">{tests.map((t) => {
    const s = t.my_submission;
    const canStart = !s || ["in_progress", "restored"].includes(s.status);
    return (
      <Panel key={t.id} className="p-5" data-testid={`student-test-${t.id}`}>
        <p className="font-display text-2xl">{t.title}</p>
        <p className="text-xs text-[#9AA3B8] mt-1">{t.duration_min} min · {t.total_marks} marks {t.start_at && `· opens ${fmtDate(t.start_at)}`} {t.end_at && `· closes ${fmtDate(t.end_at)}`}</p>
        {s && <p className="mt-3"><Badge tone={statusTone(s.status)}>{s.status.replace("_", " ")}</Badge> {s.score != null && <span className="text-sm ml-2">{s.score} / {s.total}</span>}</p>}
        {s?.status === "cancelled" && <p className="text-xs text-red-300 mt-2">Cancelled: {s.cancel_reason}. Waiting for teacher to restore.</p>}
        {canStart && <Link to={`/student/exam/${t.id}`} className={`${btn} mt-4`} data-testid={`start-test-${t.id}`}>{s?.status === "restored" ? "Retake (restored)" : s ? "Resume" : "Start test"}</Link>}
      </Panel>
    );
  })}</div>;
}


function Results() {
  const [r] = useGet("/my/results");
  const [expanded, setExpanded] = useState({});

  if (!r) return <Loading />;
  if (!r.length) return <Empty text="No published results yet." />;
  const totalTests = r.length;

const percentages = r.map((s) =>
  Number(s.percentage ?? (
    Number(s.total) > 0
      ? (Number(s.score || 0) / Number(s.total)) * 100
      : 0
  ))
);

const averagePercentage = Math.round(
  percentages.reduce((sum, value) => sum + value, 0) / totalTests
);

const highestPercentage = Math.round(Math.max(...percentages));

const totalObtained = r.reduce(
  (sum, s) => sum + Number(s.score || 0), 0
);

const totalMaximum = r.reduce(
  (sum, s) => sum + Number(s.total || 0), 0
);

  const formatAnswer = (answer, type, options = []) => {
    if (answer === null || answer === undefined || answer === "") {
      return "Not answered";
    }

    if (type === "multipleCorrect" || type === "mcq" || type === "singleCorrect") {
      const indexes = Array.isArray(answer) ? answer : [answer];

      return indexes.map((index) => {
        const n = Number(index);
        return Number.isInteger(n) && options[n] !== undefined
          ? `${String.fromCharCode(65 + n)}. ${options[n]}`
          : String(index);
      }).join(", ");
    }

    if (Array.isArray(answer)) return answer.join(", ");
    return String(answer);
  };

  const statusStyle = (status) => {
    if (status === "correct") return "text-emerald-700";
    if (status === "partial") return "text-amber-700";
    if (status === "incorrect") return "text-red-600";
    return "text-slate-500";
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Panel className="p-4">
          <p className="text-xs text-slate-500 font-medium">Tests Published</p>
          <p className="text-2xl font-bold text-[#0f172a] mt-1">{totalTests}</p>
        </Panel>
        <Panel className="p-4">
          <p className="text-xs text-slate-500 font-medium">Total Marks</p>
          <p className="text-2xl font-bold text-[#5b47e0] mt-1">{totalObtained} / {totalMaximum}</p>
        </Panel>
        <Panel className="p-4">
          <p className="text-xs text-slate-500 font-medium">Average Score</p>
          <p className="text-2xl font-bold text-[#0f172a] mt-1">{averagePercentage}%</p>
        </Panel>
        <Panel className="p-4">
          <p className="text-xs text-slate-500 font-medium">Highest Score</p>
          <p className="text-2xl font-bold text-emerald-700 mt-1">{highestPercentage}%</p>
        </Panel>
      </div>
      {r.map((s) => {
        const questions = s.review || s.questions || [];
        const isOpen = !!expanded[s.id];
        const percentage = s.percentage ??
          (Number(s.total) > 0
            ? Math.round((Number(s.score || 0) / Number(s.total)) * 100)
            : 0);

        return (
          <Panel key={s.id} className="overflow-hidden">
            <div className="p-5">
              <div className="flex flex-wrap justify-between items-center gap-3">
                <div>
                  <h3 className="font-display text-xl font-bold text-[#0f172a]">
                    {s.test_title}
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Published examination result
                  </p>
                </div>

                <Badge tone={statusTone(s.status)}>
                  {s.status?.replace("_", " ") || "Graded"}
                </Badge>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-5">
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3">
                  <p className="text-xs text-slate-500">Marks obtained</p>
                  <p className="text-xl font-bold text-[#5b47e0]">
                    {s.score ?? "—"} / {s.total}
                  </p>
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3">
                  <p className="text-xs text-slate-500">Percentage</p>
                  <p className="text-xl font-bold text-[#0f172a]">
                    {percentage}%
                  </p>
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 col-span-2 sm:col-span-1">
                  <p className="text-xs text-slate-500">Questions</p>
                  <p className="text-xl font-bold text-[#0f172a]">
                    {questions.length}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  setExpanded((old) => ({ ...old, [s.id]: !old[s.id] }))
                }
                className="mt-5 w-full text-sm font-semibold text-[#5b47e0] border border-[#7c6dfa]/40 rounded-2xl p-3 hover:bg-[#f5f3ff]"
              >
                {isOpen ? "Hide question-wise review ▲" : "View question-wise review ▼"}
              </button>
            </div>

            {isOpen && (
              <div className="border-t border-slate-200 p-4 space-y-4">
                {!questions.length ? (
                  <Empty text="Question-wise review is not available." />
                ) : (
                  questions.map((q, index) => (
                    <div
                      key={q.question_id || index}
                      className="bg-slate-50 border border-slate-200 rounded-2xl p-4"
                    >
                      <div className="flex flex-wrap justify-between gap-2">
                        <p className="text-sm font-semibold text-[#0f172a]">
                          Question {index + 1}
                        </p>
                        <span className={`text-xs font-bold uppercase ${statusStyle(q.status)}`}>
                          {q.status || "Reviewed"}
                        </span>
                      </div>

                      <div className="text-sm mt-3 text-[#0f172a] whitespace-pre-wrap">
                        <MathText text={q.question} />
                      </div>

                      {Array.isArray(q.options) && q.options.length > 0 && (
                        <div className="mt-3 space-y-2">
                          {q.options.map((option, i) => (
                            <p
                              key={i}
                              className="text-xs text-slate-700 bg-white border border-slate-200 p-2 rounded-lg"
                            >
                              {String.fromCharCode(65 + i)}. <MathText text={option} />
                            </p>
                          ))}
                        </div>
                      )}

                      <div className="mt-4 space-y-3 text-sm">
                        <div>
                          <p className="text-xs text-slate-500 mb-1">
                            Your answer
                          </p>
                          <p className="text-[#0f172a] font-medium whitespace-pre-wrap">
                            {formatAnswer(q.student_answer, q.type, q.options)}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs text-slate-500 mb-1">
                            Correct answer
                          </p>
                          <p className="text-emerald-700 font-semibold whitespace-pre-wrap">
                            {formatAnswer(q.correct_answer, q.type, q.options)}
                          </p>
                        </div>
                      </div>

                      <div className="mt-4 pt-3 border-t border-slate-200 flex justify-between text-sm">
                        <span className="text-slate-500">
                          Marks awarded
                        </span>
                        <b className="text-[#5b47e0]">
                          {q.awarded_marks ?? 0} / {q.marks ?? 0}
                        </b>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </Panel>
        );
      })}
    </div>
  );
}


function Messages() {
  const [m, load] = useGet("/messages");
  const [room, setRoom] = useState(null);
  const [body, setBody] = useState("");
  const loadRoom = useCallback(() => {
    api.get("/chat-room/status").then((r) => setRoom(r.data)).catch(() => setRoom({ open: false }));
  }, []);
  useEffect(() => { loadRoom(); }, [loadRoom]);
  const send = async () => {
    if (!body.trim()) return;
    try {
      await api.post("/messages", { to_type: "staff", body });
      toast.success("Sent to institute staff");
      setBody("");
      load();
      loadRoom();
    } catch (e) {
      toast.error(errMsg(e));
      loadRoom();
    }
  };
  const roomOpen = room?.open === true;
  const remHours = room?.remaining_seconds ? Math.floor(room.remaining_seconds / 3600) : 0;
  const remMins = room?.remaining_seconds ? Math.floor((room.remaining_seconds % 3600) / 60) : 0;
  return (
    <div className="space-y-4">
      {room && (
        <div className={`p-3.5 rounded-xl border text-xs font-medium ${
          roomOpen ? "bg-emerald-50 border-emerald-200 text-emerald-800" : "bg-amber-50 border-amber-300 text-amber-900"
        }`}>
          {roomOpen
            ? `12-Hour Chat Room OPEN with ${room.opened_by_name || "Staff"} · Time left: ${remHours}h ${remMins}m`
            : (room.reason || "12-hour chat room is closed. You can read messages below; staff can send a new message to reopen replies.")}
        </div>
      )}
      <Panel className="p-4 flex gap-2">
        <input
          className={inp}
          placeholder={roomOpen ? "Reply inside your 12-hour chat room…" : "Chat room closed (wait for staff to message first)…"}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          disabled={!roomOpen}
          data-testid="student-msg-input"
        />
        <button className={btn} onClick={send} disabled={!roomOpen} data-testid="student-msg-send"><Send size={14} /> Send</button>
      </Panel>
      <Panel className="p-4">{!m ? <Loading /> : !m.length ? <Empty text="No messages yet." /> : m.map((x) => (
        <div key={x.id} className="py-3 border-b border-[#2a3558]/60" data-testid={`student-message-${x.id}`}>
          <p className="text-sm"><b>{x.from_name}</b> <span className="font-mono-me text-xs text-[#9AA3B8]">{x.from_alias}</span> → {x.to_name} <span className="text-xs text-[#9AA3B8]">· {fmtDate(x.created_at)}</span></p>
          {x.subject && <p className="text-sm text-[#D4AF37]">{x.subject}</p>}
          <p className="text-sm whitespace-pre-wrap mt-1">{x.body}</p>
          {x.attachment_url && <a href={privateUrl(x.attachment_url)} target="_blank" rel="noreferrer" className="text-xs text-[#D4AF37] underline">Attachment</a>}
        </div>))}</Panel>
    </div>
  );
}

function WarningPopup() {
  const [warn, setWarn] = useState(null);
  useEffect(() => {
    api.get("/notifications?unread=true").then((r) => setWarn(r.data.items.find((n) => ["exam_warning", "exam_restored"].includes(n.type)) || null)).catch(() => {});
  }, []);
  if (!warn) return null;
  const bad = warn.type === "exam_warning";
  return (
    <div className={`fixed inset-0 z-[100] flex items-center justify-center p-6 ${bad ? "bg-[#2a0606]/95" : "bg-[#0B132B]/95"}`} role="alertdialog" data-testid="student-warning-popup">
      <div className={`max-w-lg text-center p-8 rounded-md border-2 ${bad ? "border-red-500 bg-[#1a0b0b]" : "border-[#D4AF37] bg-[#1C2541]"}`}>
        <ShieldAlert size={60} className={`mx-auto ${bad ? "text-red-500" : "text-[#D4AF37]"}`} />
        <h2 className="font-display text-4xl text-white mt-4">{warn.title}</h2>
        <p className="mt-4 text-sm">{warn.body}</p>
        <button className="me-btn mt-8" onClick={async () => { await api.post("/notifications/read", { ids: [warn.id] }); setWarn(null); }} data-testid="student-warning-ack">I understand</button>
      </div>
    </div>
  );
}

function ScorecardsTab() {
  const [boards, load] = useGet("/my/scorecards");
  if (!boards) return <Loading />;
  if (!boards.length) return <Empty text="No course scorecards published yet." />;
  return (
    <div className="space-y-6" data-testid="student-scorecards">
      {boards.map((b) => (
        <Panel key={b.course_id} className="p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-2xl text-[#0f172a]">{b.course_title}</h3>
              <p className="text-xs text-[#475569]">
                {b.is_my_course ? "Your enrolled course · " : ""}Top 3 Scorecards (1st, 2nd & 3rd)
              </p>
            </div>
            {b.is_my_course && <Badge tone="green">My Course</Badge>}
          </div>
          {b.winners?.length ? (
            <div className="grid md:grid-cols-3 gap-4">
              {b.winners.map((w, i) => (
                <RankCard key={w.id || `${b.course_id}-${w.rank}-${i}`} entry={w} light />
              ))}
            </div>
          ) : (
            <p className="text-sm text-[#475569] bg-slate-50 border border-dashed border-slate-300 rounded-lg p-5 text-center">
              Rankings for this course will appear here once tests are published or added by Admin.
            </p>
          )}
        </Panel>
      ))}
    </div>
  );
}

function FaceUnlockTab() {
  const { user } = useAuth();
  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState(false);
  const [cameraOn, setCameraOn] = useState(false);
  const [videoStream, setVideoStream] = useState(null);
  const [capturedPhoto, setCapturedPhoto] = useState("");
  const [cameraErr, setCameraErr] = useState("");

  const load = useCallback(() => {
    api.get("/my/face-unlock").then((r) => setStatus(r.data)).catch(() => setStatus({ policy_enabled: false, enrolled: false }));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    return () => {
      if (videoStream) videoStream.getTracks().forEach((t) => t.stop());
    };
  }, [videoStream]);

  const stopCamera = () => {
    if (videoStream) {
      videoStream.getTracks().forEach((t) => t.stop());
      setVideoStream(null);
    }
    setCameraOn(false);
  };

  const handleSelfieFile = (file) => {
    if (!file || !file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const maxW = 360;
        const scale = Math.min(1, maxW / img.width);
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        setCapturedPhoto(canvas.toDataURL("image/jpeg", 0.78));
        setCameraErr("");
        toast.success("Face photo captured! Now tap Enable Face Unlock.");
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  const enrollBiometric = async () => {
    setBusy(true);
    try {
      let credId = "";
      let method = "webauthn";

      // Capture real face snapshot from the live camera preview OR native selfie capture
      let faceImage = capturedPhoto || "";
      if (!faceImage) {
        try {
          const videoEl = document.querySelector("[data-testid='face-camera-preview']");
          if (videoEl && videoEl.videoWidth > 0 && videoEl.videoHeight > 0) {
            const canvas = document.createElement("canvas");
            const maxW = 360;
            const scale = Math.min(1, maxW / videoEl.videoWidth);
            canvas.width = Math.round(videoEl.videoWidth * scale);
            canvas.height = Math.round(videoEl.videoHeight * scale);
            canvas.getContext("2d").drawImage(videoEl, 0, 0, canvas.width, canvas.height);
            faceImage = canvas.toDataURL("image/jpeg", 0.78);
          }
        } catch {
          // Proceed even if frame capture isn't available
        }
      }

      // Try native WebAuthn platform biometric (Face ID / Android Face Unlock / Windows Hello)
      if (window.PublicKeyCredential && navigator.credentials) {
        try {
          const challenge = new Uint8Array(32);
          crypto.getRandomValues(challenge);
          const userIdBytes = new TextEncoder().encode(user.student_id || user.id);
          const cred = await navigator.credentials.create({
            publicKey: {
              challenge,
              rp: { name: "Math Empire Student Portal" },
              user: {
                id: userIdBytes,
                name: user.student_id || user.email || user.name,
                displayName: user.name,
              },
              pubKeyCredParams: [{ alg: -7, type: "public-key" }, { alg: -257, type: "public-key" }],
              authenticatorSelection: { authenticatorAttachment: "platform", userVerification: "required" },
              timeout: 60000,
            },
          });
          if (cred?.rawId) {
            credId = btoa(String.fromCharCode(...new Uint8Array(cred.rawId)));
          }
        } catch {
          // Graceful fallback below if browser/device doesn't have WebAuthn Face ID configured
        }
      }

      if (!credId) {
        method = "device_face";
        const rand = new Uint8Array(24);
        crypto.getRandomValues(rand);
        credId = "me_face_" + Array.from(rand).map((b) => b.toString(16).padStart(2, "0")).join("");
      }

      const deviceLabel = navigator.userAgent.includes("Android")
        ? "Android Device"
        : navigator.userAgent.includes("iPhone")
          ? "iPhone"
          : "Web / Desktop Device";

      await api.post("/my/face-unlock/enroll", {
        method: faceImage ? "camera_face" : method,
        credential_id: credId,
        device_label: deviceLabel,
        face_image: faceImage,
      });
      localStorage.setItem("me_face_id", user.student_id || user.email || "");
      localStorage.setItem("me_face_cred", credId);
      localStorage.setItem("me_face_method", faceImage ? "camera_face" : method);
      stopCamera();
      setCapturedPhoto("");
      toast.success(faceImage ? "Real face captured & Face Lock enabled!" : "Face Unlock enabled on this device!");
      load();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  const previewCamera = async () => {
    setCameraErr("");
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      const msg = "Live browser camera is not supported here. Use 'Take Selfie with Camera' below instead.";
      setCameraErr(msg);
      toast.info(msg);
      return;
    }
    try {
      let stream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "user" } }, audio: false });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      }
      setVideoStream(stream);
      setCameraOn(true);
    } catch (err) {
      const name = err?.name || "";
      let msg = "Could not open camera. You can use 'Take Selfie with Camera' below instead.";
      if (name === "NotAllowedError" || name === "PermissionDeniedError") {
        msg = "Camera permission blocked. Allow Camera in browser/app settings, or use 'Take Selfie with Camera' below.";
      } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
        msg = "No camera detected on this device. Use 'Take Selfie with Camera' below on your phone.";
      } else if (name === "NotReadableError") {
        msg = "Camera is busy in another app. Close it and try again, or use 'Take Selfie with Camera'.";
      }
      setCameraErr(msg);
      toast.error(msg);
    }
  };

  const disable = async () => {
    setBusy(true);
    try {
      await api.delete("/my/face-unlock");
      localStorage.removeItem("me_face_id");
      localStorage.removeItem("me_face_cred");
      localStorage.removeItem("me_face_method");
      stopCamera();
      setCapturedPhoto("");
      toast.success("Face Unlock disabled.");
      load();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  if (!status) return <Loading />;

  return (
    <Panel className="p-6 max-w-2xl space-y-5" data-testid="student-face-unlock">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="font-display text-2xl text-[#0f172a] flex items-center gap-2">
            <ScanFace size={24} className="text-[#1d4ed8]" /> Face Unlock Security
          </h3>
          <p className="text-sm text-[#475569] mt-1">
            Capture your face and link your device's Face Unlock / Face ID / Windows Hello for quick Student Portal sign-in.
          </p>
        </div>
        {status.enrolled ? (
          <Badge tone="green">Enabled</Badge>
        ) : (
          <Badge tone="gray">Not Enrolled</Badge>
        )}
      </div>

      {!status.policy_enabled ? (
        <p className="text-sm text-amber-800 bg-amber-50 border border-amber-300 rounded-lg p-4">
          Face Unlock is currently disabled by the Math Empire administrator.
        </p>
      ) : (
        <>
          {cameraErr && (
            <p className="text-xs text-amber-900 bg-amber-50 border border-amber-300 rounded-lg p-3">
              {cameraErr}
            </p>
          )}

          {cameraOn && videoStream && (
            <div className="rounded-xl overflow-hidden border-2 border-[#1d4ed8] max-w-xs mx-auto bg-black">
              <video
                data-testid="face-camera-preview"
                autoPlay
                playsInline
                muted
                className="w-full h-56 object-cover scale-x-[-1]"
                ref={(el) => {
                  if (el && el.srcObject !== videoStream) {
                    el.srcObject = videoStream;
                    el.play().catch(() => {});
                  }
                }}
              />
              <p className="text-center text-xs text-white bg-[#14283e] py-2">
                Look straight at the camera, then tap Enable Face Unlock.
              </p>
            </div>
          )}

          {capturedPhoto && !cameraOn && (
            <div className="text-center space-y-2">
              <img src={capturedPhoto} alt="Captured selfie" className="w-28 h-28 rounded-full object-cover border-2 border-[#1d4ed8] mx-auto" />
              <p className="text-xs text-[#1d4ed8] font-medium">Ready — tap Enable Face Unlock to save this face.</p>
            </div>
          )}

          {status.enrolled ? (
            <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-4 text-sm text-emerald-900 flex flex-wrap items-center gap-4">
              {status.face_image && (
                <img src={status.face_image} alt="Captured face" className="w-16 h-16 rounded-full object-cover border-2 border-emerald-600 shrink-0" />
              )}
              <div className="space-y-1">
                <p className="font-semibold flex items-center gap-2"><CheckCircle2 size={16} /> Face Unlock is active{status.disabled_by_staff ? " (Paused by Staff)" : ""}</p>
                <p className="text-xs">Device: {status.device_label || "Registered device"} · Enrolled {fmtDate(status.enrolled_at)}</p>
                <p className="text-xs">{status.face_image ? "Real face captured & visible to authorized Teacher/Admin in Face Lock Control." : "Secure device biometric lock active."}</p>
              </div>
            </div>
          ) : (
            <p className="text-xs text-[#475569] bg-slate-50 border border-slate-200 rounded-lg p-3">
              Open the camera preview OR tap <b>Take Selfie with Camera</b> to capture your real face for Math Empire Face Lock verification.
            </p>
          )}

          <div className="flex flex-wrap gap-3">
            {!cameraOn && (
              <button
                type="button"
                onClick={previewCamera}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#1d4ed8] text-[#1d4ed8] text-sm font-semibold hover:bg-blue-50"
              >
                <Camera size={16} /> Open Face Camera Preview
              </button>
            )}
            <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 bg-white text-[#0f172a] text-sm font-semibold hover:bg-slate-50 cursor-pointer">
              <Camera size={16} /> Take Selfie with Camera
              <input
                type="file"
                accept="image/*"
                capture="user"
                className="hidden"
                onChange={(e) => { handleSelfieFile(e.target.files?.[0]); e.target.value = ""; }}
              />
            </label>
            <button type="button" onClick={enrollBiometric} disabled={busy} className={btn}>
              <ScanFace size={16} /> {busy ? "Setting up…" : status.enrolled ? "Re-enroll Face Unlock" : "Enable Face Unlock"}
            </button>
            {status.enrolled && (
              <button
                type="button"
                onClick={disable}
                disabled={busy}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-red-300 text-red-700 text-sm font-semibold hover:bg-red-50"
              >
                Disable Face Unlock
              </button>
            )}
            {cameraOn && (
              <button type="button" onClick={stopCamera} className="text-xs text-[#475569] underline">
                Close Camera
              </button>
            )}
          </div>
        </>
      )}
    </Panel>
  );
}

function LiveNotificationWatcher() {
  useEffect(() => {
    const seenKey = "me_seen_notif_ids";
    let timer;
    const poll = async () => {
      try {
        const { data } = await api.get("/notifications?unread=true");
        const items = data?.items || [];
        let seen = [];
        try { seen = JSON.parse(sessionStorage.getItem(seenKey) || "[]"); } catch {}
        const fresh = items.filter((n) => !seen.includes(n.id));
        if (fresh.length > 0) {
          const top = fresh[0];
          const label = top.title || "New Math Empire Update";
          toast.info(`${label}${top.body ? ` — ${top.body.slice(0, 90)}` : ""}`, { duration: 7000 });
          const nextSeen = [...new Set([...seen, ...fresh.map((f) => f.id)])].slice(-100);
          try { sessionStorage.setItem(seenKey, JSON.stringify(nextSeen)); } catch {}
        }
      } catch {}
    };
    poll();
    timer = setInterval(poll, 45000);
    return () => clearInterval(timer);
  }, []);
  return null;
}

export default function StudentPanel() {
  const { user, logout, setUser, refresh } = useAuth();
  const approval = (user.approval_status || "APPROVED").toUpperCase();
  const isApproved = ["APPROVED", "COMPLETED"].includes(approval);
  const [tab, setTab] = useState("profile");
  const [open, setOpen] = useState(false);
  const [showFacePrompt, setShowFacePrompt] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [localPhoto, setLocalPhoto] = useState("");
  const [profileReloadKey, setProfileReloadKey] = useState(0);
  const [notifPerm, setNotifPerm] = useState(
    typeof window !== "undefined" && "Notification" in window ? Notification.permission : "unsupported"
  );
  const [notes, loadNotes] = useGet("/notifications");

  const onPhotoChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please select an image file (JPG, PNG, WEBP, or GIF).");
      return;
    }
    if (file.size > 60 * 1024 * 1024) {
      toast.error("Photo must be 60 MB or smaller.");
      return;
    }
    setUploadingPhoto(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const { data } = await api.post("/my/photo", fd);
      setLocalPhoto(data.photo || "");
      if (typeof setUser === "function") {
        setUser((prev) => (prev ? { ...prev, photo: data.photo } : prev));
      } else if (typeof refresh === "function") {
        await refresh();
      }
      setProfileReloadKey((k) => k + 1);
      toast.success("Profile photo uploaded and synced to your Scorecards!");
    } catch (er) {
      toast.error(errMsg(er));
    } finally {
      setUploadingPhoto(false);
    }
  };

  useEffect(() => {
    if (!user || sessionStorage.getItem("me_face_prompt_dismissed") === "1") return;
    api
      .get("/my/face-unlock")
      .then((r) => {
        if (r.data?.policy_enabled && !r.data?.enrolled) {
          setShowFacePrompt(true);
        }
      })
      .catch(() => {});
  }, [user]);

  const requestNotifications = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      toast.info("Notifications are enabled inside the Math Empire app bell.");
      return;
    }
    try {
      const res = await Notification.requestPermission();
      setNotifPerm(res);
      if (res === "granted") toast.success("Notifications enabled!");
      else toast.info("Please allow Notifications in your phone/browser app settings.");
    } catch {
      toast.info("Please allow Notifications in your app settings.");
    }
  };

  const requestCameraQuick = async () => {
    try {
      if (navigator.mediaDevices?.getUserMedia) {
        const s = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        s.getTracks().forEach((t) => t.stop());
        toast.success("Camera permission granted!");
      }
    } catch {
      toast.info("Allow Camera permission in your phone/browser app settings for Face Lock.");
    }
  };
  const visibleTabs = isApproved
    ? TABS
    : TABS.filter(([k]) => ["profile", "ai-bot", "timetable", "fees", "face", "app", "password", "notifications"].includes(k));
  const lockedView = (
    <Panel className="p-8 text-center space-y-3 rounded-3xl" data-testid="student-restricted-notice">
      <ShieldAlert size={42} className="mx-auto text-amber-500" />
      <p className="font-display text-2xl font-bold text-[#0f172a]">
        {approval === "REJECTED" ? "Application Rejected" : "Your application is under review"}
      </p>
      <p className="text-sm text-slate-600 max-w-md mx-auto">
        {approval === "REJECTED"
          ? user.approval_remarks || "Your application was not approved. Please contact the institute."
          : "Your application is under review. Please wait for administrator approval to unlock study materials, videos, tests, and results."}
      </p>
    </Panel>
  );

  const photoPath = localPhoto || user.photo || (user.photo_file_id ? `/api/files/${user.photo_file_id}` : "");

  const quickActions = isApproved
    ? [
        ["timetable", "My Schedule", "bg-[#f1f5f9] hover:bg-[#ede9fe]"],
        ["scorecards", "Scorecards", "bg-[#f1f5f9] hover:bg-[#ede9fe]"],
        ["materials", "Study Notes", "me-pill-mint bg-[#bbf7d0] hover:bg-[#86efac]"],
        ["papers", "Question Papers", "bg-[#f1f5f9] hover:bg-[#ede9fe]"],
        ["videos", "Class Videos", "bg-[#f1f5f9] hover:bg-[#ede9fe]"],
        ["tests", "Online Tests", "bg-[#f1f5f9] hover:bg-[#ede9fe]"],
        ["results", "My Results", "bg-[#f1f5f9] hover:bg-[#ede9fe]"],
        ["ai-bot", "Free AI Math Bot", "me-pill-violet bg-[#ede9fe] hover:bg-[#ddd6fe]"],
        ["fees", "Fees & QR", "bg-[#f1f5f9] hover:bg-[#ede9fe]"],
        ["messages", "Messages", "bg-[#f1f5f9] hover:bg-[#ede9fe]"],
        ["face", "Face Lock", "bg-[#f1f5f9] hover:bg-[#ede9fe]"],
        ["app", "Student APK", "bg-[#f1f5f9] hover:bg-[#ede9fe]"],
      ]
    : [
        ["timetable", "My Schedule", "bg-[#f1f5f9] hover:bg-[#ede9fe]"],
        ["ai-bot", "Free AI Math Bot", "me-pill-violet bg-[#ede9fe] hover:bg-[#ddd6fe]"],
        ["fees", "Fee Payment & QR", "bg-[#f1f5f9] hover:bg-[#ede9fe]"],
        ["face", "Face Lock", "me-pill-mint bg-[#bbf7d0] hover:bg-[#86efac]"],
        ["app", "Student APK", "bg-[#f1f5f9] hover:bg-[#ede9fe]"],
        ["notifications", "Notifications", "bg-[#f1f5f9] hover:bg-[#ede9fe]"],
        ["password", "Change Password", "bg-[#f1f5f9] hover:bg-[#ede9fe]"],
      ];

  const profileHero = (
    <div className="bg-white rounded-3xl border border-slate-200/80 overflow-hidden shadow-sm" data-testid="student-photo-card">
      <div className="me-hero-violet bg-gradient-to-r from-[#7c6dfa] via-[#6d5ce8] to-[#8b7cff] px-6 pt-5 pb-6 text-white flex items-center justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-white/90 font-semibold">Student Portal</p>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-white mt-0.5">My profile</h2>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTab("notifications")}
            className="w-10 h-10 rounded-full bg-white/20 hover:bg-white/30 backdrop-blur flex items-center justify-center text-white relative"
            aria-label="Notifications"
          >
            <Bell size={18} />
            {(notes?.unread || 0) > 0 && (
              <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-emerald-400 text-[#0f172a] text-[10px] font-bold flex items-center justify-center">
                {notes.unread}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setTab("ai-bot")}
            className="px-3.5 py-2 rounded-full bg-white/20 hover:bg-white/30 backdrop-blur text-xs font-semibold text-white"
          >
            3D AI Math Bot
          </button>
        </div>
      </div>

      {/* Unified Clean White Profile Section (Zero overlap with purple banner) */}
      <div className="bg-white rounded-t-3xl -mt-3 px-5 sm:px-6 pt-5 pb-6 space-y-5 relative z-10">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="relative shrink-0">
              {photoPath ? (
                <img
                  src={fileUrl(photoPath)}
                  alt={user.name}
                  className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl object-cover border-2 border-slate-200 shadow-md bg-white"
                  data-testid="student-profile-photo"
                />
              ) : (
                <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl border-2 border-slate-200 shadow-md bg-gradient-to-br from-[#ede9fe] to-[#d1fae5] flex items-center justify-center font-display text-3xl font-bold text-[#5b47e0]">
                  {(user.name || "S").charAt(0).toUpperCase()}
                </div>
              )}
              <label
                className={`me-hero-photo-btn absolute -bottom-2 -right-2 inline-flex items-center gap-1 rounded-full bg-[#7c6dfa] hover:bg-[#5b47e0] text-white px-2.5 py-1 text-[11px] font-semibold shadow-md border-2 border-white cursor-pointer ${
                  uploadingPhoto ? "opacity-60 pointer-events-none" : ""
                }`}
                title="Upload Profile Photo (max 60 MB)"
                data-testid="upload-student-photo-btn"
              >
                <Camera size={12} />
                {uploadingPhoto ? "…" : photoPath ? "Edit" : "Upload"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  className="hidden"
                  onChange={onPhotoChange}
                />
              </label>
            </div>
            <div className="min-w-0">
              <h3 className="font-display text-xl sm:text-2xl font-bold text-[#0f172a] leading-tight">{user.name}</h3>
              <p className="text-xs sm:text-sm text-slate-600 mt-1 flex flex-wrap items-center gap-1.5">
                <span className="font-mono-me font-semibold text-slate-700">{user.student_id || "ME-STU"}</span>
                <span>·</span>
                <span>{user.course_title || user.class_level || "Mathematics"}</span>
                <span>·</span>
                <span
                  className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-bold ${
                    approval === "COMPLETED"
                      ? "bg-blue-100 text-blue-800"
                      : approval === "APPROVED"
                      ? "bg-emerald-100 text-emerald-800"
                      : approval === "REJECTED"
                      ? "bg-red-100 text-red-800"
                      : "bg-amber-100 text-amber-900"
                  }`}
                >
                  {approval}
                </span>
              </p>
              <p className="text-[11px] text-slate-500 mt-1">
                Profile photo (max 60 MB) syncs automatically with your Course Scorecards.
              </p>
            </div>
          </div>
        </div>

        {/* Rich Quick Options Strip */}
        <div className="flex flex-wrap gap-2 pt-1">
          {quickActions.map(([key, label, cls]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`me-hero-pill rounded-full px-4 py-2 text-xs font-semibold transition-colors ${cls}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );

  const views = {
    profile: (
      <div className="space-y-4">
        {profileHero}
        <Profile reloadKey={profileReloadKey} />
      </div>
    ),
    "ai-bot": <MathAiBot />,
    timetable: <StudentTimetableTab />,
    fees: <StudentFeesTab />,
    scorecards: isApproved ? <ScorecardsTab /> : lockedView,
    videos: isApproved ? <Videos /> : lockedView,
    papers: isApproved ? <Files kind="questionPapers" /> : lockedView,
    materials: isApproved ? <Files kind="materials" /> : lockedView,
    tests: isApproved ? <Tests /> : lockedView,
    results: isApproved ? <Results /> : lockedView,
    messages: isApproved ? <Messages /> : lockedView,
    notifications: <Panel className="p-5"><NotificationList items={notes?.items ?? null} reload={loadNotes} /></Panel>,
    face: <FaceUnlockTab />,
    app: <AppDownloadSection compact />,
    password: <Panel className="p-6"><PasswordForm /></Panel>,
  };

  const dockKeys = isApproved
    ? ["profile", "timetable", "materials", "ai-bot"]
    : ["profile", "timetable", "ai-bot", "fees"];
  const dockTabs = dockKeys
    .map((key) => visibleTabs.find(([k]) => k === key))
    .filter(Boolean);

  return (
    <div className="me-student-portal min-h-screen flex bg-[#f6f7fb] text-[#0f172a]">
      <aside className={`${open ? "fixed inset-y-0 left-0 z-50 flex flex-col" : "hidden"} lg:static lg:flex lg:flex-col w-64 bg-white border-r border-slate-200`}>
        <div className="p-5 border-b border-slate-100 flex items-center gap-3">
          <img src={fileUrl("/brand/logo.png")} alt="Math Empire" className="w-10 h-10 rounded-xl object-contain" />
          <span>
            <span className="block font-display text-lg font-bold tracking-wide text-[#0f172a]">MATH EMPIRE</span>
            <span className="inline-block text-[10px] font-bold uppercase tracking-[0.16em] text-[#6d5ce8]" data-testid="panel-name">
              Student Panel
            </span>
          </span>
        </div>
        <nav className="p-3 space-y-1 flex-1 overflow-y-auto">
          {visibleTabs.map(([k, l, Icon]) => (
            <button
              key={k}
              onClick={() => { setTab(k); setOpen(false); }}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-sm font-medium transition-all ${
                tab === k
                  ? "bg-[#7c6dfa] text-white shadow-md shadow-[#7c6dfa]/30"
                  : "text-slate-600 hover:bg-[#f5f3ff] hover:text-[#5b47e0]"
              }`}
              data-testid={`student-tab-${k}`}
            >
              <Icon size={16} /> {l}
              {k === "notifications" && notes?.unread > 0 && (
                <span className={`ml-auto text-[10px] font-bold rounded-full px-1.5 py-0.5 ${tab === k ? "bg-white text-[#5b47e0]" : "bg-[#7c6dfa] text-white"}`}>
                  {notes.unread}
                </span>
              )}
            </button>
          ))}
          <button
            onClick={logout}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-2xl mt-2"
            data-testid="logout-btn"
          >
            <LogOut size={16} /> Sign out
          </button>
        </nav>
      </aside>
      {open && <div className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-xs lg:hidden" onClick={() => setOpen(false)} />}
      <main className="flex-1 p-4 sm:p-6 lg:p-8 min-w-0 space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              className="lg:hidden w-10 h-10 rounded-2xl bg-white border border-slate-200 flex items-center justify-center text-slate-700 shadow-xs"
              onClick={() => setOpen(true)}
              aria-label="Open menu"
            >
              <Menu size={18} />
            </button>
            <PageTitle title={(TABS.find((t) => t[0] === tab) || TABS[0])[1]} sub={`${user.name} · ${user.student_id} · ${approval}`} />
          </div>
          <div className="hidden sm:flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTab("ai-bot")}
              className="rounded-full bg-[#ede9fe] hover:bg-[#ddd6fe] text-[#5b47e0] px-3.5 py-1.5 text-xs font-semibold transition-colors"
            >
              3D AI Tutor
            </button>
            <button
              type="button"
              onClick={() => setTab("notifications")}
              className="w-9 h-9 rounded-full bg-white border border-slate-200 flex items-center justify-center text-slate-600 relative hover:border-[#7c6dfa]"
              aria-label="Notifications"
            >
              <Bell size={16} />
              {(notes?.unread || 0) > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#7c6dfa] text-white text-[10px] font-bold flex items-center justify-center">
                  {notes.unread}
                </span>
              )}
            </button>
          </div>
        </div>
        {notifPerm === "default" && (
          <div className="bg-blue-50 border border-blue-200 text-blue-900 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
            <span>Enable compulsory <b>Camera</b> &amp; <b>Notification</b> permissions for Face Lock, fee reminders, and exam alerts.</span>
            <div className="flex gap-2">
              <button type="button" onClick={requestCameraQuick} className="px-3 py-1.5 rounded-lg bg-white border border-blue-300 text-blue-800 font-semibold hover:bg-blue-100">
                Allow Camera
              </button>
              <button type="button" onClick={requestNotifications} className="px-3 py-1.5 rounded-lg bg-[#1d4ed8] text-white font-semibold hover:bg-blue-700">
                Allow Notifications
              </button>
            </div>
          </div>
        )}
        {views[tab] || views.profile}
        {dockTabs.length > 0 && (
          <div className="lg:hidden fixed bottom-4 left-1/2 -translate-x-1/2 z-40 pointer-events-auto">
            <nav
              aria-label="Quick student navigation"
              className="me-mobile-dock flex items-center gap-1.5 rounded-full bg-[#18181b] px-2.5 py-2 shadow-[0_18px_40px_rgba(15,23,42,0.32)] border border-white/10"
            >
              {dockTabs.map(([k, l, Icon]) => {
                const active = tab === k;
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setTab(k)}
                    aria-label={l}
                    title={l}
                    className={`h-11 px-3.5 rounded-full flex items-center justify-center gap-1.5 text-xs font-semibold transition-all ${
                      active ? "is-active bg-white text-[#18181b] shadow-sm" : "text-white/75 hover:text-white"
                    }`}
                  >
                    <Icon size={18} />
                    {active && <span className="max-w-[70px] truncate">{l.split(" ")[0]}</span>}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => setOpen(true)}
                aria-label="More options"
                title="All Sections"
                className="h-11 w-11 rounded-full flex items-center justify-center text-white/80 hover:text-white transition-colors"
              >
                <Menu size={18} />
              </button>
            </nav>
          </div>
        )}
      </main>
      <WarningPopup />
      <LiveNotificationWatcher />
      {showFacePrompt && (
        <div className="fixed inset-0 z-[1000] bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white text-[#0f172a] border border-slate-200 rounded-3xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-[#ede9fe] text-[#6d5ce8] flex items-center justify-center shrink-0">
                <ScanFace size={26} />
              </div>
              <div>
                <h3 className="font-display text-xl font-bold">Set Up Face Lock?</h3>
                <p className="text-xs text-[#64748b]">Quick &amp; secure sign-in for your Student Portal</p>
              </div>
            </div>
            <p className="text-sm text-[#475569] leading-relaxed">
              You have not set up Face Lock yet. Would you like to enable it now? In the mobile app, make sure <b>Camera</b> and <b>Notifications</b> permissions are allowed in your phone settings.
            </p>
            <div className="flex flex-wrap gap-2.5 justify-end pt-1">
              <button
                type="button"
                onClick={() => {
                  sessionStorage.setItem("me_face_prompt_dismissed", "1");
                  setShowFacePrompt(false);
                }}
                className="px-4 py-2 rounded-2xl border border-slate-300 text-sm text-slate-700 hover:bg-slate-100"
              >
                Maybe Later
              </button>
              <button
                type="button"
                onClick={() => {
                  sessionStorage.setItem("me_face_prompt_dismissed", "1");
                  setShowFacePrompt(false);
                  requestCameraQuick();
                  requestNotifications();
                  setTab("face");
                }}
                className="px-4 py-2 rounded-2xl bg-[#7c6dfa] text-white text-sm font-semibold hover:bg-[#5b47e0] inline-flex items-center gap-1.5"
              >
                <ScanFace size={16} /> Set Up Face Lock
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
