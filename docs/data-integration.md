# Data Integration

Aerostat Charts provides a simple imperative API for data — you push data in, the chart renders it. This guide covers all the patterns for getting data into your charts.

---

## Core Data API

Every XY chart (`Step`, `Bar`, `Lollipop`, `Scatter`, `Area`, `Sparkline`) exposes:

```typescript
interface ChartController {
  /** Replace all data — spring-animated transition */
  setData(data: SeriesData[]): void;

  /** Append streaming data to series 0 — auto-scrolling viewport */
  appendData(x: Float64Array | number[], y: Float64Array | number[]): void;

  /** Set viewport bounds (spring animated) */
  setViewport(viewport: Partial<Viewport>): void;

  /** Reset viewport to fit all data */
  fitData(): void;
}
```

### `setData()` — Full replacement

Best for: initial load, periodic refresh, user-triggered updates.

```typescript
const chart = createStepChart({ container: '#chart', theme: 'dark' });

// Load from API
const res = await fetch('/api/metrics');
const { timestamps, values } = await res.json();
chart.setData([{ x: timestamps, y: values }]);
```

### `appendData()` — Streaming

Best for: real-time dashboards, live monitoring, WebSocket feeds.

```typescript
// Append a single point
chart.appendData([Date.now()], [cpuUsage]);

// Append a batch
chart.appendData(
  Float64Array.from(batch.map(p => p.t)),
  Float64Array.from(batch.map(p => p.v)),
);
```

The viewport automatically scrolls to keep the latest data visible.

---

## Viewport & Streaming Options

Control how much data is visible and how the chart behaves during streaming:

```typescript
const chart = createStepChart({
  container: '#chart',

  // Show a specific range on first render
  initialViewport: { xMin: 0, xMax: 60, yMin: 0, yMax: 100 },

  // During appendData(), always show the last 120 X-axis units
  streamingWindow: 120,

  // Lock Y axis during streaming (don't auto-scale)
  streamingAutoScaleY: false,

  // Control how fast the viewport slides (spring physics)
  viewportPreset: 'smooth',   // 'snappy' | 'bouncy' | 'smooth' | 'heavy'
  // Or fine-tune:
  viewportSpring: { stiffness: 200, damping: 20, mass: 1 },
});
```

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `initialViewport` | `Partial<Viewport>` | Auto-fit | Initial X/Y range |
| `streamingWindow` | `number` | Current width | X-axis units to show during `appendData()` |
| `streamingAutoScaleY` | `boolean` | `true` | Auto-scale Y during streaming |
| `viewportPreset` | `string` | `'snappy'` | Spring preset for viewport animation |
| `viewportSpring` | `SpringOpts` | — | Custom spring config `{ stiffness, damping, mass }` |

### Example: 60-second live CPU monitor

```typescript
const chart = createStepChart({
  container: '#chart',
  theme: 'spatial',
  initialViewport: { xMin: 0, xMax: 60, yMin: 0, yMax: 100 },
  streamingWindow: 60,
  streamingAutoScaleY: false,
  viewportPreset: 'smooth',
  axes: {
    x: { format: (v) => `${Math.round(v)}s` },
    y: { format: (v) => `${Math.round(v)}%` },
  },
});

// Push data every 500ms
let t = 0;
setInterval(() => {
  t += 0.5;
  chart.appendData([t], [Math.random() * 80 + 10]);
}, 500);
```

---

## Connectors Package

For common data transports, install the separate connectors package:

```bash
npm install @inventhq/aerostat-connectors
```

This ships **separately** from the charts library — zero impact on chart bundle size and tree-shaking.

### SSE (Server-Sent Events)

```typescript
import { createStepChart } from '@vishinvents/aerostat-charts';
import { connectSSE } from '@inventhq/aerostat-connectors';

const chart = createStepChart({
  container: '#chart',
  streamingWindow: 300,  // 5 minutes of data
});

const handle = connectSSE(chart, '/api/metrics/stream', {
  parse: (data) => {
    const json = JSON.parse(data);
    return { x: json.timestamp, y: json.value };
  },
  reconnect: true,
  reconnectDelay: 2000,
  onOpen: () => console.log('SSE connected'),
  onError: (err) => console.warn('SSE error:', err),
});

// Cleanup
handle.stop();
```

