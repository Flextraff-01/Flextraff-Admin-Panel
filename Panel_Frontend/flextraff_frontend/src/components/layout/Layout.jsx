// Layout route: sidebar + page, rendered once instead of in every page (F24).
import { Suspense } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  Activity, BarChart3, GitBranch, LogOut, Moon, Radio, Settings, ShieldCheck, Table, User, UserPlus, Users,
} from "lucide-react";
import flextraffLogo from "../../assets/flextraff_logo.png";
import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";
import ErrorBoundary from "../ErrorBoundary";
import { RoleBadge, Spinner } from "../ui";

const LINKS = [
  { to: "/dashboard", label: "Analytics", icon: BarChart3 },
  { to: "/traffic-data", label: "Traffic Data", icon: Table },
  { to: "/controls", label: "Controls", icon: Settings },
  { to: "/logs", label: "Logs", icon: Activity },
  { to: "/scanners", label: "Scanners & Devices", icon: Radio },
];
const ADMIN_LINKS = [
  { to: "/junctions", label: "Junctions", icon: GitBranch },
  { to: "/users", label: "Users", icon: Users },
  { to: "/users/new", label: "Create User", icon: UserPlus },
  { to: "/audit", label: "Audit Log", icon: ShieldCheck },
];

export default function Layout() {
  const { darkMode, toggleDarkMode, t } = useTheme();
  const { user, isAdmin, logout } = useAuth();
  const navigate = useNavigate();

  const linkCls = ({ isActive }) =>
    `flex items-center gap-2 p-2 rounded-lg transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400 ${
      isActive
        ? darkMode ? "bg-gray-800 text-yellow-400" : "bg-blue-100 text-blue-800"
        : darkMode ? "hover:bg-gray-800 hover:text-yellow-400" : "hover:bg-blue-50 hover:text-blue-700"
    }`;

  const handleLogout = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  return (
    <div className={`min-h-screen flex ${t.page}`}>
      <aside
        className={`w-64 shrink-0 border-r p-6 flex flex-col justify-between ${
          darkMode ? "bg-gray-900 border-gray-800" : "bg-gray-100 border-gray-300"
        }`}
      >
        <div>
          <div className="flex items-center justify-between mb-8">
            <div className={`flex items-center gap-2 text-xl font-bold ${t.accent}`}>
              <img src={flextraffLogo} alt="" className="w-10 h-10" />
              FlexTraff
            </div>
            <button
              type="button"
              aria-label={darkMode ? "Switch to light theme" : "Switch to dark theme"}
              className={`rounded-full p-2 shadow focus:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400 ${darkMode ? "bg-gray-800" : "bg-white"}`}
              onClick={toggleDarkMode}
            >
              <Moon size={20} aria-hidden="true" color={darkMode ? "#facc15" : "#555"} fill={darkMode ? "#facc15" : "none"} />
            </button>
          </div>

          <nav aria-label="Main" className="space-y-1">
            {LINKS.map(({ to, label, icon: Icon }) => (
              <NavLink key={to} to={to} className={linkCls}>
                <Icon size={18} aria-hidden="true" /> <span>{label}</span>
              </NavLink>
            ))}
            {isAdmin && (
              <>
                <div className={`my-3 border-t ${t.divider}`} />
                {ADMIN_LINKS.map(({ to, label, icon: Icon }) => (
                  <NavLink key={to} to={to} end className={linkCls}>
                    <Icon size={18} aria-hidden="true" /> <span>{label}</span>
                  </NavLink>
                ))}
              </>
            )}
          </nav>
        </div>

        <div className="space-y-3">
          <NavLink to="/account" className={linkCls}>
            <User size={18} aria-hidden="true" />
            <span className="truncate">{user?.full_name}</span>
          </NavLink>
          <div className="px-2"><RoleBadge role={user?.role} /></div>
          <button
            type="button"
            className="flex items-center gap-2 px-2 text-gray-400 hover:text-red-500 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400"
            onClick={handleLogout}
          >
            <LogOut size={18} aria-hidden="true" /> Sign out
          </button>
        </div>
      </aside>

      <main className="flex-1 p-8 overflow-y-auto h-screen">
        <ErrorBoundary>
          <Suspense fallback={<Spinner />}>
            <Outlet />
          </Suspense>
        </ErrorBoundary>
      </main>
    </div>
  );
}
