/**
 * Interleave x and y arrays into a single Float32Array [x0,y0,x1,y1,...].
 * This format is optimal for WebGL vertex attributes with stride=8.
 */
export function interleaveXY(
  x: Float64Array | Float32Array | number[],
  y: Float64Array | Float32Array | number[],
  count: number,
): Float32Array {
  const out = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    out[i * 2] = x[i];
    out[i * 2 + 1] = y[i];
  }
  return out;
}

/**
 * Build a triangle-strip buffer for the area fill gradient.
 * For each data point, emits 2 vertices: top (at data y, alpha=1) and bottom (at yMin, alpha=0).
 * Layout per vertex: [x, y, alpha] = 3 floats. Total: count * 2 * 3 floats.
 * The x/y values are in data-space (with xOffset already subtracted for x).
 */
export function buildFillBuffer(
  dsX: Float32Array,
  dsY: Float32Array,
  dsCount: number,
  yBottom: number,
): Float32Array {
  const out = new Float32Array(dsCount * 2 * 3);
  for (let i = 0; i < dsCount; i++) {
    const off = i * 6;
    // Top vertex (at the line)
    out[off] = dsX[i];
    out[off + 1] = dsY[i];
    out[off + 2] = 1.0; // alpha = 1 at line
    // Bottom vertex (at yBottom)
    out[off + 3] = dsX[i];
    out[off + 4] = yBottom;
    out[off + 5] = 0.0; // alpha = 0 at bottom
  }
  return out;
}

/**
 * Build a TRIANGLES buffer for bar chart rectangles.
 * Each bar is 2 triangles (6 vertices). Layout per vertex: [x, y, alpha] = 3 floats.
 * Top vertices get alpha=1, bottom vertices get alpha=0 (for gradient via FILL shader).
 * Total: count * 6 * 3 floats.
 */
export function buildBarBuffer(
  dsX: Float32Array,
  dsY: Float32Array,
  dsCount: number,
  yBottom: number,
  barHalfWidth: number,
): Float32Array {
  if (dsCount < 1) return new Float32Array(0);
  const out = new Float32Array(dsCount * 6 * 3);
  for (let i = 0; i < dsCount; i++) {
    const cx = dsX[i];
    const top = dsY[i];
    const bot = yBottom;
    const l = cx - barHalfWidth;
    const r = cx + barHalfWidth;
    const off = i * 18;
    // Triangle 1: TL, BL, TR
    out[off]     = l; out[off + 1]  = top; out[off + 2]  = 1.0;
    out[off + 3] = l; out[off + 4]  = bot; out[off + 5]  = 0.0;
    out[off + 6] = r; out[off + 7]  = top; out[off + 8]  = 1.0;
    // Triangle 2: TR, BL, BR
    out[off + 9]  = r; out[off + 10] = top; out[off + 11] = 1.0;
    out[off + 12] = l; out[off + 13] = bot; out[off + 14] = 0.0;
    out[off + 15] = r; out[off + 16] = bot; out[off + 17] = 0.0;
  }
  return out;
}

/**
 * Build a TRIANGLES buffer for rounded bar chart rectangles.
 * Each bar is 2 triangles (6 vertices). Layout per vertex: [x, y, u, v, barW, barH] = 6 floats.
 * UV coords (u=0..1 horizontal, v=0..1 vertical) enable SDF rounding in fragment shader.
 * barW/barH are data-space dimensions for pixel-size computation in vertex shader.
 * Total: count * 6 * 6 floats.
 */
export function buildRoundedBarBuffer(
  dsX: Float32Array,
  dsY: Float32Array,
  dsCount: number,
  yBottom: number,
  barHalfWidth: number,
): Float32Array {
  if (dsCount < 1) return new Float32Array(0);
  const out = new Float32Array(dsCount * 6 * 6);
  for (let i = 0; i < dsCount; i++) {
    const cx = dsX[i];
    const top = dsY[i];
    const bot = yBottom;
    const l = cx - barHalfWidth;
    const r = cx + barHalfWidth;
    const barW = barHalfWidth * 2;
    const barH = top - bot;
    const off = i * 36;
    // Triangle 1: TL, BL, TR
    out[off]     = l; out[off+1]  = top; out[off+2]  = 0; out[off+3]  = 1; out[off+4]  = barW; out[off+5]  = barH;
    out[off+6]  = l; out[off+7]  = bot; out[off+8]  = 0; out[off+9]  = 0; out[off+10] = barW; out[off+11] = barH;
    out[off+12] = r; out[off+13] = top; out[off+14] = 1; out[off+15] = 1; out[off+16] = barW; out[off+17] = barH;
    // Triangle 2: TR, BL, BR
    out[off+18] = r; out[off+19] = top; out[off+20] = 1; out[off+21] = 1; out[off+22] = barW; out[off+23] = barH;
    out[off+24] = l; out[off+25] = bot; out[off+26] = 0; out[off+27] = 0; out[off+28] = barW; out[off+29] = barH;
    out[off+30] = r; out[off+31] = bot; out[off+32] = 1; out[off+33] = 0; out[off+34] = barW; out[off+35] = barH;
  }
  return out;
}

