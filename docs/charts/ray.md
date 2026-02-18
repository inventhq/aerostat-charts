# Ray Chart

Radial / spider / radar chart — data values are plotted as rays from a central point. Concentric ghost rings provide scale reference. Labels are rendered around the perimeter.

---

## Quick Start

```typescript
import { createRayChart } from 'aerostat-charts';

const ray = createRayChart({
  container: '#chart',
  ray: { lineWidth: 2.5, ghostRings: true, ringCount: 4 },
}, [
  { label: 'Speed', value: 0.8 },
  { label: 'Power', value: 0.6 },
  { label: 'Range', value: 0.9 },
  { label: 'Cost',  value: 0.4 },
  { label: 'Size',  value: 0.7 },
]);
```

---

## Options — `RayOptions`

Pass via `options.ray`:

| Property | Type | Default | Description |
|----------|------|---------|-------------|
| `color` | `string` | Theme foreground | Ray line color |
| `lineWidth` | `number` | `2.5` | Ray line width in pixels |
| `innerRadius` | `number` | `0.08` | Inner radius fraction (0 = full rays, >0 = donut) |
| `ghostRings` | `boolean` | `true` | Show concentric reference rings |
| `ringCount` | `number` | `4` | Number of ghost rings (at 25/50/75/100%) |
| `ringColor` | `string` | Theme fgDim | Ghost ring color |
| `showLabels` | `boolean` | `true` | Show category labels around perimeter |

---

## Data — `RayData[]`

Passed as the second argument to `createRayChart()`:

```typescript
interface RayData {
  label?: string;   // Category label
  value: number;    // 0–1 normalized (1 = full radius)
}
```

---

## Controller — `RayController`

```typescript
interface RayController {
  setData(data: RayData[]): void;
  resize(width: number, height: number): void;
  destroy(): void;
  getCanvas(): HTMLCanvasElement;
}
```
