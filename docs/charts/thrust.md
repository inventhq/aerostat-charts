# Thrust / Funnel Chart

Converging animated bands — multiple data streams taper from full width at the left to a single convergence point at the right, creating a "rocket exhaust" effect. Uses marching-ant particle animation to encode flow direction and velocity.

---

## Quick Start

```typescript
import { createThrustChart } from 'aerostat-charts';

const thrust = createThrustChart({
  container: '#chart',
  thrust: { speed: 1.2, dashDensity: 14, convergenceX: 0.92 },
}, [
  { label: 'Organic',  value: 42000 },
  { label: 'Paid',     value: 28000 },
  { label: 'Referral', value: 18000 },
  { label: 'Social',   value: 12000 },
  { label: 'Direct',   value: 8000 },
  { label: 'Email',    value: 5000 },
]);
```

---

## Options — `ThrustOptions`

Pass via `options.thrust`:

| Property | Type | Default | Description |
|----------|------|---------|-------------|
| `speed` | `number` | `1` | Animation speed multiplier |
| `dashDensity` | `number` | `14` | Marching-ant dash cycles along path |
| `convergenceX` | `number` | `0.95` | Convergence point as fraction of width (0–1) |
| `minOpacity` | `number` | `0.15` | Minimum band opacity for smallest values |

---

## Data — `ThrustData[]`

Passed as the second argument:

```typescript
interface ThrustData {
  label: string;    // Band label (rendered to the left)
  value: number;    // Band value — determines proportional width
}
```

Band widths are proportional to their `value` relative to the total. Larger values get wider bands and higher opacity.

---

## Controller — `ThrustController`

```typescript
interface ThrustController {
  setData(data: ThrustData[]): void;
  resize(width: number, height: number): void;
  destroy(): void;
  getCanvas(): HTMLCanvasElement;
}
```

---

## How It Works

1. Bands are stacked vertically, centered, with proportional heights
2. Each band tapers via cubic Bezier from full width → near-zero at convergence point
3. Width falloff uses `t²` for smooth deceleration into the convergence
4. Animated using the same `FLOW_VERT` / `FLOW_FRAG` shaders as the Flow Stream chart
5. Each band has a unique phase offset for visual differentiation
6. Opacity scales with relative value — larger bands are brighter