/**
 * Expand N data points into step-line vertices (horizontal-then-vertical).
 * For N points, produces (2N-1) step vertices.
 * Between each pair (xi,yi) → (xi+1,yi+1), inserts a corner at (xi+1, yi).
 * Returns { stepX, stepY, stepCount }.
 */
export function buildStepVertices(
  dsX: Float32Array,
  dsY: Float32Array,
  dsCount: number,
): { stepX: Float32Array; stepY: Float32Array; stepCount: number } {
  if (dsCount < 2) return { stepX: dsX.slice(0, dsCount), stepY: dsY.slice(0, dsCount), stepCount: dsCount };
  const stepCount = dsCount * 2 - 1;
  const stepX = new Float32Array(stepCount);
  const stepY = new Float32Array(stepCount);
  for (let i = 0; i < dsCount; i++) {
    const si = i * 2;
    stepX[si] = dsX[i];
    stepY[si] = dsY[i];
    if (i < dsCount - 1) {
      // Corner: move horizontally to next x, keep current y
      stepX[si + 1] = dsX[i + 1];
      stepY[si + 1] = dsY[i];
    }
  }
  return { stepX, stepY, stepCount };
}

/**
 * Build a triangle-strip fill buffer for step-line area (ghost fill).
 * Uses step vertices (from buildStepVertices). Each vertex pair: top (at step y) + bottom (at yBottom).
 * Layout per vertex: [x, y, alpha] = 3 floats. Total: stepCount * 2 * 3.
 */
export function buildStepFillBuffer(
  stepX: Float32Array,
  stepY: Float32Array,
  stepCount: number,
  yBottom: number,
): Float32Array {
  if (stepCount < 2) return new Float32Array(0);
  const out = new Float32Array(stepCount * 2 * 3);
  for (let i = 0; i < stepCount; i++) {
    const off = i * 6;
    out[off]     = stepX[i];
    out[off + 1] = stepY[i];
    out[off + 2] = 1.0;
    out[off + 3] = stepX[i];
    out[off + 4] = yBottom;
    out[off + 5] = 0.0;
  }
  return out;
}

/**
 * Build outlined thick-line buffer with arc-length for dash patterns.
 * Each vertex stores: [prev.x, prev.y, curr.x, curr.y, next.x, next.y, side, arcLen] = 8 floats.
 * Total: count * 2 * 8 floats.
 */
export function buildOutlineThickBuffer(
  dsX: Float32Array,
  dsY: Float32Array,
  dsCount: number,
  plotW: number,
  plotH: number,
  vpXMin: number,
  vpXMax: number,
  vpYMin: number,
  vpYMax: number,
  padL: number,
  padB: number,
): Float32Array {
  if (dsCount < 2) return new Float32Array(0);
  const out = new Float32Array(dsCount * 2 * 8);

  // Compute cumulative arc lengths in pixel space for dash patterns
  let arcLen = 0;
  for (let i = 0; i < dsCount; i++) {
    if (i > 0) {
      const nx0 = (dsX[i - 1] - vpXMin) / (vpXMax - vpXMin);
      const ny0 = (dsY[i - 1] - vpYMin) / (vpYMax - vpYMin);
      const nx1 = (dsX[i] - vpXMin) / (vpXMax - vpXMin);
      const ny1 = (dsY[i] - vpYMin) / (vpYMax - vpYMin);
      const dx = (nx1 - nx0) * plotW;
      const dy = (ny1 - ny0) * plotH;
      arcLen += Math.sqrt(dx * dx + dy * dy);
    }

    const prevIdx = i > 0 ? i - 1 : 0;
    const nextIdx = i < dsCount - 1 ? i + 1 : dsCount - 1;
    const px = dsX[prevIdx], py = dsY[prevIdx];
    const cx = dsX[i], cy = dsY[i];
    const nxx = dsX[nextIdx], ny2 = dsY[nextIdx];

    const off = i * 16;
    // Side +1
    out[off]     = px; out[off + 1] = py;
    out[off + 2] = cx; out[off + 3] = cy;
    out[off + 4] = nxx; out[off + 5] = ny2;
    out[off + 6] = 1.0;
    out[off + 7] = arcLen;
    // Side -1
    out[off + 8]  = px; out[off + 9]  = py;
    out[off + 10] = cx; out[off + 11] = cy;
    out[off + 12] = nxx; out[off + 13] = ny2;
    out[off + 14] = -1.0;
    out[off + 15] = arcLen;
  }
  return out;
}

/**
 * Build lollipop stem buffer for gl.LINES.
 * Each stem: 2 vertices [x, yBottom, x, yTop] = 4 floats per stem.
 * Total: count * 4 floats.
 */
