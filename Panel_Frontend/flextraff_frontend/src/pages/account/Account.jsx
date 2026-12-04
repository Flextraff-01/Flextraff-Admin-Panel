import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Banner, Button, Card, Field, PageHeader, RoleBadge } from "../../components/ui";
import { useFeedback } from "../../components/ui/Feedback";
import { PASSWORD_MAX, PASSWORD_MIN } from "../../config";
import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";
import { api } from "../../lib/apiClient";

// Self-service (F21, S12): change your own password, turn 2FA off and on again.
// Users with a temporary password set by an admin are sent here first.
export default function Account() {
  const { user, reload, logout } = useAuth();
  const { t } = useTheme();
  const { toast, confirm } = useFeedback();
  const navigate = useNavigate();
  const forced = useLocation().state?.forced || user?.must_change_password;
  const [pw, setPw] = useState({ current: "", next: "", confirm: "" });
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  const change = async (e) => {
    e.preventDefault();
    setError(null);
    if (pw.next.length < PASSWORD_MIN || pw.next.length > PASSWORD_MAX) {
      return setError(`New password must be ${PASSWORD_MIN}–${PASSWORD_MAX} characters`);
    }
    if (pw.next !== pw.confirm) return setError("New passwords do not match");
    setSaving(true);
    try {
      await api.changeOwnPassword(pw.current, pw.next);
      setPw({ current: "", next: "", confirm: "" });
      toast("Password changed. Your other sessions were signed out.");
      const me = await reload();
      if (!me.must_change_password && forced) navigate("/dashboard", { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const disable2fa = async () => {
    const password = await confirm({
      title: "Turn off two-factor authentication?",
      message: "You will be signed out and asked to set it up again with a new authenticator at your next sign-in.",
      confirmLabel: "Continue",
      danger: true,
      input: { label: "Your password", type: "password", required: true, autoComplete: "current-password" },
    });
    if (!password) return;
    const code = await confirm({
      title: "Confirm with your authenticator",
      message: "Enter the current 6-digit code.",
      confirmLabel: "Turn off 2FA",
      danger: true,
      input: { label: "Code", required: true, autoComplete: "one-time-code" },
    });
    if (!code) return;
    try {
      await api.disable2fa(password, code.replace(/\D/g, ""));
      await logout();
      navigate("/login", { replace: true });
    } catch (err) {
      toast(err.message, "error");
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <PageHeader title="Your account" subtitle={<span>{user?.username} <RoleBadge role={user?.role} /></span>} />
      {forced && <Banner kind="warning">An administrator set your password. Choose a new one to continue.</Banner>}

      <form onSubmit={change} noValidate>
        <Card title="Change password">
          <Banner>{error}</Banner>
          <div className="space-y-4">
            <Field label="Current password">
              {(p) => <input {...p} type="password" autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} />}
            </Field>
            <Field label="New password" hint={`${PASSWORD_MIN}+ characters; not a common password; must not contain your username`}>
              {(p) => <input {...p} type="password" autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} />}
            </Field>
            <Field label="Repeat new password">
              {(p) => <input {...p} type="password" autoComplete="new-password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} />}
            </Field>
          </div>
          <div className="mt-4"><Button type="submit" disabled={saving}>{saving ? "Saving…" : "Change password"}</Button></div>
        </Card>
      </form>

      {!forced && (
        <Card title="Two-factor authentication">
          <p className={`text-sm mb-4 ${t.muted}`}>
            {user?.is_2fa_enabled
              ? "On. Lost your phone? Sign in with a recovery code, or ask an admin to reset 2FA."
              : "Not set up yet; you will be asked to set it up at your next sign-in."}
          </p>
          {user?.is_2fa_enabled && <Button variant="danger" onClick={disable2fa}>Turn off and re-enrol</Button>}
        </Card>
      )}
    </div>
  );
}
