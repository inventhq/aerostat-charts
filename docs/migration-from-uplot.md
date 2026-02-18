# Migration from uPlot

If you're coming from uPlot, this guide maps common patterns to Aerostat Charts equivalents.

---

## Key Differences

| Aspect | uPlot | Aerostat Charts |
|--------|-------|-----------------|
| Rendering | Canvas 2D | WebGL |
| Data format | Column-oriented arrays | Row-oriented `SeriesData` objects |
| Configuration | Single `opts` object | `ChartOptions` + chart-specific options |
| Plugins | Plugin system | Hooks via `XYHooks` interface |
| Axes | Built-in Canvas | HTML overlay (CSS-styled) |
| Animations | None | Spring physics |
| Themes | Manual CSS | Built-in `'dark'` / `'light'` / `'spatial'` |
| Docs | Minimal | Comprehensive (you're reading them) |

---

## Data Format

### uPlot

```javascript
// Column-oriented: [xValues, ySeriesA, ySeriesB]
const data = [
  [1, 2, 3, 4, 5],           // x
  [10, 40, 30, 80, 50],      // series 1
  [5, 20, 15, 40, 25],       // series 2
];
```

### Aerostat Charts

```typescript
// Row-oriented: array of SeriesData objects
const data = [
  {
    x: new Float64Array([1, 2, 3, 4, 5]),
    y: new Float64Array([10, 40, 30, 80, 50]),
    color: '#ffffff',
  },
  {
    x: new Float64Array([1, 2, 3, 4, 5]),
    y: new Float64Array([5, 20, 15, 40, 25]),
    color: '#888888',
  },
];
```

**Why?** Each series carries its own x-values, allowing non-aligned series. `Float64Array` enables zero-copy GPU upload.

---

## Creating a Chart

### uPlot

```javascript
const opts = {
  width: 800,
  height: 400,
  series: [
    {},
    { stroke: '#f00', width: 2 },
  ],
  axes: [
    { values: (u, vals) => vals.map(v => new Date(v * 1000).toLocaleTimeString()) },
    {},
  ],
};
const chart = new uPlot(opts, data, document.getElementById('chart'));
```

### Aerostat Charts

```typescript
import { createStepChart } from 'aerostat-charts';

const chart = createStepChart({
  container: '#chart',
  width: 800,
  height: 400,
  data: [
    { x, y, color: '#ffffff' },
  ],
  step: { lineWidth: 2 },
  axes: {
    x: { format: (ms) => new Date(ms).toLocaleTimeString() },
  },
});
```

---

## Updating Data

### uPlot

```javascript
chart.setData(newData);
```

### Aerostat Charts

```typescript
// Animated transition
chart.setData([{ x: newX, y: newY }]);

// Streaming (append)
chart.appendData(new Float64Array([newX]), new Float64Array([newY]));
```

---

## Axis Formatting

### uPlot

```javascript
axes: [{
  values: (u, vals, space) => vals.map(v => '$' + v.toFixed(0)),
}]
```

### Aerostat Charts

```typescript
axes: {
  y: { format: (v) => `$${v.toFixed(0)}` },
}
```

---

## Resizing

### uPlot

```javascript
chart.setSize({ width: 1000, height: 500 });
```

### Aerostat Charts

```typescript
chart.resize(1000, 500);
```

---

## Destroying

### uPlot

```javascript
chart.destroy();
```

### Aerostat Charts

```typescript
chart.destroy(); // Same API
```

---

## Feature Mapping

| uPlot Feature | Aerostat Equivalent |
|---------------|-------------------|
| `series[].stroke` | `SeriesData.color` |
| `series[].width` | `SeriesData.width` |
| `series[].dash` | `SeriesData.dash` (`'solid'`, `'dash'`, `'dot'`, `'dash-dot'`) |
| `series[].fill` | Use `createAreaChart` with `fillOpacity` |
| `series[].points` | Use `createScatterChart` or `createLollipopChart` |
| `scales` | `setViewport()` / `fitData()` |
| `cursor` | Built-in tooltip (enable via `tooltip: { enabled: true }`) |
| `plugins` | Not yet supported — use `XYHooks` for custom rendering |
| `bands` | Use multi-series `createAreaChart` |

---

## What Aerostat Charts Adds

- **Spring-animated transitions** between data sets
- **Spatial/VR theme** with transparent background
- **Monochromatic design** — luminance-based encoding
- **11 chart types** including photonic fiber Sankey, bullet graphs, box plots, heatmaps
- **100K pts/sec streaming** with ring buffer
- **SDF-rendered shapes** — resolution-independent dots and lines
- **Comprehensive documentation** with examples for every option
