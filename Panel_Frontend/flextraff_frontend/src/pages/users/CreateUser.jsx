import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Banner, Button, Card, Field, PageHeader } from "../../components/ui";
import { useFeedback } from "../../components/ui/Feedback";
import { PASSWORD_MAX, PASSWORD_MIN } from "../../config";
import { useTheme } from "../../context/ThemeContext";
import { api } from "../../lib/apiClient";
import { useApi } from "../../lib/useApi";

const EMPTY = { full_name: "", email: "", username: "", password: "", role: "OPERATOR", access_level: "OPERATOR" };
const USERNAME_RE = /^[a-z0-9][a-z0-9_.-]{2,49}$/;

// One request creates the user and their junction grants together; the backend
// rolls the user back if a grant fails, so a retry never hits "username taken" (F12).
export default function CreateUser() {
  const { t } = useTheme();
  const { toast } = useFeedback();
  const navigate = useNavigate();
  const junctions = useApi((signal) => api.listJunctions("summary", "asc", signal), []);
  const [form, setForm] = useState(EMPTY);
  const [selected, setSelected] = useState([]);
  const [errors, setErrors] = useState({});
  const [serverErr, setServerErr] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const set = (k, v) => {
    setForm((f) => {
      const next = { ...f, [k]: v };
      if (k === "role" && v === "OBSERVER") next.access_level = "OBSERVER"; // an observer can never operate (A7)
      return next;
    });
    setErrors((e) => ({ ...e, [k]: null }));
    setServerErr(null);
  };

  const toggle = (id) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const validate = () => {
    const e = {};
    if (form.full_name.trim().length < 2) e.full_name = "At least 2 characters";
    if (!USERNAME_RE.test(form.username.trim().toLowerCase())) {
      e.username = "3–50 characters: lowercase letters, digits, . _ -";
    }
    if (form.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email)) e.email = "Enter a valid email";
    if (form.password.length < PASSWORD_MIN || form.password.length > PASSWORD_MAX) {
      e.password = `${PASSWORD_MIN}–${PASSWORD_MAX} characters`; // same rule as the backend (I7)
    }
    if (form.role !== "ADMIN" && selected.length === 0) e.junctions = "Select at least one junction";
    return e;
  };

  const submit = async (ev) => {
    ev.preventDefault();
    const e = validate();
    if (Object.keys(e).length) return setErrors(e);
    setSubmitting(true);
    try {
      const user = await api.createUser({
        username: form.username.trim().toLowerCase(),
        password: form.password,
        full_name: form.full_name.trim(),
        email: form.email.trim() || null, // optional, as in the API (I7)
        role: form.role,
        junction_ids: form.role === "ADMIN" ? [] : selected,
        access_level: form.role === "ADMIN" ? null : form.access_level,
      });
      toast(`User ${user.username} created. They must change the temporary password at first sign-in.`);
      navigate(`/users/${user.id}`);
    } catch (err) {
      setServerErr(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl">
      <PageHeader title="Create user" subtitle="Add an account and assign junction access" />
      <Banner>{serverErr || junctions.error}</Banner>
      <form onSubmit={submit} noValidate className="space-y-6">
        <Card title="Account">
          <div className="grid md:grid-cols-2 gap-4">
            <Field label="Full name *" error={errors.full_name}>
              {(p) => <input {...p} autoComplete="off" value={form.full_name} onChange={(e) => set("full_name", e.target.value)} />}
            </Field>
            <Field label="Email" error={errors.email} hint="Needed for the first-login email code">
              {(p) => <input {...p} type="email" autoComplete="off" value={form.email} onChange={(e) => set("email", e.target.value)} />}
            </Field>
            <Field label="Username *" error={errors.username}>
              {(p) => <input {...p} autoComplete="off" value={form.username} onChange={(e) => set("username", e.target.value)} />}
            </Field>
            <Field label="Temporary password *" error={errors.password} hint={`${PASSWORD_MIN}+ characters; the user replaces it at first sign-in`}>
              {(p) => <input {...p} type="password" autoComplete="new-password" value={form.password} onChange={(e) => set("password", e.target.value)} />}
            </Field>
            <Field label="Role">
              {(p) => (
                <select {...p} value={form.role} onChange={(e) => set("role", e.target.value)}>
                  <option value="OPERATOR">Operator</option>
                  <option value="OBSERVER">Observer (read-only)</option>
                  <option value="ADMIN">Admin (all junctions)</option>
                </select>
              )}
            </Field>
            {form.role === "OPERATOR" && (
              <Field label="Access on selected junctions">
                {(p) => (
                  <select {...p} value={form.access_level} onChange={(e) => set("access_level", e.target.value)}>
                    <option value="OPERATOR">Operate (change signal settings)</option>
                    <option value="OBSERVER">View only</option>
                  </select>
                )}
              </Field>
            )}
          </div>
        </Card>

        {form.role !== "ADMIN" && (
          <Card title={`Junctions (${selected.length} selected)`}>
            {errors.junctions && <p role="alert" className="text-red-500 text-sm mb-3">{errors.junctions}</p>}
            <fieldset className="grid md:grid-cols-2 gap-2">
              <legend className="sr-only">Junctions</legend>
              {(junctions.data || []).map((j) => (
                <label key={j.id} className={`flex items-center gap-3 px-4 py-3 rounded-xl border cursor-pointer ${t.divider}`}>
                  <input type="checkbox" checked={selected.includes(j.id)} onChange={() => toggle(j.id)} />
                  <span>
                    <span className={`block text-xs font-mono ${t.accent}`}>JCT-{String(j.id).padStart(3, "0")}</span>
                    <span className="text-sm font-semibold">{j.junction_name}</span>
                  </span>
                </label>
              ))}
            </fieldset>
          </Card>
        )}

        <div className="flex justify-end gap-3 pb-10">
          <Button variant="ghost" onClick={() => navigate("/users")}>Cancel</Button>
          <Button type="submit" variant="blue" disabled={submitting}>{submitting ? "Creating…" : "Create user"}</Button>
        </div>
      </form>
    </div>
  );
}
