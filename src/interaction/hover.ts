import type { DataPoint, ResolvedSeries, Viewport, ResolvedPadding } from '../types';

/**
 * Binary search for nearest data point to mouse position.
 * Operates on the raw (non-downsampled) data for accuracy.
 */
export function findNearestPoint(
  series: ResolvedSeries[],
  mouseDataX: number,
  mouseDataY: number,
  viewport: Viewport,
  padding: ResolvedPadding,
  canvasW: number,
  canvasH: number,
): DataPoint | null {
  let bestDist = Infinity;
  let best: DataPoint | null = null;

  const plotW = canvasW - padding.left - padding.right;
  const plotH = canvasH - padding.top - padding.bottom;
  const xRange = viewport.xMax - viewport.xMin;
  const yRange = viewport.yMax - viewport.yMin;

  for (let si = 0; si < series.length; si++) {
    const s = series[si];
    const count = s.x.length;
    if (count === 0) continue;

    // Binary search for closest x
    let lo = 0;
    let hi = count - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (s.x[mid] < mouseDataX) lo = mid + 1;
      else hi = mid;
    }

    // Check lo and neighbors
    const candidates = [lo - 1, lo, lo + 1].filter(i => i >= 0 && i < count);

    for (const idx of candidates) {
      // Distance in pixel space (normalized)
      const dxData = s.x[idx] - mouseDataX;
      const dyData = s.y[idx] - mouseDataY;
      const dxPx = (dxData / xRange) * plotW;
      const dyPx = (dyData / yRange) * plotH;
      const dist = dxPx * dxPx + dyPx * dyPx;

      if (dist < bestDist) {
        bestDist = dist;
        best = {
          x: s.x[idx],
          y: s.y[idx],
          seriesIndex: si,
          pointIndex: idx,
        };
      }
    }
  }

  // Only return if within reasonable pixel distance (50px)
  if (best && bestDist < 50 * 50) {
    return best;
  }
  return best; // Still return for crosshair even if far
}

/** Convert data point to pixel position */
export function dataToPixel(
  dataX: number,
  dataY: number,
  viewport: Viewport,
  padding: ResolvedPadding,
  canvasW: number,
  canvasH: number,
): { px: number; py: number } {
  const plotW = canvasW - padding.left - padding.right;
  const plotH = canvasH - padding.top - padding.bottom;

  const nx = (dataX - viewport.xMin) / (viewport.xMax - viewport.xMin);
  const ny = (dataY - viewport.yMin) / (viewport.yMax - viewport.yMin);

  return {
    px: padding.left + nx * plotW,
    py: padding.top + (1 - ny) * plotH,
  };
}
