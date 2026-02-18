# Box Plot

Statistical distribution visualization rendered as a single quad per row. The fragment shader draws whiskers, IQR box, and median line — all via luminance layering with no color. Reuses the bullet graph's vertex shader for pixel-space quad positioning.

---

## Quick Start

```typescript
import { createBoxPlotChart } from 'aerostat-charts';

const boxplot = createBoxPlotChart({
  container: '#chart',
  boxplot: { labelWidth: 90, rowGap: 6 },
}, [
  { label: 'Latency',  min: 0.05, q1: 0.15, median: 0.25, q3: 0.40, max: 0.65 },
  { label: 'Duration', min: 0.10, q1: 0.30, median: 0.45, q3: 0.60, max: 0.85 },
  { label: 'CPU',      min: 0.20, q1: 0.40, median: 0.55, q3: 0.70, max: 0.90 },
]);
```

---

## Options — `BoxPlotOptions`

Pass via `options.boxplot`:

| Property | Type | Default | Description |
|----------|------|---------|-------------|
| `boxLuminance` | `number` | `0.25` (dark) · `0.78` (light) | IQR box fill brightness |
| `medianLuminance` | `number` | `1.0` (dark) · `0.0` (light) | Median line brightness |
| `whiskerLuminance` | `number` | `0.6` (dark) · `0.2` (light) | Whisker line brightness |
| `bgLuminance` | `number` | `0.08` (dark) · `0.95` (light) | Background brightness |
| `rowGap` | `number` | `6` | Spacing between rows in pixels |
| `labelWidth` | `number` | `80` | Label area width in pixels |

---

## Data — `BoxPlotData[]`

All values are normalized 0–1:

```typescript
interface BoxPlotData {
  label: string;
  min: number;       // Minimum whisker
  q1: number;        // First quartile (25th percentile)
  median: number;    // Median (50th percentile)
  q3: number;        // Third quartile (75th percentile)
  max: number;       // Maximum whisker
}
```

---

## Controller — `BoxPlotController`

```typescript
interface BoxPlotController {
  setData(data: BoxPlotData[]): void;
  resize(width: number, height: number): void;
  destroy(): void;
  getCanvas(): HTMLCanvasElement;
}
```

---

## Visual Anatomy

The fragment shader renders (bottom to top):

1. **Whisker line** — thin horizontal line from `min` to `max`
2. **Whisker caps** — vertical end marks at `min` and `max`
3. **IQR box** — filled rectangle from `q1` to `q3` with outline
4. **Median line** — high-contrast vertical stroke at `median`
