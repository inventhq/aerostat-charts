# Building Custom Chart Types

Aerostat Charts exposes its core primitives via `aerostat-charts/core`, enabling AI agents and developers to build new chart types on the same WebGL pipeline.

---

## Architecture

Every XY chart in the library is built on a shared base (`createXYChart`) that handles:

- **DOM setup** — container resolution, canvas creation, DPR scaling
- **WebGL context** — initialization, blend modes, viewport
- **Spring-physics viewport** — animated zoom/pan with configurable springs
- **Interaction** — wheel zoom, drag pan, touch pinch, hover detection
- **Axes overlay** — HTML-based tick labels and grid lines
- **Tooltip** — spring-lagged hover tooltip with custom render
- **Streaming** — `appendData()` with auto-scrolling viewport
- **Lifecycle** — `resize()`, `destroy()`, memory cleanup

Your custom chart only implements **5 hooks** via the `XYHooks` interface. The base handles everything else.

---

## The `XYHooks` Interface

```typescript
import type { XYHooks, XYBufCtx } from 'aerostat-charts/core';

interface XYHooks {
  /** Default series color as CSS string (e.g. '#ffffff') */
  defaultColor: string;

  /** Default line/element width in pixels */
  defaultWidth: number;

  /** Create WebGL programs (shaders). Called once at chart init. */
  initPrograms(gl: WebGLRenderingContext): any;

  /** Create GPU buffers for one data series. Called per-series on setData(). */
  createSeriesBuffers(
    gl: WebGLRenderingContext,
    series: ResolvedSeries,
    ctx: XYBufCtx,
    opts: ChartOptions,
  ): any;

  /** Update GPU buffers when viewport changes (redownsample). */
  updateSeriesBuffers(
    gl: WebGLRenderingContext,
    series: ResolvedSeries,
    bufs: any,
    ctx: XYBufCtx,
    opts: ChartOptions,
  ): void;

  /** Draw all series. Called every frame. Return true to request another frame. */
  drawData(
    gl: WebGLRenderingContext,
    w: number, h: number,                          // canvas size in device pixels
    vp: [number, number, number, number],           // [xMin, xMax, yMin, yMax] viewport
    pad: [number, number, number, number],          // [top, right, bottom, left] padding in px
    series: ResolvedSeries[],
    programs: any,
    buffers: any[],
    dpr: number,
  ): void | boolean;

  /** Clean up GPU resources. Called on destroy() and data replacement. */
  cleanup(gl: WebGLRenderingContext, programs: any, buffers: any[]): void;
}
```

### `XYBufCtx` — Buffer Build Context

Passed to `createSeriesBuffers` and `updateSeriesBuffers`:

```typescript
interface XYBufCtx {
  dpr: number;             // device pixel ratio
  canvasW: number;         // canvas width in device pixels
  canvasH: number;         // canvas height in device pixels
  padding: ResolvedPadding; // { top, right, bottom, left } in CSS px
  viewport: Viewport;       // current { xMin, xMax, yMin, yMax }
  xOffset: number;          // x-axis origin offset for float precision
}
```

---

## Minimal Example — Custom Dot Chart

A complete custom chart in ~50 lines:

