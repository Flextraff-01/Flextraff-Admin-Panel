import { useState } from "react";
import { Banner, Card, Field, PageHeader, Pagination, TableState } from "../../components/ui";
import { useTheme } from "../../context/ThemeContext";
import { api } from "../../lib/apiClient";
import { useApi } from "../../lib/useApi";

const PAGE = 50;

// Who changed what: role changes, grants, overrides, password resets (F20, O10).
export default function AuditLog() {
  const { t } = useTheme();
  const [offset, setOffset] = useState(0);
  const [action, setAction] = useState("");
  const list = useApi(
    (signal) => api.auditLogs({ limit: PAGE, offset, action: action || undefined }, signal),
    [offset, action],
  );
  const rows = list.data?.logs || [];

  return (
    <div>
      <PageHeader title="Audit log" subtitle="Append-only record of administrative and sign-in actions" />
      <div className="max-w-sm mb-4">
        <Field label="Action" hint="e.g. UPDATE_USER, SET_MANUAL_OVERRIDE, LOGIN">
          {(p) => <input {...p} value={action} onChange={(e) => { setAction(e.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, "")); setOffset(0); }} />}
        </Field>
      </div>
      <Banner>{list.error}</Banner>
      <Card>
        <table className="w-full text-sm">
          <thead className={t.tableHead}>
            <tr>
              <th scope="col" className="p-2 text-left">Time</th>
              <th scope="col" className="p-2 text-left">User</th>
              <th scope="col" className="p-2 text-left">Action</th>
              <th scope="col" className="p-2 text-left">Resource</th>
              <th scope="col" className="p-2 text-left">Details</th>
            </tr>
          </thead>
          <tbody>
            <TableState colSpan={5} loading={list.loading && !rows.length} empty={!rows.length} emptyText="No entries." />
            {rows.map((r) => (
              <tr key={r.id} className={t.row}>
                <td className="p-2 whitespace-nowrap">{new Date(r.timestamp).toLocaleString()}</td>
                <td className="p-2">{r.user_id ?? "-"}</td>
                <td className="p-2 font-mono">{r.action}</td>
                <td className="p-2">{r.resource}</td>
                <td className="p-2 font-mono text-xs break-all">{r.details ? JSON.stringify(r.details) : ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <Pagination offset={offset} limit={PAGE} total={list.data?.total || 0} onChange={setOffset} />
      </Card>
    </div>
  );
}
