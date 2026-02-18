import type { StreamableChart, WSConnectorOptions, ConnectorHandle } from './types';

/**
 * Connect a chart to a WebSocket endpoint for real-time streaming.
 *
 * ```typescript
 * const handle = connectWS(chart, 'wss://api.example.com/realtime', {
 *   parse: (data) => JSON.parse(data as string), // expects { x: number, y: number }
 * });
 * // Later: handle.stop();
 * ```
 */
export function connectWS(
  chart: StreamableChart,
  url: string,
  options: WSConnectorOptions,
): ConnectorHandle {
  let active = true;
  let ws: WebSocket | null = null;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

  const reconnect = options.reconnect !== false;
  const reconnectDelay = options.reconnectDelay ?? 2000;

  function connect(): void {
    if (!active) return;
    ws = new WebSocket(url, options.protocols);

    ws.addEventListener('open', () => {
      options.onOpen?.();
    });

    ws.addEventListener('message', (ev: MessageEvent) => {
      if (!active) return;
      try {
        const { x, y } = options.parse(ev.data);
        const xa = Array.isArray(x) ? x : [x];
        const ya = Array.isArray(y) ? y : [y];
        chart.appendData(xa, ya);
      } catch { /* skip malformed messages */ }
    });

    ws.addEventListener('error', (ev: Event) => {
      options.onError?.(ev);
    });

    ws.addEventListener('close', (ev: CloseEvent) => {
      options.onClose?.(ev);
      if (reconnect && active) {
        ws = null;
        reconnectTimer = setTimeout(connect, reconnectDelay);
      }
    });
  }

  connect();

  return {
    stop() {
      active = false;
      ws?.close();
      ws = null;
      if (reconnectTimer) clearTimeout(reconnectTimer);
    },
    get active() { return active; },
  };
}
