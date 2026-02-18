# Lollipop Chart

Categorical chart with thin stems and SDF-rendered dot heads. The dot luminance encodes magnitude — brighter dots = higher values. Supports circle, square, and diamond dot shapes.

---

## Quick Start

```typescript
import { createLollipopChart } from 'aerostat-charts';

const chart = createLollipopChart({
  container: '#chart',
  data: [{
    x: new Float64Array([1, 2, 3, 4, 5]),
    y: new Float64Array([120, 340, 210, 450, 280]),
  }],
  lollipop: { dotShape: 'circle', dotRadius: 5, luminanceMagnitude: true },
});
```

---

## Options — `LollipopOptions`

Pass via `options.lollipop`:

| Property | Type | Default | Description |
|----------|------|---------|-------------|
| `stemColor` | `string` | Theme foreground | Stem line color |
| `stemWidth` | `number` | `1.5` | Stem line width in pixels |
| `dotRadius` | `number` | `5` | Dot radius in pixels |
| `dotShape` | `'circle' \| 'square' \| 'diamond'` | `'circle'` | SDF dot shape |
| `dotOutline` | `number` | `1.5` | Outline width in pixels |
| `luminanceMagnitude` | `boolean` | `true` | Encode y-value as dot brightness |

---

## Dot Shapes

All shapes are rendered via Signed Distance Field (SDF) in the fragment shader — resolution-independent, crisp at any size.

```typescript
// Circle — smooth, organic
{ lollipop: { dotShape: 'circle' } }

// Square — technical, precise
{ lollipop: { dotShape: 'square' } }

// Diamond — rotated square, distinctive
{ lollipop: { dotShape: 'diamond' } }
```

---

## Luminance Magnitude

When `luminanceMagnitude: true` (default), dot brightness scales with y-value:
- **Highest value** → full brightness (white on dark theme)
- **Lowest value** → 35% brightness (still visible)

This provides a no-color way to encode magnitude, ideal for spatial/VR contexts.

---

## Controller — `ChartController`

See [Shared Options → ChartController](../shared-options.md#chartcontroller-xy-charts).
