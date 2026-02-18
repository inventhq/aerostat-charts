# Halftone Heatmap

A 2D grid of variable-radius SDF circles rendered in a single draw call using `gl.POINTS`. Value is encoded as dot size — larger dots = higher values. Monochromatic with halo outline for background-agnostic visibility.

---

## Quick Start

```typescript
import { createHeatmapChart } from 'aerostat-charts';

const heatmap = createHeatmapChart({
  container: '#chart',
  heatmap: { edgeSoftness: 0.06, minRadius: 0.05, maxRadius: 0.48 },
}, {
  cols: 50,
  rows: 30,
  values: new Float32Array(1500).map(() => Math.random()),
});
```

---

## Options — `HeatmapOptions`

Pass via `options.heatmap`:

| Property | Type | Default | Description |
|----------|------|---------|-------------|
| `color` | `string` | Theme foreground | Dot fill color |
| `outlineColor` | `string` | Theme outline | Halo/outline color for contrast |
| `outlineWidth` | `number` | `0.12` | Outline as fraction of dot radius (0–1) |
| `edgeSoftness` | `number` | `0.04` | Smoothstep width for AA glow. Increase for VR. |
| `minRadius` | `number` | `0.05` | Minimum dot radius fraction. Prevents invisible cells. |
| `maxRadius` | `number` | `0.48` | Maximum dot radius fraction. Prevents overlap. |
| `showAxes` | `boolean` | `false` | Show axis labels |
| `xFormat` | `(col: number) => string` | — | X-axis label formatter |
| `yFormat` | `(row: number) => string` | — | Y-axis label formatter |

---

## Data — `HeatmapData`

Passed as the second argument to `createHeatmapChart()`:

```typescript
interface HeatmapData {
  cols: number;                // Number of columns
  rows: number;                // Number of rows
  values: Float32Array;        // Flat array, row-major, normalized 0–1
}
```

Values should be normalized to 0–1. The dot radius interpolates between `minRadius` and `maxRadius` based on this value.

---

## Controller — `HeatmapController`

```typescript
interface HeatmapController {
  setData(data: HeatmapData): void;  // Replace grid data
  resize(width: number, height: number): void;
  destroy(): void;
  getCanvas(): HTMLCanvasElement;
}
```

---

## How It Works

Each cell is a single point sprite (`gl.POINTS`). The vertex shader positions the point at the cell center and sets `gl_PointSize` proportional to `cellSize`. The fragment shader renders an SDF circle with:
- Data-driven radius (interpolated from `minRadius` to `maxRadius`)
- Anti-aliased outer edge via `smoothstep`
- Outline/halo ring for contrast on any background
