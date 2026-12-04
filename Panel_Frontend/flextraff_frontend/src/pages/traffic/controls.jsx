import { useEffect, useMemo, useState } from "react";
import { Banner, Button, Card, Field, JunctionSelect, PageHeader } from "../../components/ui";
import { useFeedback } from "../../components/ui/Feedback";
import {
  AUTO_MAX_RANGE, AUTO_MIN_RANGE, LANES, MANUAL_GREEN_MAX, MANUAL_GREEN_MIN, YELLOW_MAX, YELLOW_MIN,
} from "../../config";
import { validateManual } from "../../lib/traffic";
import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";
import { api } from "../../lib/apiClient";
import { useApi } from "../../lib/useApi";

const EXPIRY_OPTIONS = [15, 30, 60, 120, 240, 480, 1440];

// Every change goes through /api/v1/controls, which is what the MQTT plan
// responder reads (F6, I3). Nothing is written to traffic_cycles from here.
export default function Controls() {
  const { t } = useTheme();
  const { toast, confirm } = useFeedback();
  const { canOperate } = useAuth();
  const junctions = useApi((signal) => api.listJunctions("summary", "asc", signal), []);
  const [junctionId, setJunctionId] = useState(null);

  useEffect(() => {
    if (!junctionId && junctions.data?.length) setJunctionId(junctions.data[0].id);
  }, [junctions.data, junctionId]);

  const config = useApi(
    (signal) => (junctionId ? api.getControls(junctionId, signal) : Promise.resolve(null)),
    [junctionId],
  );

  const [mode, setMode] = useState("automatic");
  const [auto, setAuto] = useState({ min: 15, max: 90 });
  const [greens, setGreens] = useState([30, 30, 30, 30]);
  const [yellow, setYellow] = useState(5);
  const [expiry, setExpiry] = useState(60);
  const [saving, setSaving] = useState(false);

  // Load the server's state into the form; mode comes from the server, not from cycle rows (F6e)
  useEffect(() => {
    const c = config.data;
    if (!c) return;
    setMode(c.mode === "manual" ? "manual" : "automatic");
    setAuto({ min: c.auto_config?.min_time ?? 15, max: c.auto_config?.max_time ?? 90 });
    if (c.manual_config) {
      setGreens([1, 2, 3, 4].map((i) => c.manual_config[`lane_${i}_green_time`] ?? 30));
      setYellow(c.manual_config.yellow_time ?? 5);
    } else {
      setYellow(c.auto_config?.yellow_light_duration ?? 5);
    }
  }, [config.data]);

  const manualErrors = useMemo(() => validateManual(greens, yellow), [greens, yellow]);
  const autoError =
    auto.min < AUTO_MIN_RANGE[0] || auto.min > AUTO_MIN_RANGE[1] ? `Minimum must be ${AUTO_MIN_RANGE.join("–")} s`
      : auto.max < AUTO_MAX_RANGE[0] || auto.max > AUTO_MAX_RANGE[1] ? `Maximum must be ${AUTO_MAX_RANGE.join("–")} s`
        : auto.min >= auto.max ? "Minimum must be less than maximum" : null;
  // Cycle = greens + yellow for every approach, exactly as the backend computes it (I7)
  const cycleTime = greens.reduce((a, b) => a + (Number(b) || 0), 0) + 4 * (Number(yellow) || 0);

  const save = async (e) => {
    e.preventDefault();
    if (!junctionId) return;
    setSaving(true);
    try {
      if (mode === "automatic") {
        if (autoError) return;
        await api.setAutoControls(junctionId, { min_lane_time: auto.min, max_lane_time: auto.max });
        toast(`Automatic mode: green between ${auto.min} and ${auto.max} s`);
      } else {
        if (Object.keys(manualErrors).length) return;
        const ok = await confirm({
          title: "Apply manual override?",
          message: `Fixed greens ${greens.join(" / ")} s with ${yellow} s yellow (cycle ${cycleTime} s) for ${expiry} minutes. The controller applies it at its next phase change.`,
          confirmLabel: "Apply override",
          danger: true,
        });
        if (!ok) return;
        await api.setManualControls(junctionId, {
          lane_1_green_time: greens[0], lane_2_green_time: greens[1],
          lane_3_green_time: greens[2], lane_4_green_time: greens[3],
          yellow_time: yellow, expires_in_minutes: expiry,
        });
        toast(`Manual override active for ${expiry} minutes`);
      }
      config.reload();
    } catch (err) {
      toast(err.message, "error"); // supabase-style silent failures are gone: errors reach the user (F6c)
    } finally {
      setSaving(false);
    }
  };

  const endOverride = async () => {
    try {
      await api.disableManual(junctionId);
      toast("Manual override ended; back to automatic");
      config.reload();
    } catch (err) {
      toast(err.message, "error");
    }
  };

  const manualActive = config.data?.mode === "manual";
  const expiresAt = config.data?.manual_config?.expires_at;

  return (
    <div className="max-w-3xl">
      <PageHeader title="Signal controls" subtitle="Changes apply at the junction controller's next phase change." />
      <div className="max-w-sm mb-6">
        <JunctionSelect junctions={junctions.data || []} value={junctionId} onChange={setJunctionId} />
      </div>
      <Banner>{junctions.error || config.error}</Banner>
      {manualActive && (
        <Banner kind="warning">
          Manual override is active{expiresAt ? ` until ${new Date(expiresAt).toLocaleString()}` : ""}.{" "}
          {canOperate && <button type="button" className="underline" onClick={endOverride}>End it now</button>}
        </Banner>
      )}
      {!canOperate && <Banner kind="warning">Observers can view settings but not change them.</Banner>}

      <form onSubmit={save}>
        <Card>
          <fieldset disabled={!canOperate || !junctionId || saving} className="space-y-6">
            <Field label="Mode">
              {(props) => (
                <select {...props} value={mode} onChange={(e) => setMode(e.target.value)}>
                  <option value="automatic">Automatic (adaptive)</option>
                  <option value="manual">Manual override</option>
                </select>
              )}
            </Field>

            {mode === "automatic" ? (
              <div className="grid md:grid-cols-2 gap-4">
                <Field label="Minimum green per approach (s)" error={autoError && auto.min >= auto.max ? autoError : null}>
                  {(props) => (
                    <input {...props} type="number" min={AUTO_MIN_RANGE[0]} max={AUTO_MIN_RANGE[1]} value={auto.min}
                      onChange={(e) => setAuto((a) => ({ ...a, min: Number(e.target.value) }))} />
                  )}
                </Field>
                <Field label="Maximum green per approach (s)" error={autoError && auto.min < auto.max ? autoError : null}>
                  {(props) => (
                    <input {...props} type="number" min={AUTO_MAX_RANGE[0]} max={AUTO_MAX_RANGE[1]} value={auto.max}
                      onChange={(e) => setAuto((a) => ({ ...a, max: Number(e.target.value) }))} />
                  )}
                </Field>
              </div>
            ) : (
              <>
                <div className="grid md:grid-cols-2 gap-4">
                  {LANES.map((lane, i) => (
                    <Field key={lane} label={`${lane} green (s)`} error={manualErrors[`lane${i}`]}>
                      {(props) => (
                        <input {...props} type="number" min={MANUAL_GREEN_MIN} max={MANUAL_GREEN_MAX} value={greens[i]}
                          onChange={(e) => setGreens((g) => g.map((v, j) => (j === i ? Number(e.target.value) : v)))} />
                      )}
                    </Field>
                  ))}
                  <Field label="Yellow per approach (s)" error={manualErrors.yellow}>
                    {(props) => (
                      <input {...props} type="number" min={YELLOW_MIN} max={YELLOW_MAX} value={yellow}
                        onChange={(e) => setYellow(Number(e.target.value))} />
                    )}
                  </Field>
                  <Field label="Override ends after">
                    {(props) => (
                      <select {...props} value={expiry} onChange={(e) => setExpiry(Number(e.target.value))}>
                        {EXPIRY_OPTIONS.map((m) => (
                          <option key={m} value={m}>{m < 60 ? `${m} minutes` : `${m / 60} hour${m > 60 ? "s" : ""}`}</option>
                        ))}
                      </select>
                    )}
                  </Field>
                </div>
                <p className={`text-sm ${t.muted}`}>
                  Total cycle: <strong>{cycleTime} s</strong> (greens + 4 × yellow; the controller adds a short all-red between phases).
                </p>
              </>
            )}
            <Button type="submit" disabled={!canOperate || saving}>{saving ? "Saving…" : "Save settings"}</Button>
          </fieldset>
        </Card>
      </form>
    </div>
  );
}
