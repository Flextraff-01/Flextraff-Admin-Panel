// Route guards. These only decide what to render; the backend enforces every
// permission on every request, so editing browser storage gains nothing (F3).
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { Spinner } from "../ui";

export function RequireAuth() {
  const { status, user } = useAuth();
  const location = useLocation();
  if (status === "loading") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-950">
        <Spinner label="Restoring your session…" />
      </div>
    );
  }
  if (status !== "authenticated") return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  // Forced password rotation after an admin set the password (S12)
  if (user?.must_change_password && location.pathname !== "/account") {
    return <Navigate to="/account" replace state={{ forced: true }} />;
  }
  return <Outlet />;
}

export function RequireAdmin() {
  const { isAdmin } = useAuth();
  return isAdmin ? <Outlet /> : <Navigate to="/dashboard" replace />;
}
