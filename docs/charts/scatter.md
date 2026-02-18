# Scatter Plot

Point cloud visualization using SDF point sprites. Reuses the same dot rendering as the lollipop chart but without stems — just dots positioned in XY data space. Supports luminance-encoded magnitude, multiple shapes, and up to 1M+ points via LTTB downsampling.

---

## Quick Start

```typescript
import { createScatterChart } from 'aerostat-charts';

const chart = createScatterChart({
  container: '#chart',
  data: [{
    x: new Float64Array(1000).map(() => Math.random() * 100),
    y: new Float64Array(1000).map(() => Math.random() * 100),
  }],
  scatter: { dotRadius: 4, dotShape: 'circle', luminanceMagnitude: true },
});
```

---

## Options — `ScatterOptions`

Pass via `options.scatter`:

| Property | Type | Default | Description |
|----------|------|---------|-------------|
| `dotRadius` | `number` | `4` | Dot radius in CSS pixels |
| `dotShape` | `string` | `'circle'` | `'circle'`, `'square'`, or `'diamond'` |
| `dotOutline` | `number` | `1.5` | Outline width in pixels |
| `luminanceMagnitude` | `boolean` | `true` | Encode y-value as brightness |
| `color` | `string` | Theme foreground | Override dot fill color |

---

## Multi-Series

```typescript
const chart = createScatterChart({
  container: '#chart',
  data: [
    { x: groupA_x, y: groupA_y, color: '#ffffff' },
    { x: groupB_x, y: groupB_y, color: '#888888' },
  ],
  scatter: { dotRadius: 3 },
});
```

---

## Controller — `ChartController`

See [Shared Options → ChartController](../shared-options.md#chartcontroller-xy-charts).
