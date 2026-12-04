import { useState } from "react";
import { Banner, Button, Card, Field, PageHeader, Pagination, StatusBadge, TableState } from "../../components/ui";
import { useFeedback } from "../../components/ui/Feedback";
import { useTheme } from "../../context/ThemeContext";
import { api } from "../../lib/apiClient";
import { parseCoordinate } from "../../lib/traffic";
import { useApi } from "../../lib/useApi";

const EMPTY = { junction_name: "", city: "", latitude: "", longitude: "", description: "", status: "active" };
const PAGE = 25;

// Field names match the backend models; 0 is a valid coordinate; real errors
// are shown instead of a generic "not found" (F11, B9, B12).
export default function Junctions() {
  const { t } = useTheme();
  const { toast, confirm } = useFeedback();
  const [offset, setOffset] = useState(0);
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const list = useApi(
    (signal) => api.adminListJunctions({ limit: PAGE, offset, search: search || undefined }, signal),
    [offset, search],
  );

  const set = (k, v) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((e) => ({ ...e, [k]: null }));
  };

  const reset = () => {
    setEditing(null);
    setForm(EMPTY);
    setErrors({});
  };

  const openEdit = (j) => {
    setEditing(j.id);
    setForm({
      junction_name: j.junction_name || "",
      city: j.location || "",
      latitude: j.latitude ?? "",
      longitude: j.longitude ?? "",
      description: j.description || "",
      status: j.status || "active",
    });
    setErrors({});
  };

  const save = async (e) => {
    e.preventDefault();
    const lat = parseCoordinate(form.latitude, 90);
    const lng = parseCoordinate(form.longitude, 180);
    const errs = {};
    if (form.junction_name.trim().length < 2) errs.junction_name = "At least 2 characters";
    if (!form.city.trim()) errs.city = "Required";
    if (Number.isNaN(lat)) errs.latitude = "Between -90 and 90";
    if (Number.isNaN(lng)) errs.longitude = "Between -180 and 180";
    if (Object.keys(errs).length) return setErrors(errs);

    const payload = {
      junction_name: form.junction_name.trim(),
      city: form.city.trim(),
      latitude: lat,
      longitude: lng,
      description: form.description.trim() || null,
    };
    setSaving(true);
    try {
      if (editing) {
        await api.updateJunction(editing, { ...payload, status: form.status });
        toast("Junction updated");
      } else {
        await api.createJunction(payload);
        toast("Junction created");
      }
      reset();
      list.reload();
    } catch (err) {
      toast(err.message, "error");
    } finally {
      setSaving(false);
    }
  };

  const decommission = async (j) => {
    const ok = await confirm({
      title: `Decommission ${j.junction_name}?`,
      message: "The junction stops receiving plans and disappears from lists. Its history is kept.",
      confirmLabel: "Decommission",
      danger: true,
    });
    if (!ok) return;
    try {
      await api.decommissionJunction(j.id);
      toast("Junction decommissioned");
      list.reload();
    } catch (err) {
      toast(err.message, "error");
    }
  };

  const rows = list.data?.junctions || [];

  return (
    <div>
      <PageHeader title="Junctions" subtitle="Create, edit and decommission junctions"
        actions={<Button variant="blue" onClick={reset}>+ New junction</Button>} />

      <form onSubmit={save} className="max-w-3xl mb-8" noValidate>
        <Card title={editing ? `Editing junction #${editing}` : "New junction"}>
          <div className="grid md:grid-cols-2 gap-4">
            <Field label="Junction name *" error={errors.junction_name}>
              {(p) => <input {...p} value={form.junction_name} onChange={(e) => set("junction_name", e.target.value)} />}
            </Field>
            <Field label="City / area *" error={errors.city}>
              {(p) => <input {...p} value={form.city} onChange={(e) => set("city", e.target.value)} />}
            </Field>
            <Field label="Latitude" error={errors.latitude} hint="Decimal degrees, e.g. 26.9124">
              {(p) => <input {...p} inputMode="decimal" value={form.latitude} onChange={(e) => set("latitude", e.target.value)} />}
            </Field>
            <Field label="Longitude" error={errors.longitude} hint="Decimal degrees, e.g. 75.7873">
              {(p) => <input {...p} inputMode="decimal" value={form.longitude} onChange={(e) => set("longitude", e.target.value)} />}
            </Field>
            {editing && (
              <Field label="Status">
                {(p) => (
                  <select {...p} value={form.status} onChange={(e) => set("status", e.target.value)}>
                    <option value="active">Active</option>
                    <option value="maintenance">Maintenance</option>
                    <option value="inactive">Inactive</option>
                  </select>
                )}
              </Field>
            )}
            <Field label="Description" className="md:col-span-2">
              {(p) => <textarea {...p} rows={2} maxLength={1000} value={form.description} onChange={(e) => set("description", e.target.value)} />}
            </Field>
          </div>
          <div className="mt-5 flex gap-3">
            <Button type="submit" disabled={saving}>{saving ? "Saving…" : editing ? "Update junction" : "Create junction"}</Button>
            {editing && <Button variant="ghost" onClick={reset}>Cancel</Button>}
          </div>
        </Card>
      </form>

      <Card>
        <div className="max-w-sm mb-4">
          <Field label="Search">
            {(p) => <input {...p} type="search" placeholder="Name or location" value={search}
              onChange={(e) => { setSearch(e.target.value); setOffset(0); }} />}
          </Field>
        </div>
        <Banner>{list.error}</Banner>
        <table className="min-w-full text-sm">
          <thead className={t.tableHead}>
            <tr>
              <th scope="col" className="p-3 text-left">ID</th>
              <th scope="col" className="p-3 text-left">Name</th>
              <th scope="col" className="p-3 text-left">Location</th>
              <th scope="col" className="p-3 text-left">Lat, Lng</th>
              <th scope="col" className="p-3 text-left">Status</th>
              <th scope="col" className="p-3 text-left">Actions</th>
            </tr>
          </thead>
          <tbody>
            <TableState colSpan={6} loading={list.loading && !rows.length} empty={!rows.length} emptyText="No junctions found." />
            {rows.map((j) => (
              <tr key={j.id} className={t.row}>
                <td className="p-3 font-mono text-xs">{j.id}</td>
                <td className="p-3 font-medium">{j.junction_name}</td>
                <td className="p-3">{j.location || "—"}</td>
                <td className="p-3 font-mono text-xs">{j.latitude ?? "-"}, {j.longitude ?? "-"}</td>
                <td className="p-3"><StatusBadge ok={j.status === "active"} label={j.status} /></td>
                <td className="p-3 flex gap-2">
                  <Button variant="ghost" onClick={() => openEdit(j)} aria-label={`Edit ${j.junction_name}`}>Edit</Button>
                  <Button variant="danger" onClick={() => decommission(j)} aria-label={`Decommission ${j.junction_name}`}>
                    Decommission
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <Pagination offset={offset} limit={PAGE} total={list.data?.total || 0} onChange={setOffset} />
      </Card>
    </div>
  );
}
