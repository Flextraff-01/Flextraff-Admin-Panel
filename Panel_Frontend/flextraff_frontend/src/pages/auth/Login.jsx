import { useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import logo from "../../assets/flextraff_logo.png";
import { useAuth } from "../../context/AuthContext";
import { api, loginFlow } from "../../lib/apiClient";
import AuthShell, { authButton, authInput, authLabel } from "./AuthShell";

// One sign-in path for everyone: the old separate "Admin Login" button ran the
// same request and has been removed (F16).
export default function Login() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const { status, completeLogin } = useAuth();
  const navigate = useNavigate();

  useEffect(() => loginFlow.clear(), []);

  if (status === "authenticated") return <Navigate to="/dashboard" replace />;

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    if (!username.trim() || !password) {
      setError("Enter your username and password.");
      return;
    }
    setLoading(true);
    try {
      const data = await api.login(username.trim(), password);
      if (data.requires_email_otp) {
        loginFlow.set({ username: data.username, emailOtpToken: data.email_otp_token, emailHint: data.email_hint });
        navigate("/verify-email");
      } else if (data.requires_2fa) {
        loginFlow.set({ username: data.username, pre2faToken: data.pre_2fa_token });
        navigate("/verify-2fa");
      } else if (data.access_token) {
        const me = await completeLogin(data); // only when 2FA is switched off locally
        navigate(me.must_change_password ? "/account" : "/dashboard");
      }
    } catch (err) {
      setError(err.message || "Sign-in failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid md:grid-cols-2 min-h-screen">
      <div className="hidden md:flex items-center justify-center bg-white p-6">
        <img src={logo} alt="FlexTraff" className="max-h-[80%] object-contain" />
      </div>
      <AuthShell title="FlexTraff sign in" onSubmit={handleLogin}>
        <div className="mb-5">
          <label htmlFor="username" className={authLabel}>Username</label>
          <input
            id="username"
            autoComplete="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className={authInput}
            required
          />
        </div>
        <div className="mb-4">
          <label htmlFor="password" className={authLabel}>Password</label>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={authInput}
            required
          />
        </div>
        {error && <p role="alert" className="text-red-400 text-sm mb-4">{error}</p>}
        <button type="submit" disabled={loading} className={authButton}>
          {loading ? "Signing in…" : "Sign in"}
        </button>
        <p className="text-xs text-gray-500 text-center mt-6">Authorized access only. Forgot your password? Ask an administrator to reset it.</p>
      </AuthShell>
    </div>
  );
}
