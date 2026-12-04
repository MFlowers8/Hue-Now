import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import ProtectedRoute from "./components/ProtectedRoute";
import PublicOnlyRoute from "./components/PublicOnlyRoute";
import AppLayout from "./components/AppLayout";

// Pages
import SplashScreen from "./pages/SplashScreen";
import LoginPage from "./pages/LoginPage";
import SignUpPage from "./pages/SignUpPage";
import HomePage from "./pages/HomePage";
import ColorRevealPage from "./pages/ColorRevealPage";
import CameraPage from "./pages/CameraPage";
import ComparePage from "./pages/ComparePage";
import GridPage from "./pages/GridPage";
import ProfilePage from "./pages/ProfilePage";
import DayDetailPage from "./pages/DayDetailPage";
import SettingsPage from "./pages/SettingsPage";

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public-Only Routes */}
          <Route
            path="/splash"
            element={
              <PublicOnlyRoute>
                <SplashScreen />
              </PublicOnlyRoute>
            }
          />
          <Route
            path="/login"
            element={
              <PublicOnlyRoute>
                <LoginPage />
              </PublicOnlyRoute>
            }
          />
          <Route
            path="/signup"
            element={
              <PublicOnlyRoute>
                <SignUpPage />
              </PublicOnlyRoute>
            }
          />

          {/* ALL Protected Routes — AppLayout decides whether to show BottomNav */}
          <Route
            element={
              <ProtectedRoute>
                <AppLayout />
              </ProtectedRoute>
            }
          >
            {/* BottomNav VISIBLE */}
            <Route path="/" element={<HomePage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/history/:date" element={<DayDetailPage />} />
            <Route path="/settings" element={<SettingsPage />} />

            {/* BottomNav HIDDEN (full-screen experiences) */}
            <Route path="/camera" element={<CameraPage />} />
            <Route path="/reveal" element={<ColorRevealPage />} />
            <Route path="/compare" element={<ComparePage />} />
            <Route path="/grid" element={<GridPage />} />
            <Route path="/grid/:date" element={<GridPage />} />
          </Route>

          {/* Catch-all */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
