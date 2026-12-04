import { useState } from "react";
import { Link } from "react-router-dom";
import { Banner, Button, Card, Field, PageHeader, Pagination, RoleBadge, StatusBadge, TableState } from "../../components/ui";
import { useTheme } from "../../context/ThemeContext";
import { api } from "../../lib/apiClient";
import { useApi } from "../../lib/useApi";

const PAGE = 25;
const COLUMNS = [
  { key: "username", label: "Username" },
  { key: "full_name", label: "Name" },
  { key: "role", label: "Role" },
  { key: "last_login", label: "Last sign-in" },
  { key: "created_at", label: "Created" },
];

// Server-side search, sort and pagination (F23). Names are real links, so rows
// work with the keyboard (F27).
export default function Users() {
  const { t } = useTheme();
  const [offset, setOffset] = useState(0);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState({ key: "created_at", order: "desc" });

  const list = useApi(
    (signal) => api.listUsers({ limit: PAGE, offset, search: search || undefined, sort: sort.key, order: sort.order }, signal),
    [offset, search, sort.key, sort.order],
  );
  const users = list.data?.users || [];

  const sortBy = (key) => {
    setSort((s) => ({ key, order: s.key === key && s.order === "asc" ? "desc" : "asc" }));
    setOffset(0);
  };

  return (
    <div>
      <PageHeader title="Users" subtitle="Accounts, roles and junction access"
        actions={<Link to="/users/new"><Button variant="blue">+ Create user</Button></Link>} />
      <Card>
        <div className="max-w-sm mb-4">
          <Field label="Search">
            {(p) => <input {...p} type="search" placeholder="Username, name or email" value={search}
              onChange={(e) => { setSearch(e.target.value); setOffset(0); }} />}
          </Field>
        </div>
        <Banner>{list.error}</Banner>
        <table className="min-w-full text-sm">
          <thead className={t.tableHead}>
            <tr>
              {COLUMNS.map((c) => (
                <th key={c.key} scope="col" className="p-3 text-left"
                  aria-sort={sort.key === c.key ? (sort.order === "asc" ? "ascending" : "descending") : "none"}>
                  <button type="button" className="font-semibold" onClick={() => sortBy(c.key)}>
                    {c.label}{sort.key === c.key ? (sort.order === "asc" ? " ▲" : " ▼") : ""}
                  </button>
                </th>
              ))}
              <th scope="col" className="p-3 text-left">Status</th>
              <th scope="col" className="p-3 text-left">2FA</th>
            </tr>
          </thead>
          <tbody>
            <TableState colSpan={7} loading={list.loading && !users.length} empty={!users.length} emptyText="No users found." />
            {users.map((u) => (
              <tr key={u.id} className={`${t.row} ${t.rowHover}`}>
                <td className="p-3 font-mono"><Link className="underline" to={`/users/${u.id}`}>{u.username}</Link></td>
                <td className="p-3">{u.full_name}</td>
                <td className="p-3"><RoleBadge role={u.role} /></td>
                <td className="p-3">{u.last_login ? new Date(u.last_login).toLocaleString() : "Never"}</td>
                <td className="p-3">{new Date(u.created_at).toLocaleDateString()}</td>
                <td className="p-3"><StatusBadge ok={u.is_active} label={u.is_active ? "Active" : "Inactive"} /></td>
                <td className="p-3">{u.is_2fa_enabled ? "On" : "Not set up"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <Pagination offset={offset} limit={PAGE} total={list.data?.total || 0} onChange={setOffset} />
      </Card>
    </div>
  );
}
