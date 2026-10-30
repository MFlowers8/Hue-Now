import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export default function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth()

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-neutral-950 text-white">
        <div className="animate-pulse text-lg font-medium tracking-wide">Loading HUE&NOW...</div>
      </div>
    )
  }

  if (!user) return <Navigate to="/splash" replace />

  return <>{children}</>
}