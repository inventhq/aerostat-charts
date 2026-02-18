import type { Viewport, ResolvedPadding } from '../types';

export interface ViewportState {
  current: Viewport;
  target: Viewport;
}

/** Minimum zoom ranges */
const MIN_X_ZOOM_RANGE = 1000; // 1 second in ms
const MIN_Y_ZOOM_RANGE = 10;   // minimum Y range to avoid noise amplification

/** Data bounds for viewport clamping */
export interface DataBounds {
  xMin: number;
  xMax: number;
  yMax: number;
}

/** Clamp viewport to data bounds: yMin >= 0, xMin >= data start, respect min zoom */
export function clampViewport(vp: Viewport, bounds: DataBounds | null): Viewport {
  let { xMin, xMax, yMin, yMax } = vp;

  // Enforce minimum zoom ranges
  const xRange = xMax - xMin;
  if (xRange < MIN_X_ZOOM_RANGE) {
    const mid = (xMin + xMax) / 2;
    xMin = mid - MIN_X_ZOOM_RANGE / 2;
    xMax = mid + MIN_X_ZOOM_RANGE / 2;
  }
  const yRange = yMax - yMin;
  if (yRange < MIN_Y_ZOOM_RANGE) {
    const mid = (yMin + yMax) / 2;
    yMin = mid - MIN_Y_ZOOM_RANGE / 2;
    yMax = mid + MIN_Y_ZOOM_RANGE / 2;
  }

  // yMin never below 0
  if (yMin < 0) yMin = 0;

  // Clamp to data bounds
  if (bounds) {
    if (xMin < bounds.xMin) {
      const shift = bounds.xMin - xMin;
      xMin += shift;
      xMax += shift;
    }
    if (xMax > bounds.xMax) {
      const shift = xMax - bounds.xMax;
      xMax -= shift;
      xMin -= shift;
      if (xMin < bounds.xMin) xMin = bounds.xMin;
    }
  }

  return { xMin, xMax, yMin, yMax };
}

/** Calculate new viewport after wheel zoom */
export function zoomViewport(
  vp: Viewport,
  mouseDataX: number,
  mouseDataY: number,
  deltaY: number,
  padding: ResolvedPadding,
  canvasW: number,
  canvasH: number,
): Viewport {
  const zoomFactor = deltaY > 0 ? 1.15 : 1 / 1.15;

  const xRange = vp.xMax - vp.xMin;
  const yRange = vp.yMax - vp.yMin;

  // Zoom centered on mouse position in data space
  const xRatio = (mouseDataX - vp.xMin) / xRange;
  const yRatio = (mouseDataY - vp.yMin) / yRange;

  const newXRange = Math.max(xRange * zoomFactor, MIN_X_ZOOM_RANGE);
  const newYRange = Math.max(yRange * zoomFactor, MIN_Y_ZOOM_RANGE);

  return {
    xMin: mouseDataX - xRatio * newXRange,
    xMax: mouseDataX - xRatio * newXRange + newXRange,
    yMin: mouseDataY - yRatio * newYRange,
    yMax: mouseDataY - yRatio * newYRange + newYRange,
  };
}

/** Calculate new viewport after drag pan */
export function panViewport(
  vp: Viewport,
  dxPixels: number,
  dyPixels: number,
  padding: ResolvedPadding,
  canvasW: number,
  canvasH: number,
): Viewport {
  const plotW = canvasW - padding.left - padding.right;
  const plotH = canvasH - padding.top - padding.bottom;

  const xRange = vp.xMax - vp.xMin;
  const yRange = vp.yMax - vp.yMin;

  const dx = -(dxPixels / plotW) * xRange;
  const dy = (dyPixels / plotH) * yRange;

  return {
    xMin: vp.xMin + dx,
    xMax: vp.xMax + dx,
    yMin: vp.yMin + dy,
    yMax: vp.yMax + dy,
  };
}

/** Convert pixel coordinates to data space */
export function pixelToData(
  px: number,
  py: number,
  vp: Viewport,
  padding: ResolvedPadding,
  canvasW: number,
  canvasH: number,
): { x: number; y: number } {
  const plotW = canvasW - padding.left - padding.right;
  const plotH = canvasH - padding.top - padding.bottom;

  const nx = (px - padding.left) / plotW;
  const ny = (py - padding.bottom) / plotH;

  return {
    x: vp.xMin + nx * (vp.xMax - vp.xMin),
    y: vp.yMin + ny * (vp.yMax - vp.yMin),
  };
}
