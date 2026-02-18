# Aerostat Charts — Documentation

**WebGL-powered, monochromatic, spatial-ready charting library.**

11 chart types · ~22KB gzip · 1M+ points @ 60fps · Zero dependencies · Tree-shakeable

---

## Table of Contents

1. [Getting Started](./getting-started.md)
2. [Architecture & Design](./architecture.md)
3. **Chart Types**
   - [Step-Line Chart](./charts/step.md) — Time-series with ghost hatch fill
   - [Bar Chart](./charts/bar.md) — Rounded vertical bars with grow animation
   - [Lollipop Chart](./charts/lollipop.md) — Stems + SDF dot heads
   - [Area Chart](./charts/area.md) — Multi-series with gradient fill
   - [Scatter Plot](./charts/scatter.md) — Point cloud with luminance encoding
   - [Sparkline](./charts/sparkline.md) — Tiny inline chart, no axes
   - [Halftone Heatmap](./charts/heatmap.md) — Variable-radius SDF dot grid
   - [Ray Chart](./charts/ray.md) — Radial / spider / radar chart
   - [Photonic Fiber](./charts/fiber.md) — Animated Sankey with photon pulses
   - [Bullet Graph](./charts/bullet.md) — Linear gauge with luminance layering
   - [Box Plot](./charts/boxplot.md) — Whisker + IQR + median
4. [Data Integration](./data-integration.md) — Streaming, SSE, WebSocket, HTTP polling
5. [Custom Charts](./custom-charts.md) — Building new chart types with `aerostat-charts/core`
6. [Shared Options](./shared-options.md) — Theme, padding, axes, tooltip, springs
7. [Theming](./theming.md) — Dark, Light, Spatial (AR/VR)
8. [Performance](./performance.md) — LTTB downsampling, ring buffers, streaming
9. [Migration from uPlot](./migration-from-uplot.md)

---

## Quick Start

```bash
npm install aerostat-charts
```

```typescript
import { createStepChart } from 'aerostat-charts';

const chart = createStepChart({
  container: '#chart',
  data: [{
    x: new Float64Array([1, 2, 3, 4, 5]),
    y: new Float64Array([10, 40, 30, 80, 50]),
  }],
  theme: 'dark',
});

// Update data (spring-animated transition)
chart.setData([{ x: new Float64Array([1, 2, 3]), y: new Float64Array([20, 60, 40]) }]);

// Stream 100K points/sec
chart.appendData(new Float64Array([6]), new Float64Array([70]));

// Cleanup
chart.destroy();
```

## Tree-Shaking

Every chart is independently importable. Unused charts are excluded from the bundle:

```typescript
// Only pulls in Fiber + shared core (~15KB gzip)
import { createFiberChart } from 'aerostat-charts';
```

### Per-Chart Size (raw, tree-shaken contribution)

| Chart | Raw Size | Notes |
|-------|----------|-------|
| Shared core | ~38 KB | xybase, renderer, shaders, buffers, theme, springs |
| Step-Line | ~7.3 KB | Largest XY chart (ghost hatch fill) |
| Photonic Fiber | ~11.2 KB | Sankey layout + fiber/sankey dual-mode shaders |
| Heatmap | ~5.6 KB | SDF dot grid, custom layout |
| Bar | ~4.9 KB | SDF rounded bars + grow animation |
| Ray | ~4.7 KB | Radial layout, ghost rings |
| Bullet | ~4.7 KB | Single-quad SDF gauge |
| Box Plot | ~4.0 KB | Whisker SDF rendering |
| Lollipop | ~2.9 KB | Reuses line + dot shaders |
| Sparkline | ~2.8 KB | Minimal — no axes overlay |
| Area | ~2.2 KB | Reuses fill shaders |
| Scatter | ~2.0 KB | Reuses dot shaders |
| **Full bundle** | **85.0 KB** | **~22.2 KB gzip** |

## Why Aerostat Charts?

| Feature | Aerostat | uPlot | ECharts | Chart.js |
|---------|----------|-------|---------|----------|
| Bundle size (gzip) | **~22KB** | ~14KB | ~300KB | ~60KB |
| Rendering | WebGL | Canvas 2D | Canvas/SVG | Canvas 2D |
| 1M points | ✅ 60fps | ✅ | ❌ | ❌ |
| Spatial/VR ready | ✅ | ❌ | ❌ | ❌ |
| Spring animations | ✅ | ❌ | ✅ | ✅ |
| Monochromatic mode | ✅ | ❌ | ❌ | ❌ |
| Tree-shakeable | ✅ | ❌ | ❌ | ✅ |
| Zero dependencies | ✅ | ✅ | ❌ | ❌ |
| TypeScript | ✅ Full | ✅ Types | ✅ Types | ✅ Types |
