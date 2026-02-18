# Step-Line Chart

A time-series chart that connects data points with horizontal-then-vertical step transitions instead of diagonal lines. Ideal for discrete data, financial OHLC-adjacent charts, and sensor readings where values hold until the next change.

**Visual features:**
- Double-stroke outlined line with SDF anti-aliasing
- Ghost hatch fill (diagonal stripes) under the step line
- Dash patterns: solid, dash, dot, dash-dot
- Spring-animated data transitions + viewport

---

## Quick Start

```typescript
import { createStepChart } from 'aerostat-charts';

const chart = createStepChart({
  container: '#chart',
  data: [{
    x: new Float64Array([1, 2, 3, 4, 5]),
    y: new Float64Array([10, 40, 30, 80, 50]),
  }],
  theme: 'dark',
  step: {
    lineWidth: 2.5,
    ghostFill: true,
    hatchSpacing: 6,
  },
});
```

---

## Options — `StepOptions`

Pass via `options.step`:

| Property | Type | Default | Description |
|----------|------|---------|-------------|
| `color` | `string` | Theme foreground | Line color (hex or rgba) |
| `lineWidth` | `number` | `2.5` | Line width in CSS pixels |
| `ghostFill` | `boolean` | `true` | Enable diagonal hatch fill under the line |
| `hatchSpacing` | `number` | `6` | Hatch stripe spacing in pixels |
| `hatchWidth` | `number` | `1.5` | Hatch stripe width in pixels |
| `outlineColor` | `string` | Theme outline | Outline color for double-stroke effect |

---

## Dash Patterns

Set per-series via `SeriesData.dash`:

```typescript
chart.setData([
  { x, y, dash: 'solid' },      // ———————————
  { x, y2, dash: 'dash' },      // — — — — — —
  { x, y3, dash: 'dot' },       // · · · · · ·
  { x, y4, dash: 'dash-dot' },  // — · — · — ·
]);
```

---

## Multi-Series

```typescript
const chart = createStepChart({
  container: '#chart',
  data: [
    { x, y: revenue, color: '#ffffff' },
    { x, y: cost, color: '#888888', dash: 'dash' },
  ],
  step: { ghostFill: true },
});
```

---

## Streaming (100K pts/sec)

```typescript
setInterval(() => {
  const x = new Float64Array([Date.now()]);
  const y = new Float64Array([sensorValue()]);
  chart.appendData(x, y);
}, 10);
```

Data is stored in a ring buffer (default 5M capacity). Oldest points are dropped when capacity is exceeded.

---

## Controller — `ChartController`

See [Shared Options → ChartController](../shared-options.md#chartcontroller-xy-charts).

---

## How It Works

1. Raw data → **LTTB downsampling** to ≤4K visible points
2. Downsampled points → **step vertices** (horizontal-then-vertical corners inserted)
3. Step vertices → **outlined thick-line buffer** (miter-joined triangle strip with per-vertex arc length)
4. Optional **hatch fill buffer** (triangle strip from step line to y-axis bottom)
5. Fragment shaders: SDF anti-aliased edges, double-stroke outline, dash pattern via arc length modulo
