import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { api, loginFlow } from "../../lib/apiClient";
import AuthShell, { authButton, authInput } from "./AuthShell";

// Step 2 of sign-in. Sends the pre-2FA token from step 1 in the POST body, never
// the username in a query string (F14, S2). A recovery code works instead of a
// TOTP code if the phone is lost.
export default function Verify2FA() {
  const navigate = useNavigate();
  const { completeLogin } = useAuth();
  const [preToken] = useState(() => loginFlow.get().pre2faToken);
  const [useRecovery, setUseRecovery] = useState(false);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!preToken) navigate("/login", { replace: true });
  }, [preToken, navigate]);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const session = await api.loginWith2fa(preToken, useRecovery ? { recoveryCode: code.trim() } : { code });
      const me = await completeLogin(session);
      navigate(me.must_change_password ? "/account" : "/dashboard", { replace: true });
    } catch (err) {
      setError(err.status === 401 && err.message.includes("expired") ? "Sign-in expired. Start again." : err.message);
    } finally {
      setLoading(false);
    }
  };

  const valid = useRecovery ? code.trim().length >= 8 : code.length === 6;

  return (
    <AuthShell title={useRecovery ? "Enter a recovery code" : "Enter your authenticator code"} onSubmit={submit}>
      <label htmlFor="otp" className="sr-only">{useRecovery ? "Recovery code" : "Authenticator code"}</label>
      <input
        id="otp"
        inputMode={useRecovery ? "text" : "numeric"}
        autoComplete="one-time-code"
        maxLength={useRecovery ? 12 : 6}
        placeholder={useRecovery ? "xxxx-xxxx" : "6-digit code"}
        value={code}
        onChange={(e) => setCode(useRecovery ? e.target.value : e.target.value.replace(/\D/g, ""))}
        className={`${authInput} text-center tracking-[0.3em] mb-4`}
        autoFocus
      />
      {error && <p role="alert" className="text-red-400 text-sm mb-4">{error}</p>}
      <button type="submit" disabled={loading || !valid} className={authButton}>
        {loading ? "Verifying…" : "Verify"}
      </button>
      <div className="flex justify-between mt-4 text-sm">
        <button type="button" onClick={() => navigate("/login")} className="text-gray-400 hover:text-gray-200">
          Back to sign in
        </button>
        <button
          type="button"
          onClick={() => { setUseRecovery((v) => !v); setCode(""); setError(""); }}
          className="text-yellow-400 hover:text-yellow-300"
        >
          {useRecovery ? "Use authenticator code" : "Lost your phone? Use a recovery code"}
        </button>
      </div>
    </AuthShell>
  );
}
