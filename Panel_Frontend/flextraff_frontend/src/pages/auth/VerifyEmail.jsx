import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, loginFlow } from "../../lib/apiClient";
import AuthShell, { authButton, authInput } from "./AuthShell";

const RESEND_COOLDOWN_SECS = 60;

// First sign-in only: confirm the emailed code, then set up the authenticator app.
export default function VerifyEmail() {
  const navigate = useNavigate();
  const [flow] = useState(loginFlow.get);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useState(RESEND_COOLDOWN_SECS);

  useEffect(() => {
    if (!flow.emailOtpToken) navigate("/login", { replace: true });
  }, [flow, navigate]);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const verify = async (e) => {
    e.preventDefault();
    setError("");
    setInfo("");
    setLoading(true);
    try {
      const data = await api.verifyEmailCode(loginFlow.get().emailOtpToken, code);
      loginFlow.clear();
      loginFlow.set({ username: data.username, setupToken: data.temp_token });
      navigate("/setup-2fa");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const resend = async () => {
    setError("");
    setInfo("");
    try {
      const data = await api.resendEmailCode(loginFlow.get().emailOtpToken);
      loginFlow.set({ emailOtpToken: data.email_otp_token, emailHint: data.email_hint });
      setInfo(`A new code was sent to ${data.email_hint}.`);
      setCode("");
      setCooldown(RESEND_COOLDOWN_SECS);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <AuthShell title="Check your email" onSubmit={verify}>
      <p className="text-gray-300 text-sm mb-6 text-center">
        We sent a 6-digit code to <span className="font-semibold">{flow.emailHint || "your email"}</span>.
        After this you will set up an authenticator app for future sign-ins.
      </p>
      <label htmlFor="email-code" className="sr-only">Email code</label>
      <input
        id="email-code"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        placeholder="6-digit code"
        value={code}
        onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
        className={`${authInput} text-center tracking-[0.5em] text-lg mb-4`}
        autoFocus
      />
      {error && <p role="alert" className="text-red-400 text-sm mb-4">{error}</p>}
      {info && <p role="status" className="text-green-400 text-sm mb-4">{info}</p>}
      <button type="submit" disabled={loading || code.length !== 6} className={authButton}>
        {loading ? "Verifying…" : "Verify"}
      </button>
      <div className="flex justify-between mt-4 text-sm">
        <button type="button" onClick={() => navigate("/login")} className="text-gray-400 hover:text-gray-200">
          Back to sign in
        </button>
        <button
          type="button"
          onClick={resend}
          disabled={cooldown > 0}
          className="text-yellow-400 hover:text-yellow-300 disabled:text-gray-500"
        >
          {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend code"}
        </button>
      </div>
    </AuthShell>
  );
}