```typescript
import {
  createXYChart,
  createProgram,
  createBuffer,
  updateBuffer,
  setVPR,
  drawBuf,
  resolveTheme,
  DOT_VERT,
  DOT_FRAG,
} from 'aerostat-charts/core';
import type { ChartOptions, ChartController, XYHooks } from 'aerostat-charts/core';

export function createMyDotChart(options: ChartOptions): ChartController {
  const theme = resolveTheme(options.theme);
  const dpr = options.pixelRatio ?? window.devicePixelRatio ?? 1;

  const hooks: XYHooks = {
    defaultColor: '#ffffff',
    defaultWidth: 1,

    // 1. Compile shaders once
    initPrograms(gl) {
      return {
        dot: createProgram(gl, DOT_VERT, DOT_FRAG, ['a_posLum'],
          ['u_viewport', 'u_resolution', 'u_padding',
           'u_dotSize', 'u_color', 'u_outlineColor',
           'u_outlineWidth', 'u_shape']),
      };
    },

    // 2. Build GPU buffers per series
    createSeriesBuffers(gl, s) {
      const data = new Float32Array(s.dsCount * 3);
      for (let i = 0; i < s.dsCount; i++) {
        data[i * 3] = s.dsX[i];
        data[i * 3 + 1] = s.dsY[i];
        data[i * 3 + 2] = 1.0; // luminance
      }
      return { dot: createBuffer(gl, data) };
    },

    // 3. Rebuild buffers on viewport change
    updateSeriesBuffers(gl, s, bufs) {
      const data = new Float32Array(s.dsCount * 3);
      for (let i = 0; i < s.dsCount; i++) {
        data[i * 3] = s.dsX[i];
        data[i * 3 + 1] = s.dsY[i];
        data[i * 3 + 2] = 1.0;
      }
      updateBuffer(gl, bufs.dot, data);
    },

    // 4. Draw every frame
    drawData(gl, w, h, vp, pad, series, progs, bufs, dpr) {
      gl.useProgram(progs.dot.program);
      setVPR(gl, progs.dot, vp, w, h, pad);
      gl.uniform1f(progs.dot.uniforms.u_dotSize, 8 * dpr);
      gl.uniform1i(progs.dot.uniforms.u_shape, 0); // circle
      gl.uniform1f(progs.dot.uniforms.u_outlineWidth, 0.15);
      for (let i = 0; i < series.length; i++) {
        const c = series[i].color;
        gl.uniform4f(progs.dot.uniforms.u_color, c[0], c[1], c[2], c[3]);
        gl.uniform4f(progs.dot.uniforms.u_outlineColor, 0, 0, 0, 0.7);
        drawBuf(gl, bufs[i].dot, progs.dot.attribs.a_posLum, 3,
          series[i].dsCount, gl.POINTS);
      }
    },

    // 5. Cleanup
    cleanup(gl, progs, bufs) {
      for (const b of bufs) if (b) gl.deleteBuffer(b.dot);
      if (progs) gl.deleteProgram(progs.dot.program);
    },
  };

  return createXYChart(options, hooks);
}
```

Your custom chart automatically gets:
- `setData()` / `appendData()` for streaming
- `setViewport()` / `fitData()` with spring animation
- `resize()` / `destroy()` lifecycle
- Zoom/pan interaction (when `interactive: true`)
- Crosshair + tooltip
- Axes overlay with tick labels
- All 3 themes (dark / light / spatial)

---

## Standalone Charts (non-XY)

For charts that don't use XY axes (like Fiber, Heatmap, Bullet), use the lower-level primitives directly:

```typescript
import {
  initChart,
  createProgram,
  createBuffer,
  updateBuffer,
  drawMulti,
  parseColor,
  resolveTheme,
  FLOW_VERT,
} from 'aerostat-charts/core';

const { wrapper, dpr, cssW, cssH, glCanvas, gl } = initChart({
  container: '#chart',
  width: 600,
  height: 400,
});

const theme = resolveTheme('dark');
const program = createProgram(gl, MY_VERT, MY_FRAG, [...attribs], [...uniforms]);
// ... build buffers, draw, animate
```

`initChart()` handles container resolution, DPR-aware canvas sizing, and WebGL context creation.

---

## Available Shader Building Blocks

| Shader | Type | Description |
|--------|------|-------------|
| `GRID_VERT` / `GRID_FRAG` | Line | Grid lines and crosshair |
| `FILL_VERT` / `FILL_FRAG` | Quad | Solid color fill regions |
| `DOT_VERT` / `DOT_FRAG` | Point | SDF circle/square/diamond dots |
| `HATCH_FRAG` | Fill | Diagonal stripe pattern |
| `FLOW_VERT` | Quad | Pixel-space quad with UV + speed + alpha |
| `FLOW_FRAG` | Band | Star-trail animated flow paths |
| `FIBER_FRAG` | Band | Photon pulse traveling glow |
| `SANKEY_FRAG` | Band | Soft-edge filled Sankey bands |
| `BULLET_VERT` / `BULLET_FRAG` | Quad | Full-quad SDF bullet gauge |
| `BOXPLOT_FRAG` | Quad | Whisker/box/median SDF |
| `HALFTONE_VERT` / `HALFTONE_FRAG` | Point | Data-sized dot grid |

All shaders use `precision mediump float` and target WebGL 1.0 for maximum compatibility.

---

## Tips for AI Agents

1. **Start with `createXYChart`** for any data-vs-axes chart — it handles 80% of the work.
2. **Reuse existing shaders** — `DOT_VERT`/`DOT_FRAG` and `FILL_VERT`/`FILL_FRAG` cover most cases.
3. **Use `drawMulti()`** for interleaved vertex attributes (position + uv + alpha in one buffer).
4. **Return `true` from `drawData()`** if your chart needs continuous animation frames.
5. **Keep buffers as `Float32Array`** — GPU doesn't need `Float64Array` precision.
6. **Test at all three themes** — dark, light, spatial (transparent background).
