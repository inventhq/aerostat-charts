# Getting Started

## Installation

```bash
npm install aerostat-charts
```

Or with yarn/pnpm:

```bash
yarn add aerostat-charts
pnpm add aerostat-charts
```

## Your First Chart

Every chart factory follows the same pattern: pass a container element (or CSS selector) and options, get back a controller with `setData()`, `destroy()`, etc.

### Step 1: Add a Container

```html
<div id="chart" style="width: 800px; height: 400px;"></div>
```

The chart will fill the container's dimensions. You can also pass explicit `width` and `height` in options.

### Step 2: Create the Chart

```typescript
import { createStepChart } from 'aerostat-charts';
import type { ChartOptions, SeriesData } from 'aerostat-charts';

const data: SeriesData = {
  x: new Float64Array([1, 2, 3, 4, 5]),
  y: new Float64Array([10, 40, 30, 80, 50]),
};

const chart = createStepChart({
  container: '#chart',        // CSS selector or HTMLElement
  data: [data],               // Array of series
  theme: 'dark',              // 'dark' | 'light' | 'spatial'
  step: {
    lineWidth: 2.5,
    ghostFill: true,          // Hatch fill under the line
  },
});
```

### Step 3: Update Data

All XY-based charts (step, bar, lollipop, area, scatter) support spring-animated transitions:

```typescript
// Replace all data — animates smoothly
chart.setData([{
  x: new Float64Array([1, 2, 3, 4, 5]),
  y: new Float64Array([20, 60, 40, 90, 30]),
}]);
```

### Step 4: Stream Data

For real-time dashboards, append data at up to 100K points/sec:

```typescript
setInterval(() => {
  const x = new Float64Array([Date.now()]);
  const y = new Float64Array([Math.random() * 100]);
  chart.appendData(x, y);
}, 10);
```

### Step 5: Clean Up

```typescript
chart.destroy(); // Frees WebGL resources, removes DOM elements
```

---

## Chart Type Overview

Aerostat Charts has two categories of charts:

### XY Charts (use `createXYChart` base internally)

These share common infrastructure: axes, tooltip, pan/zoom, spring animations, LTTB downsampling.

| Factory | Best For | Controller |
|---------|----------|------------|
| `createStepChart()` | Time-series, finance | `ChartController` |
| `createBarChart()` | Categorical comparison | `ChartController` |
| `createLollipopChart()` | Categorical with magnitude | `ChartController` |
| `createAreaChart()` | Multi-series trends | `ChartController` |
| `createScatterChart()` | Correlation, point clouds | `ChartController` |

All return a `ChartController` with: `setData()`, `appendData()`, `setViewport()`, `fitData()`, `resize()`, `destroy()`, `getViewport()`, `getCanvas()`.

### Standalone Charts (use `initChart` helper)

These have specialized data models and their own controllers.

| Factory | Best For | Controller |
|---------|----------|------------|
| `createSparkline()` | Inline micro-charts | `SparklineController` |
| `createHeatmapChart()` | 2D density grids | `HeatmapController` |
| `createRayChart()` | Radar / spider diagrams | `RayController` |
| `createFiberChart()` | Sankey / flow diagrams | `FiberController` |
| `createBulletChart()` | KPI gauges | `BulletController` |
| `createBoxPlotChart()` | Statistical distributions | `BoxPlotController` |

---

## Minimal Examples

### Bar Chart

```typescript
import { createBarChart } from 'aerostat-charts';

const chart = createBarChart({
  container: '#chart',
  data: [{
    x: new Float64Array([1, 2, 3, 4, 5]),
    y: new Float64Array([120, 340, 210, 450, 280]),
  }],
  bar: { widthRatio: 0.7, topAlpha: 0.85 },
});
```

### Sparkline

```typescript
import { createSparkline } from 'aerostat-charts';

const spark = createSparkline({
  container: '#spark',       // A small div, e.g. 120×30px
  sparkline: { lineWidth: 1, fillOpacity: 0.15 },
}, {
  x: new Float64Array(Array.from({ length: 60 }, (_, i) => i)),
  y: new Float64Array(Array.from({ length: 60 }, () => Math.random() * 100)),
});
```

### Heatmap

```typescript
import { createHeatmapChart } from 'aerostat-charts';

const heatmap = createHeatmapChart({
  container: '#chart',
  heatmap: { edgeSoftness: 0.06 },
}, {
  cols: 50,
  rows: 30,
  values: new Float32Array(1500).map(() => Math.random()),
});
```

### Photonic Fiber (Sankey)

```typescript
import { createFiberChart } from 'aerostat-charts';

const fiber = createFiberChart({
  container: '#chart',
  fiber: { speed: 1, pulseCount: 6, glowFalloff: 12 },
}, {
  nodes: [
    { id: 'a', label: 'Source', stage: 0 },
    { id: 'b', label: 'Process', stage: 1 },
    { id: 'c', label: 'Output', stage: 2 },
  ],
  links: [
    { source: 'a', target: 'b', value: 100 },
    { source: 'b', target: 'c', value: 80 },
  ],
});
```

### Bullet Graph

```typescript
import { createBulletChart } from 'aerostat-charts';

const bullet = createBulletChart({
  container: '#chart',
  bullet: { labelWidth: 90 },
}, [
  { label: 'Revenue', actual: 0.75, target: 0.85, ranges: [0.4, 0.7, 1.0] },
  { label: 'Profit',  actual: 0.55, target: 0.90, ranges: [0.3, 0.6, 1.0] },
]);
```

---

## TypeScript

All types are exported from the main package:

```typescript
import type {
  ChartOptions,
  ChartController,
  SeriesData,
  Viewport,
  BarOptions,
  StepOptions,
  // ... all option/data/controller types
} from 'aerostat-charts';
```

Every option interface is fully documented with JSDoc comments. Your IDE will show inline descriptions for every property.
