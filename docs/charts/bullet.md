# Bullet Graph

High-density linear gauge using luminance layering — the no-color replacement for traditional red/yellow/green gauges. Each bullet is rendered as a single quad with a fragment shader that slices it into background ranges, an actual-value bar, and a target marker.

---

## Quick Start

```typescript
import { createBulletChart } from 'aerostat-charts';

const bullet = createBulletChart({
  container: '#chart',
  bullet: { labelWidth: 90, rowGap: 6 },
}, [
  { label: 'Revenue', actual: 0.75, target: 0.85, ranges: [0.4, 0.7, 1.0] },
  { label: 'Profit',  actual: 0.55, target: 0.90, ranges: [0.3, 0.6, 1.0] },
  { label: 'Uptime',  actual: 0.97, target: 0.99, ranges: [0.9, 0.95, 1.0] },
]);
```

---

## Options — `BulletOptions`

Pass via `options.bullet`:

| Property | Type | Default | Description |
|----------|------|---------|-------------|
| `barLuminance` | `number` | `1.0` (dark) · `0.0` (light) | Actual-value bar brightness |
| `targetLuminance` | `number` | `1.0` (dark) · `0.0` (light) | Target marker brightness |
| `bgLuminance` | `number` | `0.05` (dark) · `0.92` (light) | Background behind ranges |
| `rangeLuminances` | `[number, number, number]` | `[0.35, 0.22, 0.12]` | Luminance for [good, satisfactory, poor] |
| `barHeight` | `number` | `0.12` | Bar half-height as fraction of row |
| `targetHeight` | `number` | `0.3` | Target marker half-height as fraction |
| `showTicks` | `boolean` | `true` | Show 3 tick marks at bottom |
| `rowGap` | `number` | `8` | Spacing between rows in pixels |
| `labelWidth` | `number` | `80` | Label area width in pixels |

---

## Data — `BulletData[]`

Passed as the second argument:

```typescript
interface BulletData {
  label: string;                       // Label text
  actual: number;                      // Actual value (0–1)
  target: number;                      // Target marker (0–1)
  ranges: [number, number, number];    // Three range thresholds, ascending
}
```

**Range interpretation:**
- `ranges[0]` → "Poor" zone boundary (darkest gray)
- `ranges[1]` → "Satisfactory" zone boundary (medium gray)
- `ranges[2]` → "Good" zone boundary (lightest gray, usually 1.0)

---

## Controller — `BulletController`

```typescript
interface BulletController {
  setData(data: BulletData[]): void;                    // Replace all data
  setBullet(index: number, bullet: Partial<BulletData>): void;  // Update one
  resize(width: number, height: number): void;
  destroy(): void;
  getCanvas(): HTMLCanvasElement;
}
```

### Updating a Single Bullet

```typescript
// Animate a KPI update
bullet.setBullet(0, { actual: 0.82 });
```

---

## Visual Hierarchy

The fragment shader renders 4 layers per quad (bottom to top):

1. **Background ranges** — three luminance bands (dark → medium → light)
2. **Actual-value bar** — centered horizontal strip at full contrast
3. **Target marker** — thin perpendicular stroke with 1px drop shadow
4. **Tick marks** — three evenly-spaced marks at the bottom edge
