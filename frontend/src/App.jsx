import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import ActivityLogPage from './pages/ActivityLogPage'
import AskChartPage from './pages/AskChartPage'
import DashboardPage from './pages/DashboardPage'
import DoctorDirectoryPage from './pages/DoctorDirectoryPage'
import DoctorProfilePage from './pages/DoctorProfilePage'
import FollowUpsPage from './pages/FollowUpsPage'
import LandingPage from './pages/LandingPage'
import PatientDirectoryPage from './pages/PatientDirectoryPage'
import PatientProfilePage from './pages/PatientProfilePage'
import PrescriptionPage from './pages/PrescriptionPage'
import PreVisitBriefPage from './pages/PreVisitBriefPage'
import RecordVisitPage from './pages/RecordVisitPage'
import VisitComparisonPage from './pages/VisitComparisonPage'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* The landing page stands alone; "View demo" leads into the app at /dashboard. */}
        <Route path="/" element={<LandingPage />} />
        <Route element={<Layout />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/patients" element={<PatientDirectoryPage />} />
          <Route path="/patients/:patientId" element={<PatientProfilePage />} />
          <Route path="/doctors" element={<DoctorDirectoryPage />} />
          <Route path="/doctors/:doctorId" element={<DoctorProfilePage />} />
          <Route path="/visits/new" element={<RecordVisitPage />} />
          <Route path="/visits/compare" element={<VisitComparisonPage />} />
          <Route path="/prescriptions/new" element={<PrescriptionPage />} />
          <Route path="/briefs" element={<PreVisitBriefPage />} />
          <Route path="/chat" element={<AskChartPage />} />
          <Route path="/follow-ups" element={<FollowUpsPage />} />
          <Route path="/activity-log" element={<ActivityLogPage />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
