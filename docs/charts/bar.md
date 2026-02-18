# Bar Chart

Apple-style rounded vertical bars with SDF smooth corners, vertical gradient fill, and staggered grow animation on initial render. Monochromatic by default — uses theme foreground color.

---

## Quick Start

```typescript
import { createBarChart } from 'aerostat-charts';

const chart = createBarChart({
  container: '#chart',
  data: [{
    x: new Float64Array([1, 2, 3, 4, 5]),
    y: new Float64Array([120, 340, 210, 450, 280]),
  }],
  bar: { widthRatio: 0.7, topAlpha: 0.85, cornerRadius: 6 },
});
```

---

## Options — `BarOptions`

Pass via `options.bar`:

| Property | Type | Default | Description |
|----------|------|---------|-------------|
| `color` | `string` | Theme foreground | Bar fill color (monotone by default) |
| `widthRatio` | `number` | `0.8` | Bar width as fraction of available space (0–1) |
| `topAlpha` | `number` | `0.9` | Gradient alpha at bar top |
| `cornerRadius` | `number` | `6` | Rounded corner radius in pixels (auto-clamped) |

---

## Grow Animation

Bars animate in on initial render with a staggered vertical grow effect:

- **Per-bar duration:** 0.4s with ease-out cubic easing
- **Stagger:** Left-to-right, 0.8s total spread
- **Total animation:** ~1.2s for all bars to reach full height
- Automatically triggers on first data load; subsequent `setData()` calls transition via spring animation

---

## Rendering

Each bar is rendered as an SDF (Signed Distance Field) rounded rectangle:

1. **BAR_VERT** — vertex shader computes bar pixel size, applies grow animation with staggered delay by x-position
2. **BAR_FRAG** — fragment shader evaluates `roundedBoxSDF()` for smooth anti-aliased corners with vertical gradient

---

## Multi-Series

```typescript
const chart = createBarChart({
  container: '#chart',
  data: [
    { x: categories, y: revenue },
    { x: categories, y: expenses },
  ],
});
```

Series are drawn in order — later series overlay earlier ones. For grouped bars, offset x values manually.

---

## Controller — `ChartController`

See [Shared Options → ChartController](../shared-options.md#chartcontroller-xy-charts).
