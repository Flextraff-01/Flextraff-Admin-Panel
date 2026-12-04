import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { RequireAdmin, RequireAuth } from "./components/auth/ProtectedRoute";
import ErrorBoundary from "./components/ErrorBoundary";
import Layout from "./components/layout/Layout";
import { Spinner } from "./components/ui";
import { FeedbackProvider } from "./components/ui/Feedback";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { ThemeProvider } from "./context/ThemeContext";

// Code-split every page (F25)
const Login = lazy(() => import("./pages/auth/Login"));
const VerifyEmail = lazy(() => import("./pages/auth/VerifyEmail"));
const Setup2FA = lazy(() => import("./pages/auth/Setup2FA"));
const Verify2FA = lazy(() => import("./pages/auth/Verify2FA"));
const Dashboard = lazy(() => import("./pages/dashboard/Dashboard"));
const TrafficData = lazy(() => import("./pages/dashboard/TrafficData"));
const Controls = lazy(() => import("./pages/traffic/Controls"));
const Logs = lazy(() => import("./pages/traffic/Logs"));
const Scanners = lazy(() => import("./pages/traffic/Scanners"));
const Junctions = lazy(() => import("./pages/traffic/Junctions"));
const Users = lazy(() => import("./pages/users/Users"));
const UserDetail = lazy(() => import("./pages/users/UserDetail"));
const CreateUser = lazy(() => import("./pages/users/CreateUser"));
const AuditLog = lazy(() => import("./pages/users/AuditLog"));
const Account = lazy(() => import("./pages/account/Account"));
const NotFound = lazy(() => import("./pages/NotFound"));

function Home() {
  const { status } = useAuth();
  if (status === "loading") return <Spinner />;
  return <Navigate to={status === "authenticated" ? "/dashboard" : "/login"} replace />;
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <FeedbackProvider>
          <BrowserRouter>
            <ErrorBoundary>
              <Suspense fallback={<div className="p-8"><Spinner /></div>}>
                <Routes>
                  <Route path="/" element={<Home />} />
                  <Route path="/login" element={<Login />} />
                  <Route path="/verify-email" element={<VerifyEmail />} />
                  <Route path="/setup-2fa" element={<Setup2FA />} />
                  <Route path="/verify-2fa" element={<Verify2FA />} />

                  <Route element={<RequireAuth />}>
                    <Route element={<Layout />}>
                      <Route path="/dashboard" element={<Dashboard />} />
                      <Route path="/traffic-data" element={<TrafficData />} />
                      <Route path="/controls" element={<Controls />} />
                      <Route path="/logs" element={<Logs />} />
                      <Route path="/scanners" element={<Scanners />} />
                      <Route path="/account" element={<Account />} />
                      <Route element={<RequireAdmin />}>
                        <Route path="/junctions" element={<Junctions />} />
                        <Route path="/users" element={<Users />} />
                        <Route path="/users/new" element={<CreateUser />} />
                        <Route path="/users/:userId" element={<UserDetail />} />
                        <Route path="/audit" element={<AuditLog />} />
                      </Route>
                      <Route path="*" element={<NotFound />} />
                    </Route>
                  </Route>
                </Routes>
              </Suspense>
            </ErrorBoundary>
          </BrowserRouter>
        </FeedbackProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
