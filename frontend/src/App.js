import "@/App.css";
import { HashRouter, Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "sonner";
import { AuthProvider, useAuth } from "./lib/auth";
import { SiteProvider } from "./lib/site";
import PublicLayout from "./components/site/PublicLayout";
import PublicPage from "./pages/PublicPage";
import CourseDetail from "./pages/CourseDetail";
import Admission from "./pages/Admission";
import Login from "./pages/Login";
import ResetPassword from "./pages/ResetPassword";
import ChangePassword from "./pages/ChangePassword";
import Dashboard from "./pages/dash/Dashboard";
import StudentPanel from "./pages/student/StudentPanel";
import ExamRoom from "./pages/student/ExamRoom";
import SitePreview from "./pages/SitePreview";
import MaintenancePage from "./MaintenancePage";
import MaintenanceGate from "./MaintenanceGate";
import OfficialAppPage from "./pages/OfficialAppPage";
import AdminScannerApp from "./pages/AdminScannerApp";
import PaperScannerApp from "./pages/PaperScannerApp";
import LogoLoader from "./components/LogoLoader";
function Guard({ children, student }) {
  const { user } = useAuth();
  if (user === null) return <LogoLoader text="Verifying session…" />;
  if (!user) return <Navigate to="/login" replace />;
  if (user.must_change_password) return <Navigate to="/change-password" replace />;
  if (student && user.role !== "student") return <Navigate to="/dashboard" replace />;
  if (!student && user.role === "student") return <Navigate to="/student" replace />;
  return children;
}

function MasterAccessStudentNotice() {
  const { user, exitMasterAccess } = useAuth();
  if (!user || !user._master_access || user.role !== "student") return null;
  const fromScanner = sessionStorage.getItem("me_return_to_scanner") === "1";

  return (
    <div className="sticky top-0 z-[200] flex flex-wrap items-center justify-center gap-3 border-b border-violet-200 bg-white/95 backdrop-blur px-4 py-2.5 text-slate-800 shadow-sm">
      <span className="text-xs sm:text-sm font-medium">
        {fromScanner ? "Scanner Session active · Temporary View" : "Master Access active · Temporary session"}
      </span>
      <button
        type="button"
        onClick={exitMasterAccess}
        className="rounded-full bg-[#7c6dfa] text-white px-4 py-1 text-xs font-semibold hover:bg-[#6959f5]"
      >
        {fromScanner ? "← Return to Scanner" : "Exit Master Access"}
      </button>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <SiteProvider>
        <HashRouter>
          <MasterAccessStudentNotice />
          <Routes>
           <Route
  element={
    <MaintenanceGate>
      <PublicLayout />
    </MaintenanceGate>
  }
>
              <Route index element={<PublicPage />} />
              <Route path="admission" element={<Admission />} />
              <Route path="course/:id" element={<CourseDetail />} />
              <Route path=":slug" element={<PublicPage />} />
            </Route>
            <Route path="/site-preview" element={<SitePreview />} />
            <Route path="/app" element={<OfficialAppPage />} />
            <Route path="/admin-scanner-app" element={<AdminScannerApp />} />
            <Route path="/paper-scanner-app" element={<PaperScannerApp />} />
            <Route path="/maintenance" element={<MaintenancePage />} />
            <Route path="/login" element={<Login />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/change-password" element={<ChangePassword />} />
            <Route path="/dashboard/*" element={<Guard><Dashboard /></Guard>} />
<Route
  path="/student"
  element={
    <MaintenanceGate>
      <Guard student>
        <StudentPanel />
      </Guard>
    </MaintenanceGate>
  }
/>

<Route
  path="/student/exam/:id"
  element={
    <MaintenanceGate>
      <Guard student>
        <ExamRoom />
      </Guard>
    </MaintenanceGate>
  }
/>
          </Routes>
        </HashRouter>
        <Toaster richColors position="bottom-right" theme="dark" />
      </SiteProvider>
    </AuthProvider>
  );
}

