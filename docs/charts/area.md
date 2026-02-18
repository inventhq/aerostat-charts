# Area Chart

Multi-series line chart with gradient-filled area beneath each line. The fill fades from the line's opacity down to transparent at the y-axis minimum, providing visual weight without obscuring overlapping series.

**Difference from Step-Line Chart:** The area chart draws smooth diagonal lines between points with a gradient fill, while the step-line chart uses horizontal-then-vertical steps with a hatched (diagonal stripe) fill pattern. The area chart is better for continuous trends; the step chart is better for discrete/held values.

---

## Quick Start

```typescript
import { createAreaChart } from 'aerostat-charts';

const chart = createAreaChart({
  container: '#chart',
  data: [{
    x: new Float64Array([1, 2, 3, 4, 5]),
    y: new Float64Array([10, 40, 30, 80, 50]),
  }],
  area: { fillOpacity: 0.25, lineWidth: 1.5 },
});
```

---

## Options — `AreaOptions`

Pass via `options.area`:

| Property | Type | Default | Description |
|----------|------|---------|-------------|
| `fillOpacity` | `number` | `0.25` (dark/light) · `0.45` (spatial) | Alpha at the line edge; fades to 0 at bottom |
| `lineWidth` | `number` | `1.5` | Line width in CSS pixels |
| `color` | `string` | Theme foreground | Override fill and line color |

> **Note:** On `spatial` theme, `fillOpacity` defaults to `0.45` to remain visible against transparent backgrounds.

---

## Multi-Series

Pass multiple series in the `data` array. Each series gets its own fill and line, drawn back-to-front:

```typescript
const chart = createAreaChart({
  container: '#chart',
  data: [
    { x: timestamps, y: revenue, color: '#f97316' },
    { x: timestamps, y: movingAvg, color: '#f97316' },
  ],
  area: { fillOpacity: 0.2, lineWidth: 1.5 },
});
```

This produces the classic "two-line area" visualization where the upper line shows the raw signal and the lower line shows a smoothed average, both with gradient fills.

---

## Streaming

```typescript
chart.appendData(
  new Float64Array([Date.now()]),
  new Float64Array([newValue]),
);
```

---

## Controller — `ChartController`

See [Shared Options → ChartController](../shared-options.md#chartcontroller-xy-charts).

---

## How It Works

1. **Fill:** `FILL_VERT` / `FILL_FRAG` — triangle strip from data line to viewport bottom. Each vertex carries an alpha value (1.0 at the line, 0.0 at the bottom). The fragment shader multiplies by `fillOpacity`.
2. **Line:** `LINE_VERT` / `LINE_FRAG` — `gl.LINE_STRIP` connecting downsampled points.

Both programs share the same viewport/resolution/padding uniforms as all XY charts.
