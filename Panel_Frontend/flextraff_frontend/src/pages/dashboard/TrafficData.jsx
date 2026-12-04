import { useEffect, useState } from "react";
import { Banner, Button, Card, JunctionSelect, PageHeader, TableState } from "../../components/ui";
import { LANES } from "../../config";
import { useTheme } from "../../context/ThemeContext";
import { api } from "../../lib/apiClient";
import { useApi } from "../../lib/useApi";

// Real traffic data: the cycles the controllers ran, with the counts behind them (F19).
export default function TrafficData() {
  const { t } = useTheme();
  const junctions = useApi((signal) => api.listJunctions("summary", "asc", signal), []);
  const [junctionId, setJunctionId] = useState(null);

  useEffect(() => {
    if (!junctionId && junctions.data?.length) setJunctionId(junctions.data[0].id);
  }, [junctions.data, junctionId]);

  const cycles = useApi(
    (signal) => (junctionId ? api.recentCycles(junctionId, 100, signal) : Promise.resolve([])),
    [junctionId],
  );
  const rows = cycles.data || [];

  return (
    <div>
      <PageHeader
        title="Traffic data"
        subtitle="Most recent signal cycles: vehicles queued per approach and the green time each got."
        actions={<Button variant="blue" onClick={cycles.reload}>Refresh</Button>}
      />
      <div className="max-w-sm mb-6">
        <JunctionSelect junctions={junctions.data || []} value={junctionId} onChange={setJunctionId} />
      </div>
      <Banner>{junctions.error}</Banner>
      <Card>
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <caption className="sr-only">Recent signal cycles</caption>
            <thead className={t.tableHead}>
              <tr>
                <th scope="col" className="p-3 text-left">Time</th>
                <th scope="col" className="p-3 text-left">Mode</th>
                {LANES.map((l) => <th scope="col" key={l} className="p-3 text-left">{l} (veh / green s)</th>)}
                <th scope="col" className="p-3 text-left">Cycle (s)</th>
              </tr>
            </thead>
            <tbody>
              <TableState colSpan={7} loading={cycles.loading && !rows.length} error={cycles.error}
                empty={!rows.length} emptyText="No cycles recorded for this junction yet." />
              {rows.map((c) => (
                <tr key={c.id} className={t.row}>
                  <td className="p-3 whitespace-nowrap">{new Date(c.cycle_start_time).toLocaleString()}</td>
                  <td className="p-3">{c.status}</td>
                  {[1, 2, 3, 4].map((i) => (
                    <td key={i} className="p-3 font-mono">
                      {c[`lane_${i}_vehicle_count`]} / {c[`lane_${i}_green_time`]}
                    </td>
                  ))}
                  <td className="p-3 font-mono">{c.total_cycle_time}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
