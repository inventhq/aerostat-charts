import type { StreamableChart, SSEConnectorOptions, ConnectorHandle } from './types';

/**
 * Connect a chart to a Server-Sent Events endpoint for real-time streaming.
 *
 * ```typescript
 * const handle = connectSSE(chart, '/api/metrics/stream', {
 *   parse: (data) => JSON.parse(data), // expects { x: number, y: number }
 * });
 * // Later: handle.stop();
 * ```
 */
export function connectSSE(
  chart: StreamableChart,
  url: string,
  options: SSEConnectorOptions,
): ConnectorHandle {
  let active = true;
  let es: EventSource | null = null;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

  const eventName = options.event ?? 'message';
  const reconnect = options.reconnect !== false;
  const reconnectDelay = options.reconnectDelay ?? 2000;

  function connect(): void {
    if (!active) return;
    es = new EventSource(url);

    es.addEventListener('open', () => {
      options.onOpen?.();
    });

    es.addEventListener(eventName, (ev: MessageEvent) => {
      if (!active) return;
      try {
        const { x, y } = options.parse(ev.data);
        const xa = Array.isArray(x) ? x : [x];
        const ya = Array.isArray(y) ? y : [y];
        chart.appendData(xa, ya);
      } catch { /* skip malformed events */ }
    });

    es.addEventListener('error', (ev: Event) => {
      options.onError?.(ev);
      if (reconnect && active) {
        es?.close();
        es = null;
        reconnectTimer = setTimeout(connect, reconnectDelay);
      }
    });
  }

  connect();

  return {
    stop() {
      active = false;
      es?.close();
      es = null;
      if (reconnectTimer) clearTimeout(reconnectTimer);
    },
    get active() { return active; },
  };
}
