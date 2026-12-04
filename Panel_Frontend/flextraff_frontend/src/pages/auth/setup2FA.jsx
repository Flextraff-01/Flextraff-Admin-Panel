import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { api, loginFlow } from "../../lib/apiClient";
import AuthShell, { authButton, authInput } from "./AuthShell";

// Authenticator setup (F14): QR code plus the secret for manual entry, digits-only
// input, and the one-time recovery codes shown once. Finishing setup signs the
// user in directly; no second code entry.
export default function Setup2FA() {
  const navigate = useNavigate();
  const { completeLogin } = useAuth();
  const [setupToken] = useState(() => loginFlow.get().setupToken);
  const [qr, setQr] = useState(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [recovery, setRecovery] = useState(null);
  const [session, setSession] = useState(null);

  useEffect(() => {
    if (!setupToken) {
      navigate("/login", { replace: true });
      return;
    }
    api.setup2fa(setupToken).then(setQr).catch((err) => setError(`${err.message}. Please sign in again.`));
  }, [setupToken, navigate]);

  const verify = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const data = await api.verify2faSetup(setupToken, code);
      loginFlow.clear(); // the setup token is single-purpose; drop it now
      setRecovery(data.recovery_codes);
      setSession(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const finish = async () => {
    const me = await completeLogin(session);
    navigate(me.must_change_password ? "/account" : "/dashboard", { replace: true });
  };

  if (recovery) {
    return (
      <AuthShell title="Save your recovery codes" onSubmit={(e) => { e.preventDefault(); finish(); }}>
        <p className="text-gray-300 text-sm mb-4">
          Each code signs you in once if you lose your phone. Store them somewhere safe; they are not shown again.
        </p>
        <ul className="grid grid-cols-2 gap-2 font-mono text-center mb-6">
          {recovery.map((c) => <li key={c} className="bg-gray-800 rounded p-2">{c}</li>)}
        </ul>
        <button type="submit" className={authButton}>I have saved them — continue</button>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Set up two-factor authentication" onSubmit={verify}>
      {qr && (
        <>
          <img src={qr.qr_code} alt="QR code for your authenticator app" className="w-56 h-56 mx-auto mb-4 bg-white p-2 rounded-lg" />
          <p className="text-gray-300 text-sm mb-2 text-center">Scan with Google Authenticator, Microsoft Authenticator or similar.</p>
          <p className="text-gray-400 text-xs mb-6 text-center break-all">
            Can't scan? Enter this key manually: <span className="font-mono text-gray-200">{qr.secret}</span>
          </p>
        </>
      )}
      <label htmlFor="totp" className="sr-only">Authenticator code</label>
      <input
        id="totp"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        placeholder="6-digit code from the app"
        value={code}
        onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
        className={`${authInput} text-center tracking-[0.3em] mb-4`}
      />
      {error && <p role="alert" className="text-red-400 text-sm mb-4">{error}</p>}
      <button type="submit" disabled={loading || code.length !== 6 || !qr} className={authButton}>
        {loading ? "Verifying…" : "Verify and enable"}
      </button>
    </AuthShell>
  );
}
