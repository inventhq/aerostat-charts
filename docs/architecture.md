# Architecture & Design

Aerostat Charts is built on three layers: a **WebGL rendering core**, a **shared XY chart base**, and **chart-specific implementations** that plug into either layer.

---

## Project Structure

```
src/
├── core/
│   ├── renderer.ts      # WebGL helpers: createProgram, createBuffer, drawBuf, drawMulti, initChart
│   ├── shaders.ts        # All GLSL shaders (vertex + fragment) as template literals
│   ├── buffers.ts        # CPU-side buffer builders: interleave, fill, bar, step, thick-line, lollipop
│   ├── theme.ts          # resolveTheme() — dark/light/spatial color presets
│   └── downsample.ts     # LTTB (Largest Triangle Three Buckets) downsampling
├── charts/
│   ├── xybase.ts         # Shared XY chart factory: DOM, springs, viewport, axes, tooltip, interaction
│   ├── step.ts           # Step-line chart (hooks into xybase)
│   ├── bar.ts            # Bar chart (hooks into xybase)
│   ├── lollipop.ts       # Lollipop chart (hooks into xybase)
│   ├── area.ts           # Area chart (hooks into xybase)
│   ├── scatter.ts        # Scatter plot (hooks into xybase)
│   ├── heatmap.ts        # Halftone heatmap (standalone, uses initChart)
│   ├── ray.ts            # Ray/radar chart (standalone, uses initChart)
│   ├── fiber.ts          # Photonic Fiber / Sankey (standalone, uses initChart)
│   ├── bullet.ts         # Bullet graph (standalone, uses initChart)
│   ├── boxplot.ts        # Box plot (standalone, uses initChart)
│   └── sparkline.ts      # Sparkline (standalone, uses initChart)
├── overlay/
│   └── axes.ts           # HTML-based axis labels and grid
├── interaction/
│   └── tooltip.ts        # HTML tooltip with spring-lagged follow
├── types.ts              # All TypeScript interfaces
└── index.ts              # Barrel exports (tree-shakeable)
```

---

## Design Principles

### 1. Tree-Shakeable Exports

Each chart factory is an independent export. If you only use `createStepChart`, bundlers only include the step chart code, its shaders, and the shared core. Unused chart types are eliminated.

### 2. Shader Reuse

Shaders are shared aggressively across chart types:

| Shader | Used By |
|--------|---------|
| `LINE_VERT` / `LINE_FRAG` | Step (stems), Lollipop (stems), Area (line), Sparkline (line) |
| `DOT_VERT` / `DOT_FRAG` | Lollipop (heads), Scatter (dots) |
| `FILL_VERT` / `FILL_FRAG` | Bar (gradient), Area (fill), Sparkline (fill) |
| `FILL_VERT` / `HATCH_FRAG` | Step (ghost fill) |
| `OUTLINE_THICK_VERT` / `OUTLINE_THICK_FRAG` | Step (double-stroke line) |
| `BULLET_VERT` | Bullet (quads), Box Plot (quads) |
| `FLOW_VERT` / `FIBER_FRAG` | Fiber (photon pulse paths) |
| `FLOW_NODE_VERT` / `FIBER_NODE_FRAG` | Fiber (glow junction nodes) |
| `BAR_VERT` / `BAR_FRAG` | Bar (SDF rounded rectangles) |

### 3. XY Base Pattern

XY charts (step, bar, lollipop, area, scatter) share ~500 lines of common infrastructure via `createXYChart()`. Each chart type provides a `XYHooks` object with:

```typescript
interface XYHooks {
  defaultColor: string;
  defaultWidth: number;
  initPrograms(gl): any;                    // Create shader programs
  createSeriesBuffers(gl, series, ctx): any; // Build GPU buffers
  updateSeriesBuffers(gl, series, bufs, ctx): void; // Update GPU buffers
  drawData(gl, w, h, vp, pad, series, progs, bufs, dpr): void; // Draw call
  cleanup(gl, progs, bufs): void;           // Free resources
}
```

The base handles: DOM setup, WebGL context, spring physics, viewport management, LTTB downsampling, axes overlay, tooltip, pan/zoom interaction, resize, and destroy.

### 4. Standalone Chart Pattern

Standalone charts (heatmap, ray, fiber, bullet, boxplot, sparkline) use `initChart()` directly for DOM/canvas setup, then manage their own rendering loops. They share:

- `initChart()` — container, wrapper, canvas, GL context
- `createProgram()` — shader compilation
- `createBuffer()` / `updateBuffer()` — GPU buffer management
- `drawBuf()` / `drawMulti()` — attribute binding + draw calls
- `parseColor()` — CSS color → RGBA
- `resolveTheme()` — theme colors

### 5. No Dependencies

The entire library is self-contained. No React, no D3, no lodash. Just raw WebGL and DOM APIs.

---

## Rendering Pipeline

### XY Charts

```
Raw data (Float64Array)
  │
  ├─ Ring buffer (for streaming, 5M capacity)
  │
  ├─ LTTB downsample → ≤4K visible points
  │
  ├─ Chart-specific buffer builder → Float32Array
  │     (interleave, step vertices, thick-line expansion, etc.)
  │
  ├─ Upload to GPU (gl.bufferData)
  │
  ├─ Vertex shader: data-space → clip-space via viewport uniforms
  │
  └─ Fragment shader: SDF AA, dash patterns, gradients, outlines
```

### Standalone Charts

```
Structured data (arrays of objects)
  │
  ├─ Layout computation (pixel positions, proportional sizes)
  │
  ├─ Buffer builder → Float32Array (quads, curves, points)
  │
  ├─ Upload to GPU
  │
  ├─ Vertex shader: pixel-space → clip-space
  │
  └─ Fragment shader: SDF shapes, luminance layering
```

---

## Bundle Size Strategy

Current: **~60KB uncompressed, ~18KB gzip** for 12 chart types.

Techniques used:
- **Terser** minification with `toplevel` and `passes: 2`
- **Single-line CSS** strings (no template literal whitespace)
- **Shared helpers** (`initChart`, `drawBuf`, `drawMulti`, `setVPR`) eliminate per-chart boilerplate
- **Shader reuse** — 7 vertex + 9 fragment shaders serve 12 chart types
- **Tree-shaking** — unused chart types are eliminated by bundlers
