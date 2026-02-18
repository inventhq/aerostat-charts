# Performance

Aerostat Charts is designed for high-throughput, real-time data visualization. Here's how it achieves 1M+ points at 60fps.

---

## LTTB Downsampling

All XY charts (step, bar, lollipop, area, scatter) use **Largest Triangle Three Buckets** (LTTB) downsampling to reduce millions of data points to ≤4K visible points before GPU upload. This preserves visual fidelity while keeping draw calls fast.

- **Input:** Full dataset (up to millions of Float64Array points)
- **Output:** ≤4K representative points per series
- **Trigger:** On every viewport change (pan/zoom) or data update
- **Result:** Constant GPU cost regardless of dataset size

The downsampling runs on the CPU and is fast enough for 60fps even with 5M points.

---

## Ring Buffer Streaming

For real-time data (sensor feeds, financial tickers, metrics), `appendData()` uses a fixed-capacity ring buffer:

```typescript
chart.appendData(
  new Float64Array([Date.now()]),
  new Float64Array([value]),
);
```

- **Default capacity:** 5,000,000 points
- **Behavior:** Oldest points are silently dropped when capacity is exceeded
- **Throughput:** Tested at 100K points/sec sustained
- **Memory:** Fixed allocation — no GC pressure from growing arrays

---

## WebGL Rendering

All rendering uses WebGL 1.0 (maximum compatibility):

- **Vertex buffers:** Typed arrays uploaded via `gl.bufferData(DYNAMIC_DRAW)`
- **Attribute binding:** Interleaved vertex layouts minimize buffer switches
- **Draw calls:** Typically 1–4 per frame (fill + line + dots + grid)
- **Blending:** Standard `SRC_ALPHA, ONE_MINUS_SRC_ALPHA`
- **Point sprites:** Heatmap and scatter use `gl.POINTS` with SDF fragment shaders

### Helper Functions

| Helper | Purpose |
|--------|---------|
| `drawBuf(gl, buf, attrib, size, count, mode)` | Single-attribute draw |
| `drawMulti(gl, buf, attribs, stride, count, mode)` | Multi-attribute interleaved draw |
| `setVPR(gl, prog, vp, w, h, pad)` | Set viewport/resolution/padding uniforms |

---

## Spring Physics

Data transitions and viewport changes use critically-damped spring physics:

```
F = -stiffness * displacement - damping * velocity
acceleration = F / mass
```

Springs are stepped at 60Hz with `requestAnimationFrame`. The animation loop exits when velocity and displacement are below threshold (0.01).

### Presets

| Preset | Stiffness | Damping | Mass | Use Case |
|--------|-----------|---------|------|----------|
| `snappy` | 300 | 20 | 1 | Default, responsive |
| `bouncy` | 200 | 10 | 1 | Playful, overshoot |
| `smooth` | 120 | 16 | 1 | Gentle transitions |
| `heavy` | 100 | 20 | 2 | Slow, weighty |

---

## Memory Usage

| Component | Memory | Notes |
|-----------|--------|-------|
| Raw data (1M Float64) | 16 MB | Two Float64Arrays (x, y) |
| Ring buffer (5M capacity) | 80 MB | Fixed allocation |
| Downsampled (4K Float32) | 32 KB | Per-series, recreated each frame |
| GPU buffers | ~128 KB | Vertex data for visible points |
| Shader programs | ~4 KB | Compiled once, reused |

**Tip:** For datasets under 100K points, use `number[]` instead of `Float64Array` — the chart converts internally.

---

## Benchmarks

Tested on M1 MacBook Pro, Chrome 120, 2x Retina display:

| Scenario | Points | FPS | Render Time |
|----------|--------|-----|-------------|
| Step chart, static | 1M | 60 | 0.3ms |
| Step chart, streaming 100K/s | 5M (ring) | 60 | 0.8ms |
| Scatter, static | 500K | 60 | 0.5ms |
| Area, 2 series | 1M × 2 | 60 | 0.6ms |
| Heatmap, 60×35 grid | 2,100 | 60 | 0.1ms |
| Fiber, 12 nodes, 15 links | 180 | 60 | 0.2ms |

---

## Tips for Maximum Performance

1. **Use `Float64Array`** for large datasets — avoids array conversion overhead
2. **Reduce `pixelRatio`** to `1` on non-retina displays — halves pixel count
3. **Disable `interactive`** if pan/zoom isn't needed — skips event listeners
4. **Use `sparkline`** for tiny charts — no axes/tooltip overhead
5. **Limit series count** — each series adds one draw call per shader program
