# Sparkline

Ultra-lightweight inline chart — no axes, no tooltip, no interaction. Designed for dashboard cells, table rows, and VR HUD widgets where space is minimal. Optionally renders a gradient fill beneath the line.

---

## Quick Start

```typescript
import { createSparkline } from 'aerostat-charts';

const spark = createSparkline({
  container: '#cell',  // e.g. a 120×30px div
  sparkline: { lineWidth: 1.5, fillOpacity: 0.15 },
}, {
  x: new Float64Array(Array.from({ length: 60 }, (_, i) => i)),
  y: new Float64Array(Array.from({ length: 60 }, () => Math.random() * 100)),
});
```

---

## Options — `SparklineOptions`

Pass via `options.sparkline`:

| Property | Type | Default | Description |
|----------|------|---------|-------------|
| `lineWidth` | `number` | `1.5` | Line width in CSS pixels |
| `color` | `string` | Theme foreground | Line and fill color |
| `fillOpacity` | `number` | `0` | Area fill opacity below line (0 = no fill) |

---

## Data — `SparklineData`

Passed as the second argument to `createSparkline()`:

```typescript
interface SparklineData {
  x: Float64Array | number[];
  y: Float64Array | number[];
}
```

The viewport auto-fits to the data range with a small Y padding.

---

## Controller — `SparklineController`

```typescript
interface SparklineController {
  setData(data: SparklineData): void;  // Replace all data
  resize(width: number, height: number): void;
  destroy(): void;
  getCanvas(): HTMLCanvasElement;
}
```

---

## Grid Layout Example

Render 8 sparklines in a 4×2 grid:

```typescript
const container = document.getElementById('dashboard')!;
container.style.display = 'grid';
container.style.gridTemplateColumns = 'repeat(4, 1fr)';
container.style.gap = '4px';

const metrics = ['CPU', 'Memory', 'Disk', 'Network', 'Latency', 'Errors', 'Queue', 'Threads'];

for (const label of metrics) {
  const cell = document.createElement('div');
  cell.style.height = '55px';
  container.appendChild(cell);

  createSparkline({
    container: cell,
    sparkline: { lineWidth: 1.5, fillOpacity: 0.15 },
  }, {
    x: new Float64Array(Array.from({ length: 60 }, (_, i) => i)),
    y: new Float64Array(Array.from({ length: 60 }, () => Math.random() * 100)),
  });
}
```

---

## How It Works

Uses `initChart` directly (not the XY base) for minimal overhead. Renders with `LINE_VERT`/`LINE_FRAG` for the line and optionally `FILL_VERT`/`FILL_FRAG` for the area fill. No downsampling, axes, tooltip, or interaction — just raw WebGL line rendering.
