import { BrowserRouter, HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import { StudentGuideProvider } from './context/StudentGuideContext.jsx';

import AuthPage from './pages/AuthPage.jsx';
import HomePage from './pages/HomePage.jsx';
import ExploreCareersPage from './pages/ExploreCareersPage.jsx';
import CareerDetailPage from './pages/CareerDetailPage.jsx';
import PracticePage from './pages/PracticePage.jsx';
import ModulesGalleryPage from './pages/ModulesGalleryPage.jsx';
import MyPlanPage from './pages/MyPlanPage.jsx';
import ProfilePage from './pages/ProfilePage.jsx';
import AssessmentsPage from './pages/AssessmentsPage.jsx';
import ResourcesPage from './pages/ResourcesPage.jsx';
import AdminPage from './pages/AdminPage.jsx';

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'grid',
          placeItems: 'center',
          background: 'var(--ivory-bg)',
        }}
      >
        Loading Career Atlas...
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

function PublicOnlyRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (user) return <Navigate to={user.role === 'admin' ? '/admin' : '/home'} replace />;
  return children;
}

export default function App() {
  const Router = import.meta.env.VITE_DEMO_MODE === 'true' ? HashRouter : BrowserRouter;
  return (
    <AuthProvider>
      <StudentGuideProvider>
        <Router>
          <Routes>
            <Route
              path="/login"
              element={
                <PublicOnlyRoute>
                  <AuthPage />
                </PublicOnlyRoute>
              }
            />
            <Route path="/home" element={<ProtectedRoute><HomePage /></ProtectedRoute>} />
            <Route path="/explore" element={<ProtectedRoute><ExploreCareersPage /></ProtectedRoute>} />
            <Route path="/careers/:slug" element={<ProtectedRoute><CareerDetailPage /></ProtectedRoute>} />
            <Route path="/practice" element={<ProtectedRoute><PracticePage /></ProtectedRoute>} />
            <Route path="/modules" element={<ProtectedRoute><ModulesGalleryPage /></ProtectedRoute>} />
            <Route path="/plan" element={<ProtectedRoute><MyPlanPage /></ProtectedRoute>} />
            <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
            <Route path="/assessments" element={<ProtectedRoute><AssessmentsPage /></ProtectedRoute>} />
            <Route path="/assessments/:slug" element={<ProtectedRoute><AssessmentsPage /></ProtectedRoute>} />
            <Route path="/resources" element={<ProtectedRoute><ResourcesPage /></ProtectedRoute>} />
            <Route path="/admin" element={<ProtectedRoute><AdminPage /></ProtectedRoute>} />

            {/* Clean redirects from older paths */}
            <Route path="/overview" element={<Navigate to="/home" replace />} />
            <Route path="/matches" element={<Navigate to="/explore" replace />} />
            <Route path="/matches/:slug" element={<Navigate to="/explore" replace />} />
            <Route path="/roadmap" element={<Navigate to="/plan" replace />} />
            <Route path="/progress" element={<Navigate to="/plan?view=progress" replace />} />
            <Route path="*" element={<Navigate to="/home" replace />} />
          </Routes>
        </Router>
      </StudentGuideProvider>
    </AuthProvider>
  );
}
