import { Navigate, Route, Routes } from 'react-router-dom'
import PublicLayout from './layouts/PublicLayout'
import AdminLayout from './layouts/AdminLayout'
import PatientLayout from './layouts/PatientLayout'
import LandingPage from './pages/LandingPage'
import BookingPage from './pages/BookingPage'
import TrackingPage from './pages/TrackingPage'
import AdminLoginPage from './pages/AdminLoginPage'
import AdminDashboardPage from './pages/AdminDashboardPage'
import AdminAppointmentsPage from './pages/AdminAppointmentsPage'
import AdminSchedulePage from './pages/AdminSchedulePage'
import { PatientLoginPage, PatientRegisterPage, PatientForgotPasswordPage } from './pages/PatientAuthPages'
import { PatientDashboardPage, PatientAppointmentsPage, PatientProfilePage } from './pages/PatientDashboardPages'

export default function App() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route path="/" element={<LandingPage />} />
        <Route path="/book" element={<BookingPage />} />
        <Route path="/track" element={<TrackingPage />} />
        <Route path="/login" element={<PatientLoginPage />} />
        <Route path="/register" element={<PatientRegisterPage />} />
        <Route path="/forgot-password" element={<PatientForgotPasswordPage />} />
      </Route>

      <Route path="/patient" element={<PatientLayout />}>
        <Route path="dashboard" element={<PatientDashboardPage />} />
        <Route path="appointments" element={<PatientAppointmentsPage />} />
        <Route path="profile" element={<PatientProfilePage />} />
      </Route>

      <Route path="/admin-portal" element={<AdminLoginPage />} />
      <Route path="/admin-portal/dashboard" element={<AdminLayout />}>
        <Route index element={<AdminDashboardPage />} />
        <Route path="appointments" element={<AdminAppointmentsPage />} />
        <Route path="schedule" element={<AdminSchedulePage />} />
      </Route>

      <Route path="/admin" element={<Navigate to="/admin-portal" replace />} />
      <Route path="/admin/login" element={<Navigate to="/admin-portal" replace />} />
      <Route path="/patient/login" element={<Navigate to="/login" replace />} />
      <Route path="/patient/register" element={<Navigate to="/register" replace />} />
      <Route path="/patient/forgot-password" element={<Navigate to="/forgot-password" replace />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
