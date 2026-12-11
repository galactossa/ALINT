import { lazy, Suspense } from "react";
import { Link, Navigate, Route, Routes } from "react-router-dom";
import LoadingScreen from "./components/LoadingScreen.jsx";
import { useAuth } from "./context/AuthContext.jsx";

const HomePage = lazy(() => import("./pages/HomePage.jsx"));
const AboutPage = lazy(() => import("./pages/AboutPage.jsx"));
const MyLearningPage = lazy(() => import("./pages/MyLearningPage.jsx"));
const AdminDashboardPage = lazy(() => import("./pages/AdminDashboardPage.jsx"));
const FeedbackPage = lazy(() => import("./pages/FeedbackPage.jsx"));
const LoginPage = lazy(() => import("./pages/LoginPage.jsx"));
const ModulePage = lazy(() => import("./pages/ModulePage.jsx"));
const ProfilePage = lazy(() => import("./pages/ProfilePage.jsx"));
const RegisterPage = lazy(() => import("./pages/RegisterPage.jsx"));

function Page({ children }) {
  return <Suspense fallback={<LoadingScreen />}>{children}</Suspense>;
}

function ProtectedRoute({ children, studentOnly = false }) {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen label="Memeriksa sesi..." />;
  if (!user) return <Navigate to="/login" replace />;
  if (studentOnly && user.role === "admin") return <Navigate to="/admin" replace />;
  return <Page>{children}</Page>;
}

function GuestRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen label="Memuat ALINT..." />;
  return user ? <Navigate to={user.role === "admin" ? "/admin" : "/"} replace /> : <Page>{children}</Page>;
}

function AdminRoute() {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen label="Memeriksa akses admin..." />;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== "admin") return <Navigate to="/" replace />;
  return <Page><AdminDashboardPage /></Page>;
}

function NotFound() {
  return (
    <main className="grid min-h-screen place-items-center bg-white px-4 text-center dark:bg-slate-950">
      <div>
        <p className="text-6xl font-black text-royal">404</p>
        <h1 className="mt-3 text-xl font-bold text-slate-800 dark:text-slate-100">Halaman tidak ditemukan</h1>
        <Link to="/" className="mt-5 inline-block font-semibold text-royal hover:underline">Kembali ke ALINT</Link>
      </div>
    </main>
  );
}

export default function App() {
  return (
    <Routes>
      <Route
        path="/login"
        element={<GuestRoute><LoginPage /></GuestRoute>}
      />
      <Route
        path="/register"
        element={<GuestRoute><RegisterPage /></GuestRoute>}
      />
      <Route
        path="/"
        element={<ProtectedRoute studentOnly><HomePage /></ProtectedRoute>}
      />
      <Route
        path="/dashboard"
        element={<ProtectedRoute studentOnly><HomePage /></ProtectedRoute>}
      />
      <Route
        path="/my-learning"
        element={<ProtectedRoute studentOnly><MyLearningPage /></ProtectedRoute>}
      />
      <Route path="/admin" element={<AdminRoute />} />
      <Route
        path="/modul/:id"
        element={<ProtectedRoute><ModulePage /></ProtectedRoute>}
      />
      <Route
        path="/modul/:id/exam"
        element={<ProtectedRoute><ModulePage /></ProtectedRoute>}
      />
      <Route
        path="/profile"
        element={<ProtectedRoute><ProfilePage /></ProtectedRoute>}
      />
      <Route
        path="/feedback"
        element={<ProtectedRoute studentOnly><FeedbackPage /></ProtectedRoute>}
      />
      <Route
        path="/about"
        element={<ProtectedRoute><AboutPage /></ProtectedRoute>}
      />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
