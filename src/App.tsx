import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AuthProvider, useAuth } from './lib/auth'
import Layout from './components/Layout'
import LoginPage from './pages/LoginPage'
import ProjectsPage from './pages/ProjectsPage'
import ProjectPage from './pages/ProjectPage'
import AlbumPage from './pages/AlbumPage'
import SetPage from './pages/SetPage'
import AccountPage from './pages/AccountPage'
import DisplaySettingsPage from './pages/DisplaySettingsPage'

const queryClient = new QueryClient()

function AppRoutes() {
  const { session, loading } = useAuth()
  if (loading) return <div className="p-4 text-neutral-400">Loading…</div>
  if (!session) return <LoginPage />

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<ProjectsPage />} />
        <Route path="projects/:projectId" element={<ProjectPage />} />
        <Route path="albums/:albumId" element={<AlbumPage />} />
        <Route path="sets/:setId" element={<SetPage />} />
        <Route path="projects/:projectId/settings" element={<DisplaySettingsPage key="project" kind="project" />} />
        <Route path="albums/:albumId/settings" element={<DisplaySettingsPage key="album" kind="album" />} />
        <Route path="sets/:setId/settings" element={<DisplaySettingsPage key="set" kind="set" />} />
        <Route path="account" element={<AccountPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  )
}
