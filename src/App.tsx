import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import ProtectedRoute from './components/ProtectedRoute'
import PublicOnlyRoute from './components/PublicOnlyRoute'

// Pages
import SplashScreen from './pages/SplashScreen'
import LoginPage from './pages/LoginPage'
import SignUpPage from './pages/SignUpPage'
import HomePage from './pages/HomePage'
import ColorRevealPage from './pages/ColorRevealPage'
import CameraPage from './pages/CameraPage'
import ComparePage from './pages/ComparePage'
import GridPage from './pages/GridPage'
import ProfilePage from './pages/ProfilePage'
import DayDetailPage from './pages/DayDetailPage'
import SettingsPage from './pages/SettingsPage'

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public / Onboarding Routes (Redirect to Home if already logged in) */}
          <Route path="/splash" element={
            <PublicOnlyRoute><SplashScreen /></PublicOnlyRoute>
          } />
          <Route path="/login" element={
            <PublicOnlyRoute><LoginPage /></PublicOnlyRoute>
          } />
          <Route path="/signup" element={
            <PublicOnlyRoute><SignUpPage /></PublicOnlyRoute>
          } />

          {/* Protected Main App Routes (Must be logged in) */}
          <Route path="/" element={
            <ProtectedRoute><HomePage /></ProtectedRoute>
          } />
          <Route path="/reveal" element={
            <ProtectedRoute><ColorRevealPage /></ProtectedRoute>
          } />
          <Route path="/camera" element={
            <ProtectedRoute><CameraPage /></ProtectedRoute>
          } />
          <Route path="/compare" element={
            <ProtectedRoute><ComparePage /></ProtectedRoute>
          } />
          <Route path="/grid" element={
            <ProtectedRoute><GridPage /></ProtectedRoute>
          } />
          <Route path="/profile" element={
            <ProtectedRoute><ProfilePage /></ProtectedRoute>
          } />
          <Route path="/history/:date" element={
            <ProtectedRoute><DayDetailPage /></ProtectedRoute>
          } />
          <Route path="/settings" element={
            <ProtectedRoute><SettingsPage /></ProtectedRoute>
          } />

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}

export default App