# Shared Options Reference

All chart factories accept a `ChartOptions` object. This page documents every shared option that applies across chart types.

---

## `container`

**Type:** `HTMLElement | string` · **Required**

The DOM element (or CSS selector) to mount the chart into. The chart creates its own internal wrapper and canvas inside this container.

```typescript
// CSS selector
{ container: '#chart' }

// Direct element reference
{ container: document.getElementById('chart')! }
```

---

## `data`

**Type:** `SeriesData[]` · **Optional**

Initial data series. Only used by XY-based charts (step, bar, lollipop, area, scatter). Standalone charts pass data as a second argument to the factory.

```typescript
interface SeriesData {
  x: Float64Array | number[];  // X values
  y: Float64Array | number[];  // Y values
  color?: string;               // Line/fill color override (hex or rgba)
  width?: number;               // Line width override
  dash?: 'solid' | 'dash' | 'dot' | 'dash-dot';  // Dash pattern
}
```

**Performance tip:** Use `Float64Array` for large datasets (>10K points). The chart uses these directly without copying.

```typescript
{
  data: [
    { x: new Float64Array([1, 2, 3]), y: new Float64Array([10, 20, 30]) },
    { x: new Float64Array([1, 2, 3]), y: new Float64Array([5, 15, 25]), color: '#f97316' },
  ]
}
```

---

## `width` / `height`

**Type:** `number` · **Default:** container's `clientWidth` / `clientHeight`

Override the chart dimensions. If omitted, the chart fills its container.

```typescript
{ width: 800, height: 400 }
```

---

## `theme`

**Type:** `'dark' | 'light' | 'spatial'` · **Default:** `'dark'`

Built-in theme preset. Controls foreground, background, grid, and label colors.

| Theme | Background | Foreground | Best For |
|-------|-----------|------------|----------|
| `'dark'` | `#0f0f14` | White | Dark UIs, dashboards |
| `'light'` | `#ffffff` | Black | Light UIs, reports |
| `'spatial'` | Transparent | White | AR/VR, glass overlays |

See [Theming](./theming.md) for full color details.

---

## `backgroundColor`

**Type:** `string` · **Default:** theme-derived

Override the canvas background color. Useful for custom themes or transparent overlays.

```typescript
{ backgroundColor: 'rgba(0, 0, 0, 0)' }  // Transparent
{ backgroundColor: '#1a1a2e' }             // Custom dark
```

---

## `padding`

**Type:** `Padding` · **Default:** `{ top: 20, right: 20, bottom: 40, left: 60 }`

Inner padding between the chart edges and the plot area (in CSS pixels).

```typescript
interface Padding {
  top?: number;
  right?: number;
  bottom?: number;
  left?: number;
}
```

---

## `pixelRatio`

**Type:** `number` · **Default:** `window.devicePixelRatio`

Device pixel ratio for HiDPI rendering. Set to `1` for lower-resolution but faster rendering.

---

## `interactive`

**Type:** `boolean` · **Default:** `false`

Enable mouse/touch pan and zoom on XY charts. When enabled:
- **Scroll wheel** zooms in/out
- **Click + drag** pans the viewport
- **Double-click** resets to fit all data

---

## `axes`

**Type:** `AxesOptions` · **Default:** enabled with auto-formatting

Configure the X and Y axes overlays rendered as HTML (not WebGL).

```typescript
interface AxesOptions {
  x?: AxisConfig;
  y?: AxisConfig;
  gridColor?: string;    // Grid line color (default: theme-derived)
  labelColor?: string;   // Label text color (default: theme-derived)
}

interface AxisConfig {
  show?: boolean;                       // Show this axis (default: true)
  format?: (value: number) => string;   // Label formatter
  ticks?: number;                       // Approximate tick count (default: ~6)
}
```

**Custom formatter example:**

```typescript
{
  axes: {
    x: {
      format: (ms) => new Date(ms).toLocaleDateString(),
      ticks: 8,
    },
    y: {
      format: (v) => `$${(v / 1000).toFixed(0)}K`,
      ticks: 5,
    },
  },
}
```

---

## `tooltip`

**Type:** `TooltipOptions` · **Default:** enabled

```typescript
interface TooltipOptions {
  enabled?: boolean;           // Enable tooltip (default: true)
  stiffness?: number;          // Spring stiffness for follow lag (default: 300)
  damping?: number;            // Spring damping (default: 24)
  render?: (point: DataPoint, x: number, y: number) => string;  // Custom HTML
}
```

**Custom tooltip example:**

```typescript
{
  tooltip: {
    render: (pt, x, y) => `
      <strong>${new Date(pt.x).toLocaleTimeString()}</strong><br/>
      Value: ${pt.y.toFixed(2)}
    `,
  },
}
```

---

## Spring Animations

All XY charts use spring physics for smooth transitions. Two independent springs control data transitions and viewport changes.

### `transitionPreset` / `viewportPreset`

**Type:** `'snappy' | 'bouncy' | 'smooth' | 'heavy'` · **Default:** `'snappy'`

| Preset | Stiffness | Damping | Mass | Feel |
|--------|-----------|---------|------|------|
| `'snappy'` | 300 | 20 | 1 | Quick, no overshoot |
| `'bouncy'` | 200 | 10 | 1 | Playful overshoot |
| `'smooth'` | 120 | 16 | 1 | Gentle ease |
| `'heavy'` | 100 | 20 | 2 | Slow, weighty |

### `transitionSpring` / `viewportSpring`

**Type:** `SpringOpts` — Override individual spring parameters.

```typescript
interface SpringOpts {
  stiffness?: number;  // Spring constant (higher = snappier)
  damping?: number;    // Friction (higher = less oscillation)
  mass?: number;       // Inertia (higher = slower response)
}
```

```typescript
{
  transitionPreset: 'smooth',
  viewportSpring: { stiffness: 200, damping: 18, mass: 1.5 },
}
```

---

## ChartController (XY Charts)

All XY charts return a `ChartController`:

```typescript
interface ChartController {
  setData(data: SeriesData[]): void;          // Replace data (animated)
  appendData(x: Float64Array, y: Float64Array): void;  // Stream to series 0
  setViewport(viewport: Partial<Viewport>): void;       // Animate viewport
  fitData(): void;                             // Reset zoom to fit all data
  resize(width: number, height: number): void; // Resize chart
  destroy(): void;                             // Free all resources
  getViewport(): Viewport;                     // Current viewport bounds
  getCanvas(): HTMLCanvasElement;               // Underlying canvas
}

interface Viewport {
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
}
```
