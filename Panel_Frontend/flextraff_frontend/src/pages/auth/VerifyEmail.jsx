import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { API_BASE as API_URL } from "../../lib/apiClient";

const RESEND_COOLDOWN_SECS = 60;

// First login only: the backend has emailed a 6-digit code. Once it is
// verified we get the token for authenticator (QR) setup.
export default function VerifyEmail() {
  const navigate = useNavigate();
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useState(RESEND_COOLDOWN_SECS);
  const emailHint = localStorage.getItem("email_hint") || "your email";

  useEffect(() => {
    if (!localStorage.getItem("email_otp_token")) navigate("/login");
  }, [navigate]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const verify = async (e) => {
    e.preventDefault();
    setError("");
    setInfo("");
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/auth/2fa/email/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email_otp_token: localStorage.getItem("email_otp_token"),
          code: code.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Invalid code");

      localStorage.removeItem("email_otp_token");
      localStorage.removeItem("email_hint");
      localStorage.setItem("temp_username", data.username);
      localStorage.setItem("temp_token", data.temp_token);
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
      const res = await fetch(`${API_URL}/auth/2fa/email/resend`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email_otp_token: localStorage.getItem("email_otp_token") }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Could not resend the code");

      localStorage.setItem("email_otp_token", data.email_otp_token);
      localStorage.setItem("email_hint", data.email_hint);
      setInfo(`A new code was sent to ${data.email_hint}.`);
      setCode("");
      setCooldown(RESEND_COOLDOWN_SECS);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="min-h-screen bg-gray-950 flex items-center justify-center">
      <form
        onSubmit={verify}
        className="bg-gray-900 p-8 rounded-2xl w-[400px] border border-gray-700"
      >
        <h1 className="text-2xl font-bold text-yellow-400 mb-2 text-center">
          Check your email
        </h1>
        <p className="text-gray-300 text-sm mb-6 text-center">
          We sent a 6-digit code to <span className="font-semibold">{emailHint}</span>.
          After this you'll set up an authenticator app for future logins.
        </p>

        <input
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          placeholder="6-digit code"
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
          className="w-full p-3 rounded-lg bg-gray-800 text-white text-center tracking-[0.5em] text-lg border border-gray-700 mb-4 focus:outline-none focus:ring-2 focus:ring-yellow-400"
          autoFocus
          required
        />

        {error && <p className="text-red-400 text-sm mb-4">{error}</p>}
        {info && <p className="text-green-400 text-sm mb-4">{info}</p>}

        <button
          type="submit"
          disabled={loading || code.length !== 6}
          className="w-full bg-yellow-500 hover:bg-yellow-600 text-black font-semibold py-3 rounded-lg disabled:opacity-60"
        >
          {loading ? "Verifying..." : "Verify"}
        </button>

        <div className="flex justify-between mt-4 text-sm">
          <button
            type="button"
            onClick={() => navigate("/login")}
            className="text-gray-400 hover:text-gray-200"
          >
            Back to login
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
      </form>
    </div>
  );
}
