# Flow Stream (Sankey)

Animated monochromatic Sankey diagram with marching-ant particle flow. Nodes are positioned by stage columns, links are cubic Bezier S-curves with width proportional to flow volume. Drop-off nodes render as hollow circles with gravity-curve paths.

**Visual encoding (no color):**
- **Width** → volume
- **Speed** → velocity (animated marching dots)
- **Luminance** → relative importance (brighter = higher volume)
- **Hollow nodes** → drop-off / churn

---

## Quick Start

```typescript
import { createFlowChart } from 'aerostat-charts';

const flow = createFlowChart({
  container: '#chart',
  flow: { dashDensity: 18, speed: 1, ghostOpacity: 0.12 },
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

---

## Options — `FlowOptions`

Pass via `options.flow`:

| Property | Type | Default | Description |
|----------|------|---------|-------------|
| `color` | `string` | Theme foreground | Path color |
| `outlineColor` | `string` | Theme outline | Path outline color |
| `dashDensity` | `number` | `8` | Dash cycles along path length |
| `speed` | `number` | `1` | Default animation speed multiplier |
| `nodeStroke` | `number` | `2` | Node outline width in pixels |
| `minPathWidth` | `number` | `2` | Minimum path width in pixels |
| `maxPathWidth` | `number` | `30` | Maximum path width in pixels |
| `ghostOpacity` | `number` | `0.15` | Opacity for low-value flows |

---

## Data

### `FlowNode`

```typescript
interface FlowNode {
  id: string;          // Unique identifier
  label?: string;      // Display label (defaults to id)
  stage: number;       // Column index (0, 1, 2, …)
  dropoff?: boolean;   // Render as hollow circle with gravity-curve
}
```

### `FlowLink`

```typescript
interface FlowLink {
  source: string;      // Source node id
  target: string;      // Target node id
  value: number;       // Flow volume (normalized internally)
  speed?: number;      // Animation speed (default: 1, 0 = static)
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

## Controller — `FlowController`

```typescript
interface FlowController {
  setData(data: FlowData): void;   // Replace flow data and re-layout
  resize(width: number, height: number): void;
  destroy(): void;
  getCanvas(): HTMLCanvasElement;
}
```

---

## Layout Algorithm

1. Nodes grouped by `stage` → positioned in columns
2. Node radius proportional to `sqrt(volume)` for area-correct perception
3. Links anchored tangentially on node circle edges
4. S-curves via cubic Bezier: horizontal from source → horizontal into destination
5. Drop-off paths use "gravity curves": horizontal shelf then sharp vertical drop
6. Path width tapers proportionally from source to destination

---

## Tooltip

Hover over nodes to see volume and label. The tooltip follows the mouse and shows:
```
Node Label — 1,234
Node Label (drop-off) — 567
```