**SSE Options:**

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `parse` | `(data: string) => { x, y }` | *required* | Parse SSE event data |
| `event` | `string` | `'message'` | EventSource event name |
| `reconnect` | `boolean` | `true` | Auto-reconnect on error |
| `reconnectDelay` | `number` | `2000` | Reconnect delay (ms) |
| `onOpen` | `() => void` | — | Connection open callback |
| `onError` | `(err) => void` | — | Error callback |

### WebSocket

```typescript
import { connectWS } from '@inventhq/aerostat-connectors';

const handle = connectWS(chart, 'wss://api.example.com/realtime', {
  parse: (data) => {
    const json = JSON.parse(data as string);
    return { x: json.ts, y: json.cpu };
  },
  reconnect: true,
  onOpen: () => console.log('WS connected'),
  onClose: (ev) => console.log('WS closed:', ev.code),
});
```

**WS Options:**

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `parse` | `(data: string \| ArrayBuffer) => { x, y }` | *required* | Parse WS message |
| `protocols` | `string \| string[]` | — | WebSocket sub-protocols |
| `reconnect` | `boolean` | `true` | Auto-reconnect on close |
| `reconnectDelay` | `number` | `2000` | Reconnect delay (ms) |
| `onOpen` / `onError` / `onClose` | callbacks | — | Lifecycle hooks |

### HTTP Polling

```typescript
import { connectPoll } from '@inventhq/aerostat-connectors';

const handle = connectPoll(chart, '/api/metrics/latest', {
  interval: 5000,
  parse: async (res) => {
    const json = await res.json();
    return { x: json.timestamp, y: json.value };
  },
  fetchInit: {
    headers: { 'Authorization': 'Bearer ...' },
  },
  onError: (err) => console.warn('Poll failed:', err),
});
```

**Poll Options:**

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `parse` | `(res: Response) => Promise<{ x, y }>` | *required* | Parse fetch response |
| `interval` | `number` | `5000` | Poll interval (ms) |
| `fetchInit` | `RequestInit` | — | Fetch options (headers, auth) |
| `onError` | `(err) => void` | — | Error callback |

### Batch Data

All connectors support returning arrays for batch appends:

```typescript
parse: (data) => {
  const points = JSON.parse(data);
  return {
    x: points.map((p: any) => p.timestamp),
    y: points.map((p: any) => p.value),
  };
}
```

---

## Manual Integration Patterns

If you don't want the connectors package, the raw API is simple enough to use directly:

### SSE (manual)

```typescript
const es = new EventSource('/api/stream');
es.onmessage = (e) => {
  const { x, y } = JSON.parse(e.data);
  chart.appendData([x], [y]);
};
```

### WebSocket (manual)

```typescript
const ws = new WebSocket('wss://api/realtime');
ws.onmessage = (e) => {
  const batch = JSON.parse(e.data);
  chart.appendData(batch.x, batch.y);
};
```

### Fetch + setInterval (manual)

```typescript
setInterval(async () => {
  const res = await fetch('/api/latest');
  const { x, y } = await res.json();
  chart.appendData([x], [y]);
}, 5000);
```

---

## Architecture Decision: Why Separate?

The connectors package ships separately for these reasons:

1. **Bundle size** — SSE/WS/fetch wrappers add bytes that most users don't need
2. **Tree-shaking** — transport connectors are side-effectful (they open connections), defeating tree-shaking if bundled
3. **Opinionated** — every team has their own auth, retry, and error handling patterns
4. **Versioning** — transport protocols evolve independently of chart rendering

The core chart API (`appendData`, `setData`, `setViewport`) is transport-agnostic by design. Any data source that can produce `{ x: number[], y: number[] }` works.

---

## TypeScript: `StreamableChart` Interface

Connectors target the minimal `StreamableChart` interface:

```typescript
interface StreamableChart {
  appendData(x: Float64Array | number[], y: Float64Array | number[]): void;
}
```

This means connectors work with any chart that has `appendData()` — including custom charts built on `createXYChart`.
