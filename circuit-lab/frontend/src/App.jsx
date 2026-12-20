import { lazy, Suspense, useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { PerformanceProvider } from "./context/PerformanceContext";
import ProtectedRoute from "./components/ProtectedRoute";
import AdminRoute from "./components/AdminRoute";
import CustomCursor from "./components/CustomCursor";
import PageTransition from "./components/PageTransition";
import { ZapIcon } from "./components/icons/SvgIcons";

// Code splitting / Lazy-loaded route chunks
const loadLogin = () => import("./pages/Login");
const loadRegister = () => import("./pages/Register");
const loadVerifyEmail = () => import("./pages/VerifyEmail");
const loadDashboard = () => import("./pages/Dashboard");
const loadComponents = () => import("./pages/Components");
const loadBuilder = () => import("./pages/Builder");
const loadTutorials = () => import("./pages/Tutorials");
const loadShare = () => import("./pages/Share");
const loadCircuitView = () => import("./pages/CircuitView");
const loadProfile = () => import("./pages/Profile");
const loadFollowList = () => import("./components/FollowList");
const loadPeopleSearch = () => import("./components/PeopleSearch");
const loadAdmin = () => import("./pages/Admin");
const loadAdminLogin = () => import("./pages/AdminLogin");

const Login = lazy(loadLogin);
const Register = lazy(loadRegister);
const VerifyEmail = lazy(loadVerifyEmail);
const Dashboard = lazy(loadDashboard);
const Components = lazy(loadComponents);
const Builder = lazy(loadBuilder);
const Tutorials = lazy(loadTutorials);
const Share = lazy(loadShare);
const CircuitView = lazy(loadCircuitView);
const Profile = lazy(loadProfile);
const FollowList = lazy(loadFollowList);
const PeopleSearch = lazy(loadPeopleSearch);
const Admin = lazy(loadAdmin);
const AdminLogin = lazy(loadAdminLogin);

function RouteSuspenseFallback() {
  return (
    <div
      style={{
        display: "grid",
        placeItems: "center",
        minHeight: "70vh",
        color: "var(--primary)",
        fontFamily: "var(--font-display)",
        fontSize: 13,
        letterSpacing: "0.05em",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <ZapIcon size={18} color="var(--primary)" /> Loading CircuitLab...
      </div>
    </div>
  );
}

// Prefetch primary authenticated routes during idle time so clicking nav links is instant
function RoutePrefetcher() {
  useEffect(() => {
    const saveData = Boolean(navigator.connection && navigator.connection.saveData);
    if (saveData) return;

    const prefetch = () => {
      loadDashboard().catch(() => {});
      loadComponents().catch(() => {});
      loadBuilder().catch(() => {});
      loadShare().catch(() => {});
    };

    if ("requestIdleCallback" in window) {
      const id = window.requestIdleCallback(prefetch, { timeout: 2500 });
      return () => window.cancelIdleCallback(id);
    }
    const t = setTimeout(prefetch, 1200);
    return () => clearTimeout(t);
  }, []);
  return null;
}

function AppRoutes() {
  const location = useLocation();

  return (
    <Suspense fallback={<RouteSuspenseFallback />}>
      <Routes location={location}>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<PageTransition><Login /></PageTransition>} />
        <Route path="/register" element={<PageTransition><Register /></PageTransition>} />
        <Route path="/verify-email" element={<PageTransition><VerifyEmail /></PageTransition>} />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <PageTransition><Dashboard /></PageTransition>
            </ProtectedRoute>
          }
        />
        <Route
          path="/components"
          element={
            <ProtectedRoute>
              <PageTransition><Components /></PageTransition>
            </ProtectedRoute>
          }
        />
        <Route
          path="/builder"
          element={
            <ProtectedRoute>
              <PageTransition><Builder /></PageTransition>
            </ProtectedRoute>
          }
        />
        <Route
          path="/builder/:id"
          element={
            <ProtectedRoute>
              <PageTransition><Builder /></PageTransition>
            </ProtectedRoute>
          }
        />
        <Route
          path="/tutorials"
          element={
            <ProtectedRoute>
              <PageTransition><Tutorials /></PageTransition>
            </ProtectedRoute>
          }
        />
        <Route
          path="/share"
          element={
            <ProtectedRoute>
              <PageTransition><Share /></PageTransition>
            </ProtectedRoute>
          }
        />
        <Route
          path="/circuits/:id"
          element={
            <ProtectedRoute>
              <PageTransition><CircuitView /></PageTransition>
            </ProtectedRoute>
          }
        />
        <Route
          path="/u/:username"
          element={
            <ProtectedRoute>
              <PageTransition><Profile /></PageTransition>
            </ProtectedRoute>
          }
        />
        <Route
          path="/u/:username/followers"
          element={
            <ProtectedRoute>
              <PageTransition><FollowList /></PageTransition>
            </ProtectedRoute>
          }
        />
        <Route
          path="/u/:username/following"
          element={
            <ProtectedRoute>
              <PageTransition><FollowList /></PageTransition>
            </ProtectedRoute>
          }
        />
        <Route
          path="/people"
          element={
            <ProtectedRoute>
              <PageTransition><PeopleSearch /></PageTransition>
            </ProtectedRoute>
          }
        />
        <Route path="/admin/login" element={<PageTransition><AdminLogin /></PageTransition>} />
        <Route
          path="/admin"
          element={
            <AdminRoute>
              <PageTransition><Admin /></PageTransition>
            </AdminRoute>
          }
        />
        <Route
          path="/admin/*"
          element={
            <AdminRoute>
              <PageTransition><Admin /></PageTransition>
            </AdminRoute>
          }
        />
      </Routes>
    </Suspense>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <PerformanceProvider>
        <CustomCursor />
        <RoutePrefetcher />
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </PerformanceProvider>
    </BrowserRouter>
  );
}
