import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Toaster } from "@/components/ui/sonner";
import { AuthProvider } from "@/context/AuthContext";
import { I18nProvider } from "@/lib/i18n";
import AdminTicketPage from "@/pages/admin/AdminTicketPage";
import MasterDataPage from "@/pages/admin/MasterDataPage";
import RequireRole from "@/components/common/RequireRole";
import PostLoginRedirect from "@/components/common/PostLoginRedirect";
import Landing from "@/pages/Landing";
import Login from "@/pages/Login";
import Register from "@/pages/Register";
import CitizenShell from "@/pages/citizen/CitizenShell";
import { CitizenHome } from "@/pages/citizen/CitizenHome";
import FeedPage from "@/pages/citizen/FeedPage";
import TrackPage from "@/pages/citizen/TrackPage";
import ReportPage from "@/pages/citizen/ReportPage";
import NotificationsPage from "@/pages/citizen/NotificationsPage";
import CitizenProfile from "@/pages/citizen/CitizenProfile";
import AdminShell from "@/pages/admin/AdminShell";
import { AdminTabPage, AdminMapPage } from "@/pages/admin/AdminPages";
import About from "@/pages/About";
import InsightsPage from "@/pages/admin/InsightsPage";
import WorkerShell from "@/pages/worker/WorkerShell";
import WorkerProfile from "@/pages/worker/WorkerProfile";
import WorkerTasks from "@/pages/worker/WorkerTasks";
import WorkerTaskDetail from "@/pages/worker/WorkerTaskDetail";

function App() {
  return (
    <I18nProvider>
    <AuthProvider>
      <BrowserRouter>
        <PostLoginRedirect />
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Login />} />
          <Route path="/about" element={<About />} />
          <Route path="/register" element={<Register />} />

          <Route path="/citizen" element={<RequireRole role="citizen"><CitizenShell /></RequireRole>}>
            <Route index element={<CitizenHome />} />
            <Route path="report" element={<ReportPage />} />
            <Route path="track" element={<TrackPage />} />
            <Route path="feed" element={<FeedPage />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="profile" element={<CitizenProfile />} />
          </Route>

          <Route path="/admin" element={<RequireRole role="admin"><AdminShell /></RequireRole>}>
            <Route index element={<Navigate to="new" replace />} />
            <Route path="map" element={<AdminMapPage />} />
            <Route path="insights" element={<InsightsPage />} />
            <Route path="ticket/:id" element={<AdminTicketPage />} />
            <Route path="master-data" element={<MasterDataPage />} />
            <Route path=":tab" element={<AdminTabPage />} />
          </Route>

          <Route path="/worker" element={<RequireRole role="worker"><WorkerShell /></RequireRole>}>
            <Route index element={<WorkerTasks />} />
            <Route path="task/:id" element={<WorkerTaskDetail />} />
            <Route path="profile" element={<WorkerProfile />} />
            <Route path="notifications" element={<NotificationsPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
      <Toaster richColors position="top-center" />
    </AuthProvider>
    </I18nProvider>
  );
}

export default App;
