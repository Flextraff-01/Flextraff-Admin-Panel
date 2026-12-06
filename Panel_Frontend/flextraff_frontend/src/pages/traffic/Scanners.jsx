import { Banner, Button, Card, PageHeader, StatusBadge, TableState } from "../../components/ui";
import { useFeedback } from "../../components/ui/Feedback";
import { LANES } from "../../config";
import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";
import { api } from "../../lib/apiClient";
import { useApi } from "../../lib/useApi";

// RFID scanners (rfid_scanners, F10) and the heartbeats of the Pis, one per approach.
export default function Scanners() {
  const { t } = useTheme();
  const { toast, confirm } = useFeedback();
  const { canOperate } = useAuth();
  const scanners = useApi((signal) => api.listScanners(undefined, signal), []);
  const devices = useApi((signal) => api.listDevices(signal), [], { intervalMs: 30000 });

  const toggle = async (s) => {
    const next = s.status === "active" ? "inactive" : "active";
    const ok = await confirm({
      title: `${next === "active" ? "Enable" : "Disable"} scanner ${s.scanner_position || s.id}?`,
      message: "A disabled scanner stops contributing counts for its approach.",
      confirmLabel: next === "active" ? "Enable" : "Disable",
      danger: next !== "active",
    });
    if (!ok) return;
    try {
      await api.setScannerStatus(s.id, next);
      toast(`Scanner ${next === "active" ? "enabled" : "disabled"}`);
      scanners.reload();
    } catch (err) {
      toast(err.message, "error");
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Scanners and controllers" />
      <Banner>{scanners.error || devices.error}</Banner>

      <Card title="Approach controllers (one Pi per approach)">
        <table className="w-full text-sm">
          <thead className={t.tableHead}>
            <tr>
              <th scope="col" className="p-3 text-left">Junction</th>
              <th scope="col" className="p-3 text-left">Approach</th>
              <th scope="col" className="p-3 text-left">Device</th>
              <th scope="col" className="p-3 text-left">Status</th>
              <th scope="col" className="p-3 text-left">State</th>
              <th scope="col" className="p-3 text-left">Signal</th>
              <th scope="col" className="p-3 text-left">Reader</th>
              <th scope="col" className="p-3 text-left">Clock</th>
              <th scope="col" className="p-3 text-left">Last heartbeat</th>
            </tr>
          </thead>
          <tbody>
            <TableState colSpan={9} loading={devices.loading && !devices.data} empty={!devices.data?.length}
              emptyText="No Pi has reported yet." />
            {(devices.data || []).map((d) => (
              <tr key={`${d.junction_id}-${d.approach}`} className={t.row}>
                <td className="p-3">{d.junction_id}</td>
                <td className="p-3">{LANES[d.approach - 1] || d.approach}</td>
                <td className="p-3 font-mono">{d.device_id} {d.firmware_version && `(${d.firmware_version})`}</td>
                <td className="p-3"><StatusBadge ok={d.online} label={d.online ? "Online" : "Offline"} /></td>
                <td className={`p-3 ${d.lamp_fault || ["FAULT", "CLOCK_UNSYNCED"].includes(d.controller_state) ? "text-red-400 font-semibold" : ""}`}>
                  {d.controller_state}{d.lamp_fault ? " · LAMP FAULT" : ""}
                </td>
                <td className="p-3">{d.signal ?? "-"}</td>
                <td className="p-3">{d.reader_connected == null ? "-" : d.reader_connected ? "OK" : "Down"}</td>
                <td className="p-3">{d.clock_synced == null ? "-" : d.clock_synced ? "Synced" : "NOT synced"}</td>
                <td className="p-3">{d.last_seen ? new Date(d.last_seen).toLocaleString() : "-"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Card title="RFID scanners">
        <table className="w-full text-sm">
          <thead className={t.tableHead}>
            <tr>
              <th scope="col" className="p-3 text-left">ID</th>
              <th scope="col" className="p-3 text-left">Junction</th>
              <th scope="col" className="p-3 text-left">Approach</th>
              <th scope="col" className="p-3 text-left">MAC</th>
              <th scope="col" className="p-3 text-left">Position</th>
              <th scope="col" className="p-3 text-left">Status</th>
              {canOperate && <th scope="col" className="p-3 text-left">Action</th>}
            </tr>
          </thead>
          <tbody>
            <TableState colSpan={7} loading={scanners.loading && !scanners.data} empty={!scanners.data?.length}
              emptyText="No scanners registered." />
            {(scanners.data || []).map((s) => (
              <tr key={s.id} className={t.row}>
                <td className="p-3">{s.id}</td>
                <td className="p-3">{s.junction_id}</td>
                <td className="p-3">{LANES[s.lane_number - 1] || s.lane_number}</td>
                <td className="p-3 font-mono">{s.scanner_mac_address}</td>
                <td className="p-3">{s.scanner_position}</td>
                <td className="p-3"><StatusBadge ok={s.status === "active"} label={s.status} /></td>
                {canOperate && (
                  <td className="p-3">
                    <Button variant="ghost" onClick={() => toggle(s)}>
                      {s.status === "active" ? "Disable" : "Enable"}
                    </Button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
