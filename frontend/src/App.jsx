import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import AskChartPage from './pages/AskChartPage'
import DashboardPage from './pages/DashboardPage'
import FollowUpsPage from './pages/FollowUpsPage'
import PatientDirectoryPage from './pages/PatientDirectoryPage'
import PatientProfilePage from './pages/PatientProfilePage'
import PreVisitBriefPage from './pages/PreVisitBriefPage'
import RecordVisitPage from './pages/RecordVisitPage'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/patients" element={<PatientDirectoryPage />} />
          <Route path="/patients/:patientId" element={<PatientProfilePage />} />
          <Route path="/visits/new" element={<RecordVisitPage />} />
          <Route path="/briefs" element={<PreVisitBriefPage />} />
          <Route path="/chat" element={<AskChartPage />} />
          <Route path="/follow-ups" element={<FollowUpsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
