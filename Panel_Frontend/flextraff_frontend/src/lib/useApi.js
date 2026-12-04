// Data-loading hook with cancellation (F26): every reload aborts the previous
// request, so a slow response for an old filter can never overwrite a newer one.
import { useCallback, useEffect, useRef, useState } from "react";

export function useApi(loader, deps, { intervalMs } = {}) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const controllerRef = useRef(null);
  const loaderRef = useRef(loader);
  loaderRef.current = loader;

  const reload = useCallback(async () => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setLoading(true);
    try {
      const result = await loaderRef.current(controller.signal);
      if (!controller.signal.aborted) {
        setData(result);
        setError(null);
      }
    } catch (err) {
      if (!controller.signal.aborted && err.name !== "AbortError") setError(err.message || String(err));
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
    // deps are supplied by the caller
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => {
    reload();
    if (!intervalMs) return () => controllerRef.current?.abort();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") reload();
    }, intervalMs);
    return () => {
      clearInterval(timer);
      controllerRef.current?.abort();
    };
  }, [reload, intervalMs]);

  return { data, error, loading, reload, setData };
}
