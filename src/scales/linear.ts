/**
 * Linear scale: maps a data-space domain to a pixel-space range.
 * Uses Aerostat's lerp/invLerp/clamp under the hood.
 */

/** Compute nice tick values for an axis */
export function niceTicks(min: number, max: number, count: number = 6): number[] {
  if (min === max) {
    return [min];
  }

  const range = max - min;
  const roughStep = range / (count - 1);

  // Find a "nice" step size (1, 2, 5 * 10^n)
  const mag = Math.pow(10, Math.floor(Math.log10(roughStep)));
  const residual = roughStep / mag;
  let niceStep: number;
  if (residual <= 1.5) niceStep = 1 * mag;
  else if (residual <= 3) niceStep = 2 * mag;
  else if (residual <= 7) niceStep = 5 * mag;
  else niceStep = 10 * mag;

  const niceMin = Math.floor(min / niceStep) * niceStep;
  const niceMax = Math.ceil(max / niceStep) * niceStep;

  const ticks: number[] = [];
  // Use step-relative rounding to avoid fp noise (safe for large values like timestamps)
  const steps = Math.round((niceMax - niceMin) / niceStep);
  for (let i = 0; i <= steps; i++) {
    ticks.push(niceMin + i * niceStep);
  }
  return ticks;
}

/** Compute data extents from series data */
export function computeExtents(
  x: Float64Array | number[],
  y: Float64Array | number[],
  count: number,
): { xMin: number; xMax: number; yMin: number; yMax: number } {
  let xMin = Infinity;
  let xMax = -Infinity;
  let yMin = Infinity;
  let yMax = -Infinity;
  for (let i = 0; i < count; i++) {
    const xv = x[i] as number;
    const yv = y[i] as number;
    if (xv < xMin) xMin = xv;
    if (xv > xMax) xMax = xv;
    if (yv < yMin) yMin = yv;
    if (yv > yMax) yMax = yv;
  }
  return { xMin, xMax, yMin, yMax };
}

/** Add a percentage margin to extents for breathing room */
export function padExtents(
  ext: { xMin: number; xMax: number; yMin: number; yMax: number },
  yPad: number = 0.05,
): { xMin: number; xMax: number; yMin: number; yMax: number } {
  const yRange = ext.yMax - ext.yMin || 1;
  // Floor yMin at 0 when data is non-negative (common for stats/finance charts)
  const rawYMin = ext.yMin - yRange * yPad;
  return {
    xMin: ext.xMin,
    xMax: ext.xMax,
    yMin: ext.yMin >= 0 ? Math.max(0, rawYMin) : rawYMin,
    yMax: ext.yMax + yRange * yPad,
  };
}
