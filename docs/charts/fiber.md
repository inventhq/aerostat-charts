# Photonic Fiber Chart

Two rendering styles for Sankey topology in a single chart:

- **`'fiber'`** (default) — Luminous fiber-optic lines with traveling photon pulses. Additive blending makes convergence hotspots glow brighter.
- **`'sankey'`** — PostHog-style filled bezier bands with stacked node bars. Standard alpha blending creates visual density at overlaps.

Replaces the legacy Flow Stream and Thrust/Funnel charts with a unified, lighter-weight visualization.

### Fiber Mode (default)
- **Fiber brightness** → volume (brighter = higher value)
- **Pulse speed** → velocity (faster pulses = faster flow)
- **Additive glow** → convergence hotspots emerge automatically
- **Glow nodes** → junction points with radial bloom

### Sankey Mode
- **Band width** → volume (wider = more data)
- **Band opacity** → overlapping bands create visual density
- **Node bar height** → total in/out volume
- **Stacked connections** → bands connect to specific positions on node bars

---

## Quick Start

### Fiber Style (animated photon pulses)

```typescript
import { createFiberChart } from 'aerostat-charts';

const fiber = createFiberChart({
  container: '#chart',
  fiber: { style: 'fiber', speed: 1, pulseCount: 6, glowFalloff: 12 },
}, {
  nodes: [
    { id: 'landing', label: 'Landing', stage: 0 },
    { id: 'signup',  label: 'Sign Up', stage: 1 },
    { id: 'active',  label: 'Active',  stage: 2 },
    { id: 'churn',   label: 'Churn',   stage: 1, dropoff: true },
  ],
  links: [
    { source: 'landing', target: 'signup', value: 1000 },
    { source: 'landing', target: 'churn',  value: 200 },
    { source: 'signup',  target: 'active', value: 800 },
  ],
});
```

### Sankey Style (filled bands with stacked bars)

```typescript
const sankey = createFiberChart({
  container: '#chart',
  fiber: { style: 'sankey', bandOpacity: 0.45, nodeBarWidth: 10 },
}, flowData);
```

---

## Options — `FiberOptions`

Pass via `options.fiber`:

| Property | Type | Default | Mode | Description |
|----------|------|---------|------|-------------|
| `style` | `'fiber' \| 'sankey'` | `'fiber'` | Both | Rendering style |
| `color` | `string` | Theme foreground | Both | Fiber/band and node color |
| `speed` | `number` | `1` | Fiber | Animation speed multiplier |
| `glowFalloff` | `number` | `12` | Fiber | Gaussian core tightness (higher = sharper) |
| `pulseCount` | `number` | `8` | Fiber | Number of photon pulse cells per fiber |
| `minFiberWidth` | `number` | `3` | Fiber | Minimum fiber glow half-width (px) |
| `maxFiberWidth` | `number` | `8` | Fiber | Maximum fiber glow half-width (px) |
| `ghostOpacity` | `number` | `0.15` / `0.35` | Fiber | Base opacity (auto-boosted on spatial) |
| `nodeGlowSize` | `number` | `24` | Fiber | Node glow diameter (px) |
| `bandOpacity` | `number` | `0.45` / `0.55` | Sankey | Band fill opacity (auto-boosted on spatial) |
| `nodeBarWidth` | `number` | `10` | Sankey | Node bar width in px |

---

## Data

Uses the same `FlowData`, `FlowNode`, and `FlowLink` types:

### `FlowNode`

```typescript
interface FlowNode {
  id: string;          // Unique identifier
  label?: string;      // Display label (defaults to id)
  stage: number;       // Column index (0, 1, 2, …)
  dropoff?: boolean;   // Drop-off node (dimmer, gravity-curve paths)
}
```

### `FlowLink`

```typescript
interface FlowLink {
  source: string;      // Source node id
  target: string;      // Target node id
  value: number;       // Flow volume (normalized internally)
  speed?: number;      // Pulse animation speed (default: 1)
}
```

### `FlowData`

```typescript
interface FlowData {
  nodes: FlowNode[];
  links: FlowLink[];
}
```

---

## Controller — `FiberController`

```typescript
interface FiberController {
  setData(data: FlowData): void;   // Replace data and re-layout
  resize(width: number, height: number): void;
  destroy(): void;
  getCanvas(): HTMLCanvasElement;
}
```

---

## Rendering

### Shader Pipeline

1. **FLOW_VERT** — shared pixel-space vertex shader positions bezier strip quads
2. **FIBER_FRAG** — per-fragment photon pulse with gaussian cross-section:
   - Steep `exp(-falloff * d²)` core with hard edge cutoff at 55%
   - Traveling pulse: `exp(-8·(1-cell))` wavefront with exponential tail
   - Secondary half-cell offset pulse at 30% brightness for density
   - No glow expansion during pulses — brightness only, no width bloom
3. **FIBER_NODE_FRAG** — radial glow point sprites with subtle ring

### Blending

| Theme | Blend Mode | Effect |
|-------|-----------|--------|
| Dark | `SRC_ALPHA, ONE` (additive) | Light accumulates at convergence |
| Spatial | `SRC_ALPHA, ONE` (additive) | Same — auto-boosted opacity |
| Light | `SRC_ALPHA, ONE_MINUS_SRC_ALPHA` (standard) | Dark fibers on white |

---

## Layout Algorithm

1. Nodes grouped by `stage` → positioned in columns
2. Node radius proportional to `sqrt(volume)` for area-correct perception
3. Links anchored tangentially on node edges
4. S-curves via cubic Bezier: horizontal from source → horizontal into destination
5. Drop-off paths use gravity curves (horizontal shelf then vertical drop)
6. Fiber width tapers proportionally from source to destination

---

## Tooltip

Hover over nodes to see volume and label:
```
Homepage — 6,300
Bounce (drop-off) — 1,200
```

---

## Bundle Size

~11.2 KB raw (tree-shaken contribution). Includes Sankey layout engine + 3 custom shaders (FIBER_FRAG, SANKEY_FRAG, FIBER_NODE_FRAG). Reuses `FLOW_VERT` and `FLOW_NODE_VERT` from shared shader pool. Both styles are included — the unused frag shader is eliminated by minification dead-code when only one style path is taken.
