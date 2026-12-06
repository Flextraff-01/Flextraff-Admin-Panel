import { useCallback, useEffect, useRef, useState } from "react";
import { Banner, Button, Card, Field, JunctionSelect, PageHeader, TableState } from "../../components/ui";
import { LANES, WS_URL } from "../../config";
import { useTheme } from "../../context/ThemeContext";
import { api } from "../../lib/apiClient";
import { useApi } from "../../lib/useApi";

const MAX_ROWS = 500;
const LEVELS = ["", "INFO", "WARNING", "ERROR", "CRITICAL"];
let liveSeq = 0;

function fromSocket(payload) {
  const ts = payload.timestamp || new Date().toISOString();
  const base = { id: `live-${++liveSeq}`, timestamp: ts, junction_id: payload.junction_id ?? null, live: true };
  switch (payload.type) {
    case "mqtt_car_counts":
      return { ...base, log_level: "INFO", component: "edge", message: `Queue counts ${JSON.stringify(payload.lane_counts)}` };
    case "calculation_result":
      return { ...base, log_level: "INFO", component: "plan", message: `${payload.mode} plan: green ${payload.green_times.join(" / ")} s, cycle ${payload.cycle_time} s` };
    case "approach_count":
      return { ...base, log_level: "INFO", component: "edge", message: `${LANES[payload.approach - 1] || payload.approach} queue ${payload.count ?? "reader down"}` };
    case "device_status":
      return {
        ...base,
        log_level: payload.lamp_fault || payload.state === "FAULT" ? "CRITICAL" : payload.online ? "INFO" : "WARNING",
        component: "edge",
        message: `${LANES[payload.approach - 1] || "Approach " + payload.approach} Pi ${payload.online ? "online" : "offline"} (${payload.state || "?"})`,
      };
    default:
      return { ...base, log_level: payload.log_level || "INFO", component: payload.component || "live", message: payload.message || JSON.stringify(payload) };
  }
}

/** Live stream with a short-lived ticket, reconnect with exponential backoff (F13). */
function useLiveLogs(onMessage) {
  const [state, setState] = useState("connecting");
  const handler = useRef(onMessage);
  handler.current = onMessage;

  useEffect(() => {
    let ws;
    let timer;
    let attempt = 0;
    let closed = false;

    const connect = async () => {
      setState("connecting");
      try {
        const { ticket } = await api.wsTicket();
        if (closed) return;
        ws = new WebSocket(`${WS_URL}?ticket=${encodeURIComponent(ticket)}`);
      } catch {
        return schedule();
      }
      ws.onopen = () => {
        attempt = 0;
        setState("live");
      };
      ws.onmessage = (ev) => {
        try {
          handler.current(fromSocket(JSON.parse(ev.data)));
        } catch {
          // ignore malformed frames
        }
      };
      ws.onclose = () => !closed && schedule();
    };
    const schedule = () => {
      setState("reconnecting");
      const delay = Math.min(30000, 1000 * 2 ** attempt++) + Math.random() * 500;
      timer = setTimeout(connect, delay);
    };

    connect();
    return () => {
      closed = true;
      clearTimeout(timer);
      ws?.close();
    };
  }, []); // one connection per page visit; filters apply client-side, no reconnect per filter change

  return state;
}

export default function Logs() {
  const { t } = useTheme();
  const junctions = useApi((signal) => api.listJunctions("summary", "asc", signal), []);
  const [junctionId, setJunctionId] = useState(null);
  const [level, setLevel] = useState("");
  const [rows, setRows] = useState([]);
  const [nextBefore, setNextBefore] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const filters = useRef({ junctionId, level });
  filters.current = { junctionId, level };

  const load = useCallback(async (beforeId, signal) => {
    setLoading(true);
    try {
      const data = await api.listLogs({ junctionId: junctionId ?? undefined, level: level || undefined, beforeId, limit: 100 }, signal);
      setRows((prev) => (beforeId ? [...prev, ...data.logs] : data.logs));
      setNextBefore(data.next_before_id);
      setError(null);
    } catch (err) {
      if (err.name !== "AbortError") setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [junctionId, level]);

  useEffect(() => {
    const controller = new AbortController();
    load(undefined, controller.signal);
    return () => controller.abort();
  }, [load]);

  const live = useLiveLogs((row) => {
    const f = filters.current;
    if (f.junctionId && row.junction_id !== f.junctionId) return;
    if (f.level && row.log_level !== f.level) return;
    setRows((prev) => [row, ...prev].slice(0, MAX_ROWS));
  });

  return (
    <div>
      <PageHeader
        title="System logs"
        subtitle={<span>Live stream: <strong>{live}</strong></span>}
        actions={<Button variant="blue" onClick={() => load()}>Refresh</Button>}
      />
      <div className="grid md:grid-cols-2 gap-4 max-w-2xl mb-6">
        <JunctionSelect junctions={junctions.data || []} value={junctionId} onChange={setJunctionId} allowAll />
        <Field label="Level">
          {(props) => (
            <select {...props} value={level} onChange={(e) => setLevel(e.target.value)}>
              {LEVELS.map((l) => <option key={l} value={l}>{l || "All levels"}</option>)}
            </select>
          )}
        </Field>
      </div>
      <Banner>{error}</Banner>
      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <caption className="sr-only">System logs, newest first</caption>
            <thead className={t.tableHead}>
              <tr>
                <th scope="col" className="px-3 py-2 text-left">Time</th>
                <th scope="col" className="px-3 py-2 text-left">Level</th>
                <th scope="col" className="px-3 py-2 text-left">Component</th>
                <th scope="col" className="px-3 py-2 text-left">Message</th>
              </tr>
            </thead>
            <tbody>
              <TableState colSpan={4} loading={loading && !rows.length} empty={!rows.length} emptyText="No logs yet" />
              {rows.map((l) => (
                <tr key={l.id} className={t.row}>
                  <td className="p-2 whitespace-nowrap">{new Date(l.timestamp).toLocaleString()}</td>
                  <td className={`p-2 font-semibold ${l.log_level === "ERROR" || l.log_level === "CRITICAL" ? "text-red-400" : l.log_level === "WARNING" ? "text-yellow-400" : ""}`}>
                    {l.log_level}
                  </td>
                  <td className="p-2">{l.component}</td>
                  <td className="p-2 break-words max-w-xl">{l.message}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {nextBefore && (
          <div className="mt-3">
            <Button variant="ghost" disabled={loading} onClick={() => load(nextBefore)}>Load older</Button>
          </div>
        )}
      </Card>
    </div>
  );
}
