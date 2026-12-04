import { useState } from "react";
import { Bar, BarChart, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Banner, Button, Card, Field, JunctionSelect, PageHeader } from "../../components/ui";
import { LANES } from "../../config";
import { useTheme } from "../../context/ThemeContext";
import { api } from "../../lib/apiClient";
import { lightDistribution } from "../../lib/traffic";
import { useApi } from "../../lib/useApi";

const WINDOWS = [
  { minutes: 15, label: "Last 15 minutes" },
  { minutes: 60, label: "Last hour" },
  { minutes: 360, label: "Last 6 hours" },
  { minutes: 1440, label: "Last 24 hours" },
];
const LIGHT_COLORS = { Green: "#22c55e", Yellow: "#facc15", "All-red": "#ef4444" };
export default function Dashboard() {
  const { darkMode, t } = useTheme();
  const [junctionId, setJunctionId] = useState(null); // null = all junctions (F9)
  const [minutes, setMinutes] = useState(60);
  const junctions = useApi((signal) => api.listJunctions("summary", "asc", signal), []);

  // One request per change, cancelled when filters change, refreshed every 30 s (F9, F26)
  const summary = useApi(
    (signal) => api.laneSummary({ junctionId: junctionId ?? undefined, minutes }, signal),
    [junctionId, minutes],
    { intervalMs: 30000 },
  );
  const cycle = useApi(
    (signal) => (junctionId ? api.latestCycle(junctionId, signal) : Promise.resolve(null)),
    [junctionId],
    { intervalMs: 30000 },
  );

  const laneData = (summary.data?.lanes || []).map((l) => ({ lane: LANES[l.lane_number - 1], cars: l.vehicles }));
  const dist = lightDistribution(cycle.data);
  const axis = darkMode ? "#facc15" : "#2563eb";

  return (
    <div>
      <PageHeader
        title="Traffic analytics"
        subtitle="Queue counts reported by the junction controllers; refreshes every 30 seconds."
        actions={<Button variant="blue" onClick={() => { summary.reload(); cycle.reload(); }}>Refresh</Button>}
      />
      <div className="grid md:grid-cols-2 gap-4 max-w-2xl mb-6">
        <JunctionSelect junctions={junctions.data || []} value={junctionId} onChange={setJunctionId} allowAll />
        <Field label="Time window">
          {(props) => (
            <select {...props} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>
              {WINDOWS.map((w) => <option key={w.minutes} value={w.minutes}>{w.label}</option>)}
            </select>
          )}
        </Field>
      </div>
      <Banner>{junctions.error || summary.error || cycle.error}</Banner>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <Card title={`Vehicles per approach (${WINDOWS.find((w) => w.minutes === minutes)?.label.toLowerCase()})`}>
          {summary.data && summary.data.readings === 0 ? (
            <p className={t.muted}>No readings from the controllers in this window.</p>
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={laneData}>
                <XAxis dataKey="lane" stroke={axis} />
                <YAxis stroke={axis} allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="cars" name="Vehicles" fill={axis} radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </Card>

        <Card title="Signal time in the latest cycle">
          {!junctionId ? (
            <p className={t.muted}>Select a junction to see its latest cycle.</p>
          ) : !dist.length ? (
            <p className={t.muted}>No cycles recorded for this junction yet.</p>
          ) : (
            <>
              <ResponsiveContainer width="100%" height={230}>
                <PieChart>
                  <Pie data={dist} dataKey="value" nameKey="name" outerRadius={90} label={(d) => `${d.value}%`}>
                    {dist.map((d) => <Cell key={d.name} fill={LIGHT_COLORS[d.name]} />)}
                  </Pie>
                  <Tooltip formatter={(v, n, p) => [`${v}% (${p.payload.seconds} s)`, n]} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
              <p className={`text-sm ${t.muted}`}>
                Mode: {cycle.data.status} · green {[1, 2, 3, 4].map((i) => cycle.data[`lane_${i}_green_time`]).join(" / ")} s
                · recorded {new Date(cycle.data.cycle_start_time).toLocaleString()}
              </p>
            </>
          )}
        </Card>
      </div>
    </div>
  );
}
