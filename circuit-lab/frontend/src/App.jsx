import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { AnimatePresence } from "framer-motion";
import { AuthProvider } from "./context/AuthContext";
import { PerformanceProvider, usePerformance } from "./context/PerformanceContext";
import ProtectedRoute from "./components/ProtectedRoute";
import AdminRoute from "./components/AdminRoute";
import CustomCursor from "./components/CustomCursor";
import PageTransition from "./components/PageTransition";
import { ZapIcon } from "./components/icons/SvgIcons";

// Code splitting / Lazy-loaded route chunks
const Login = lazy(() => import("./pages/Login"));
const Register = lazy(() => import("./pages/Register"));
const VerifyEmail = lazy(() => import("./pages/VerifyEmail"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Components = lazy(() => import("./pages/Components"));
const Builder = lazy(() => import("./pages/Builder"));
const Tutorials = lazy(() => import("./pages/Tutorials"));
const Share = lazy(() => import("./pages/Share"));
const CircuitView = lazy(() => import("./pages/CircuitView"));
const Profile = lazy(() => import("./pages/Profile"));
const FollowList = lazy(() => import("./components/FollowList"));
const PeopleSearch = lazy(() => import("./components/PeopleSearch"));
const Admin = lazy(() => import("./pages/Admin"));
const AdminLogin = lazy(() => import("./pages/AdminLogin"));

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
        <ZapIcon size={18} color="var(--primary)" /> Initializing CircuitLab...
      </div>
    </div>
  );
}

function AnimatedRoutes() {
  const location = useLocation();
  const { isLowEnd } = usePerformance();

  const routesContent = (
    <Suspense fallback={<RouteSuspenseFallback />}>
      <Routes location={location} key={location.pathname}>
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

  // On low devices skip AnimatePresence wait overhead to make page switches instantaneous
  if (isLowEnd) {
    return routesContent;
  }

  return <AnimatePresence mode="wait">{routesContent}</AnimatePresence>;
}

export default function App() {
  return (
    <BrowserRouter>
      <PerformanceProvider>
        <CustomCursor />
        <AuthProvider>
          <AnimatedRoutes />
        </AuthProvider>
      </PerformanceProvider>
    </BrowserRouter>
  );
}