export function buildLollipopStemBuffer(
  dsX: Float32Array,
  dsY: Float32Array,
  dsCount: number,
  yBottom: number,
): Float32Array {
  if (dsCount < 1) return new Float32Array(0);
  const out = new Float32Array(dsCount * 4);
  for (let i = 0; i < dsCount; i++) {
    const off = i * 4;
    out[off]     = dsX[i];
    out[off + 1] = yBottom;
    out[off + 2] = dsX[i];
    out[off + 3] = dsY[i];
  }
  return out;
}

/**
 * Build lollipop dot buffer for gl.POINTS (SDF point sprites).
 * Each dot: [x, y, luminance] = 3 floats.
 * Luminance encodes magnitude: normalized y value mapped to [minLum, 1.0].
 */
export function buildLollipopDotBuffer(
  dsX: Float32Array,
  dsY: Float32Array,
  dsCount: number,
  yMin: number,
  yMax: number,
  useLuminance: boolean,
): Float32Array {
  if (dsCount < 1) return new Float32Array(0);
  const out = new Float32Array(dsCount * 3);
  const range = yMax - yMin;
  const minLum = 0.35; // minimum brightness so dots are always visible
  for (let i = 0; i < dsCount; i++) {
    const off = i * 3;
    out[off]     = dsX[i];
    out[off + 1] = dsY[i];
    if (useLuminance && range > 0) {
      out[off + 2] = minLum + ((dsY[i] - yMin) / range) * (1.0 - minLum);
    } else {
      out[off + 2] = 1.0;
    }
  }
  return out;
}

/**
 * Build a triangle-strip buffer for the thick anti-aliased line.
 * For each data point, emits 2 vertices (side +1 and -1).
 * Each vertex stores: [prev.x, prev.y, curr.x, curr.y, next.x, next.y, side] = 7 floats.
 * Total: count * 2 * 7 floats.
 * The x values are in data-space (with xOffset already subtracted).
 */
export function buildThickLineBuffer(
  dsX: Float32Array,
  dsY: Float32Array,
  dsCount: number,
): Float32Array {
  if (dsCount < 2) return new Float32Array(0);
  const out = new Float32Array(dsCount * 2 * 7);
  for (let i = 0; i < dsCount; i++) {
    const prevIdx = i > 0 ? i - 1 : 0;
    const nextIdx = i < dsCount - 1 ? i + 1 : dsCount - 1;
    const px = dsX[prevIdx], py = dsY[prevIdx];
    const cx = dsX[i], cy = dsY[i];
    const nx = dsX[nextIdx], ny = dsY[nextIdx];

    const off = i * 14;
    // Side +1
    out[off]     = px; out[off + 1] = py;
    out[off + 2] = cx; out[off + 3] = cy;
    out[off + 4] = nx; out[off + 5] = ny;
    out[off + 6] = 1.0;
    // Side -1
    out[off + 7]  = px; out[off + 8]  = py;
    out[off + 9]  = cx; out[off + 10] = cy;
    out[off + 11] = nx; out[off + 12] = ny;
    out[off + 13] = -1.0;
  }
  return out;
}

/**
 * Ring buffer for streaming time-series data.
 * Fixed capacity, overwrites oldest data on overflow.
 */
export class RingBuffer {
  readonly capacity: number;
  x: Float64Array;
  y: Float64Array;
  head: number = 0;
  count: number = 0;

  constructor(capacity: number) {
    this.capacity = capacity;
    this.x = new Float64Array(capacity);
    this.y = new Float64Array(capacity);
  }

  /** Append new data points */
  push(x: Float64Array | number[], y: Float64Array | number[]): void {
    const n = x.length;
    for (let i = 0; i < n; i++) {
      const idx = (this.head + this.count) % this.capacity;
      this.x[idx] = x[i];
      this.y[idx] = y[i];
      if (this.count < this.capacity) {
        this.count++;
      } else {
        this.head = (this.head + 1) % this.capacity;
      }
    }
  }

  /** Get linearized (unwrapped) view of current data */
  getLinear(): { x: Float64Array; y: Float64Array; count: number } {
    if (this.head === 0 || this.count < this.capacity) {
      return {
        x: this.x.subarray(0, this.count),
        y: this.y.subarray(0, this.count),
        count: this.count,
      };
    }
    // Wrapped — need to copy
    const x = new Float64Array(this.count);
    const y = new Float64Array(this.count);
    const tail = this.capacity - this.head;
    x.set(this.x.subarray(this.head, this.head + tail), 0);
    x.set(this.x.subarray(0, this.count - tail), tail);
    y.set(this.y.subarray(this.head, this.head + tail), 0);
    y.set(this.y.subarray(0, this.count - tail), tail);
    return { x, y, count: this.count };
  }

  /** Reset buffer */
  clear(): void {
    this.head = 0;
    this.count = 0;
  }
}
