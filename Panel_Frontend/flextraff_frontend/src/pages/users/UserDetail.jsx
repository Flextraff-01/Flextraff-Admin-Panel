import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Banner, Button, Card, Field, PageHeader, RoleBadge, Spinner, StatusBadge } from "../../components/ui";
import { useFeedback } from "../../components/ui/Feedback";
import { PASSWORD_MIN } from "../../config";
import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";
import { api } from "../../lib/apiClient";
import { useApi } from "../../lib/useApi";

// Every risky change asks for confirmation; the backend also refuses demoting
// or deactivating yourself and the last admin (F20, B10).
export default function UserDetail() {
  const { userId } = useParams();
  const id = Number(userId);
  const { t } = useTheme();
  const { toast, confirm } = useFeedback();
  const { user: me } = useAuth();
  const user = useApi((signal) => api.getUser(id, signal), [id]);
  const junctions = useApi((signal) => api.listJunctions("summary", "asc", signal), []);
  const [form, setForm] = useState(null);
  const [password, setPassword] = useState({ next: "", confirm: "" });
  const [pwError, setPwError] = useState(null);
  const [toAdd, setToAdd] = useState([]);

  const u = user.data;
  useEffect(() => {
    if (u) setForm({ full_name: u.full_name, email: u.email || "", role: u.role, is_active: u.is_active });
  }, [u]);

  if (user.loading && !u) return <Spinner />;
  if (user.error && !u) return <Banner>{user.error}</Banner>;
  if (!u || !form) return null;

  const isSelf = me?.id === u.id;
  const names = Object.fromEntries((junctions.data || []).map((j) => [j.id, j.junction_name]));
  const assigned = u.junctions || [];
  const unassigned = (junctions.data || []).filter((j) => !assigned.some((a) => a.junction_id === j.id));

  const saveInfo = async () => {
    const changes = {};
    if (form.full_name !== u.full_name) changes.full_name = form.full_name.trim();
    if ((form.email || "") !== (u.email || "")) changes.email = form.email.trim() || null;
    if (form.role !== u.role) changes.role = form.role;
    if (form.is_active !== u.is_active) changes.is_active = form.is_active;
    if (!Object.keys(changes).length) return toast("Nothing changed");

    if (changes.role || changes.is_active === false) {
      const ok = await confirm({
        title: "Confirm account change",
        message: [
          changes.role && `Role ${u.role} → ${changes.role}.`,
          changes.is_active === false && "The account will be deactivated.",
          "All of this user's sessions will be signed out.",
        ].filter(Boolean).join(" "),
        confirmLabel: "Apply",
        danger: true,
      });
      if (!ok) return;
    }
    try {
      await api.updateUser(id, changes);
      toast("User updated");
      user.reload();
    } catch (err) {
      toast(err.message, "error");
    }
  };

  const resetPassword = async () => {
    setPwError(null);
    if (password.next.length < PASSWORD_MIN) return setPwError(`At least ${PASSWORD_MIN} characters`);
    if (password.next !== password.confirm) return setPwError("Passwords do not match");
    let adminPassword;
    if (u.role === "ADMIN" && !isSelf) {
      adminPassword = await confirm({
        title: "Reset another admin's password",
        message: "Confirm with your own password.",
        confirmLabel: "Reset password",
        danger: true,
        input: { label: "Your password", type: "password", required: true, autoComplete: "current-password" },
      });
      if (!adminPassword) return;
    }
    try {
      await api.resetPassword(id, password.next, adminPassword);
      setPassword({ next: "", confirm: "" });
      toast("Password reset. The user must choose a new one at next sign-in and was signed out everywhere.");
    } catch (err) {
      setPwError(err.message);
    }
  };

  const reset2fa = async () => {
    const ok = await confirm({
      title: "Reset two-factor authentication?",
      message: "Use this when the user lost their phone and recovery codes. They will set up 2FA again at next sign-in.",
      confirmLabel: "Reset 2FA",
      danger: true,
    });
    if (!ok) return;
    try {
      await api.reset2fa(id);
      toast("2FA reset");
      user.reload();
    } catch (err) {
      toast(err.message, "error");
    }
  };

  const revokeSessions = async () => {
    if (!(await confirm({ title: "Sign this user out everywhere?", message: "All active sessions end now.", confirmLabel: "Sign out", danger: true }))) return;
    try {
      await api.revokeSessions(id);
      toast("All sessions revoked");
    } catch (err) {
      toast(err.message, "error");
    }
  };

  const grant = async () => {
    if (!toAdd.length) return;
    const level = u.role === "OBSERVER" ? "OBSERVER" : "OPERATOR";
    try {
      await api.grantJunctions(id, toAdd, level);
      setToAdd([]);
      toast("Access granted");
      user.reload();
    } catch (err) {
      toast(err.message, "error");
    }
  };

  const revoke = async (junctionId) => {
    const ok = await confirm({
      title: `Remove access to ${names[junctionId] || `junction ${junctionId}`}?`,
      message: "Takes effect on the user's next request.",
      confirmLabel: "Remove",
      danger: true,
    });
    if (!ok) return;
    try {
      await api.revokeJunction(id, junctionId);
      toast("Access removed");
      user.reload();
    } catch (err) {
      toast(err.message, "error");
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <Link to="/users" className={`text-sm ${t.muted} underline`}>← Back to users</Link>
      <PageHeader
        title={u.full_name}
        subtitle={<span className="flex items-center gap-2">@{u.username} <RoleBadge role={u.role} />
          <StatusBadge ok={u.is_active} label={u.is_active ? "Active" : "Inactive"} /> 2FA {u.is_2fa_enabled ? "on" : "not set up"}</span>}
      />

      <Card title="Account">
        <div className="grid md:grid-cols-2 gap-4">
          <Field label="Full name">
            {(p) => <input {...p} value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />}
          </Field>
          <Field label="Email">
            {(p) => <input {...p} type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />}
          </Field>
          <Field label="Role" hint={isSelf ? "You cannot change your own role" : undefined}>
            {(p) => (
              <select {...p} disabled={isSelf} value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                <option value="ADMIN">Admin</option>
                <option value="OPERATOR">Operator</option>
                <option value="OBSERVER">Observer</option>
              </select>
            )}
          </Field>
          <Field label="Status" hint={isSelf ? "You cannot deactivate yourself" : undefined}>
            {(p) => (
              <select {...p} disabled={isSelf} value={String(form.is_active)} onChange={(e) => setForm({ ...form, is_active: e.target.value === "true" })}>
                <option value="true">Active</option>
                <option value="false">Inactive</option>
              </select>
            )}
          </Field>
        </div>
        <div className="flex flex-wrap justify-end gap-2 mt-5">
          {!isSelf && <Button variant="ghost" onClick={revokeSessions}>Sign out everywhere</Button>}
          {!isSelf && u.is_2fa_enabled && <Button variant="ghost" onClick={reset2fa}>Reset 2FA</Button>}
          <Button variant="blue" onClick={saveInfo}>Save changes</Button>
        </div>
      </Card>

      <Card title="Reset password">
        <Banner>{pwError}</Banner>
        <div className="grid md:grid-cols-2 gap-4">
          <Field label="Temporary password">
            {(p) => <input {...p} type="password" autoComplete="new-password" value={password.next} onChange={(e) => setPassword({ ...password, next: e.target.value })} />}
          </Field>
          <Field label="Repeat">
            {(p) => <input {...p} type="password" autoComplete="new-password" value={password.confirm} onChange={(e) => setPassword({ ...password, confirm: e.target.value })} />}
          </Field>
        </div>
        <p className={`text-xs mt-2 ${t.muted}`}>The user must replace it at next sign-in. Users change their own password from their account page.</p>
        <div className="flex justify-end mt-4"><Button variant="blue" onClick={resetPassword}>Reset password</Button></div>
      </Card>

      {u.role !== "ADMIN" && (
        <Card title={`Junction access (${assigned.length})`}>
          {assigned.length === 0 && <p className={`text-sm ${t.muted} mb-4`}>No junctions assigned.</p>}
          <ul className="space-y-2 mb-6">
            {assigned.map((a) => (
              <li key={a.junction_id} className={`flex items-center justify-between px-4 py-3 rounded-xl border ${t.divider}`}>
                <span>
                  <span className="font-semibold">{names[a.junction_id] || `Junction ${a.junction_id}`}</span>{" "}
                  <span className={`text-xs ${t.muted}`}>{a.access_level === "OPERATOR" ? "operate" : "view only"}</span>
                </span>
                <Button variant="danger" onClick={() => revoke(a.junction_id)} aria-label={`Remove access to ${names[a.junction_id] || a.junction_id}`}>
                  Remove
                </Button>
              </li>
            ))}
          </ul>
          {unassigned.length > 0 && (
            <div className={`border-t pt-4 ${t.divider}`}>
              <fieldset className="grid md:grid-cols-2 gap-2 mb-3">
                <legend className={`text-xs font-semibold uppercase mb-2 ${t.muted}`}>Add junctions</legend>
                {unassigned.map((j) => (
                  <label key={j.id} className="flex items-center gap-2">
                    <input type="checkbox" checked={toAdd.includes(j.id)}
                      onChange={() => setToAdd((s) => (s.includes(j.id) ? s.filter((x) => x !== j.id) : [...s, j.id]))} />
                    {j.junction_name}
                  </label>
                ))}
              </fieldset>
              <Button variant="blue" disabled={!toAdd.length} onClick={grant}>Grant access</Button>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
