// Shared building blocks so pages stop copy-pasting theme classes (F24, F27).
import { useId } from "react";
import { useTheme } from "../../context/ThemeContext";

export function PageHeader({ title, subtitle, actions }) {
  const { t } = useTheme();
  return (
    <header className="flex flex-wrap items-start justify-between gap-4 mb-6">
      <div>
        <h1 className={`text-3xl font-semibold ${t.heading}`}>{title}</h1>
        {subtitle && <p className={`text-sm mt-1 ${t.muted}`}>{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export function Card({ title, actions, children, className = "" }) {
  const { t } = useTheme();
  return (
    <section className={`p-6 rounded-2xl shadow border ${t.card} ${className}`}>
      {(title || actions) && (
        <div className={`flex items-center justify-between mb-4 pb-3 border-b ${t.divider}`}>
          {title && <h2 className="text-base font-semibold">{title}</h2>}
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

const BUTTON_VARIANTS = {
  primary: "bg-yellow-500 hover:bg-yellow-600 text-black",
  blue: "bg-blue-600 hover:bg-blue-700 text-white",
  danger: "bg-red-700 hover:bg-red-800 text-white",
  ghost: "border border-gray-500 hover:bg-gray-500/20",
};

export function Button({ variant = "primary", className = "", type = "button", ...props }) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition
        focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-yellow-400
        disabled:opacity-50 disabled:cursor-not-allowed ${BUTTON_VARIANTS[variant]} ${className}`}
      {...props}
    />
  );
}

/** Label + control + error, correctly associated for screen readers (F27). */
export function Field({ label, error, hint, children, className = "" }) {
  const { t } = useTheme();
  const id = useId();
  const describedBy = error ? `${id}-err` : hint ? `${id}-hint` : undefined;
  const control = typeof children === "function"
    ? children({ id, "aria-invalid": Boolean(error), "aria-describedby": describedBy, className: t.input })
    : children;
  return (
    <div className={className}>
      <label htmlFor={id} className={`block text-xs font-semibold uppercase tracking-wide mb-1 ${t.muted}`}>
        {label}
      </label>
      {control}
      {hint && !error && <p id={`${id}-hint`} className={`text-xs mt-1 ${t.muted}`}>{hint}</p>}
      {error && <p id={`${id}-err`} role="alert" className="text-xs mt-1 text-red-500">{error}</p>}
    </div>
  );
}

export function Banner({ kind = "error", children }) {
  if (!children) return null;
  const styles = kind === "error"
    ? "bg-red-900/80 border-red-600 text-red-100"
    : kind === "warning"
      ? "bg-yellow-900/80 border-yellow-600 text-yellow-100"
      : "bg-green-900/80 border-green-600 text-green-100";
  return (
    <div role={kind === "error" ? "alert" : "status"} className={`mb-4 border text-sm px-4 py-3 rounded-xl ${styles}`}>
      {children}
    </div>
  );
}

const ROLE_COLORS = {
  ADMIN: "bg-purple-900 text-purple-200 border-purple-700",
  OPERATOR: "bg-blue-900 text-blue-200 border-blue-700",
  OBSERVER: "bg-gray-800 text-gray-300 border-gray-600",
};

export function RoleBadge({ role }) {
  return (
    <span className={`text-xs px-2 py-0.5 rounded-full font-medium border ${ROLE_COLORS[role] || ROLE_COLORS.OBSERVER}`}>
      {role}
    </span>
  );
}

/** Status shown as text plus colour, never colour alone (F27). */
export function StatusBadge({ ok, label }) {
  return (
    <span
      className={`text-xs px-2 py-0.5 rounded-full font-medium border ${
        ok ? "bg-green-900 text-green-200 border-green-700" : "bg-gray-800 text-gray-300 border-gray-600"
      }`}
    >
      {ok ? "● " : "○ "}
      {label}
    </span>
  );
}

export function Spinner({ label = "Loading…" }) {
  const { t } = useTheme();
  return (
    <p role="status" className={`text-sm ${t.muted}`}>
      {label}
    </p>
  );
}

export function TableState({ colSpan, loading, error, empty, emptyText = "Nothing to show." }) {
  if (!loading && !error && !empty) return null;
  return (
    <tr>
      <td colSpan={colSpan} className={`p-6 text-center ${error ? "text-red-400" : "text-gray-500"}`}>
        {loading ? "Loading…" : error || emptyText}
      </td>
    </tr>
  );
}

export function Pagination({ offset, limit, total, onChange }) {
  const { t } = useTheme();
  const page = Math.floor(offset / limit) + 1;
  const pages = Math.max(1, Math.ceil(total / limit));
  return (
    <nav aria-label="Pagination" className={`flex items-center justify-between mt-3 text-sm ${t.muted}`}>
      <span>
        {total === 0 ? "No results" : `${offset + 1}–${Math.min(offset + limit, total)} of ${total}`}
      </span>
      <div className="flex gap-2">
        <Button variant="ghost" disabled={page <= 1} onClick={() => onChange(Math.max(0, offset - limit))}>
          Previous
        </Button>
        <Button variant="ghost" disabled={page >= pages} onClick={() => onChange(offset + limit)}>
          Next
        </Button>
      </div>
    </nav>
  );
}

export function JunctionSelect({ junctions, value, onChange, allowAll = false, label = "Junction" }) {
  return (
    <Field label={label}>
      {(props) => (
        <select
          {...props}
          value={value ?? ""}
          onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}
        >
          {allowAll ? <option value="">All junctions</option> : <option value="" disabled>Select a junction</option>}
          {junctions.map((j) => (
            <option key={j.id} value={j.id}>
              {j.junction_name}
            </option>
          ))}
        </select>
      )}
    </Field>
  );
}
