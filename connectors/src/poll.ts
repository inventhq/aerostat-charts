import type { StreamableChart, PollConnectorOptions, ConnectorHandle } from './types';

/**
 * Connect a chart to an HTTP endpoint via polling for periodic data updates.
 *
 * ```typescript
 * const handle = connectPoll(chart, '/api/metrics/latest', {
 *   interval: 5000,
 *   parse: async (res) => {
 *     const json = await res.json();
 *     return { x: json.timestamp, y: json.value };
 *   },
 * });
 * // Later: handle.stop();
 * ```
 */
export function connectPoll(
  chart: StreamableChart,
  url: string,
  options: PollConnectorOptions,
): ConnectorHandle {
  let active = true;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const interval = options.interval ?? 5000;

  async function poll(): Promise<void> {
    if (!active) return;
    try {
      const res = await fetch(url, options.fetchInit);
      if (!active) return;
      const { x, y } = await options.parse(res);
      const xa = Array.isArray(x) ? x : [x];
      const ya = Array.isArray(y) ? y : [y];
      chart.appendData(xa, ya);
    } catch (err) {
      options.onError?.(err as Error);
    }
    if (active) {
      timer = setTimeout(poll, interval);
    }
  }

  poll();

  return {
    stop() {
      active = false;
      if (timer) clearTimeout(timer);
    },
    get active() { return active; },
  };
}
