import type { Viewport, ResolvedPadding, AxesOptions } from '../types';
import { niceTicks } from '../scales/linear';

/**
 * Canvas 2D overlay for axis labels and grid lines.
 * Renders on a transparent canvas layered on top of the WebGL canvas.
 */
export class AxesOverlay {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private gridColor: string;
  private labelColor: string;
  private font: string;
  private xFormat: (v: number) => string;
  private yFormat: (v: number) => string;
  private xTicks: number;
  private yTicks: number;
  private showX: boolean;
  private showY: boolean;

  constructor(container: HTMLElement, width: number, height: number, dpr: number, options?: AxesOptions) {
    this.canvas = document.createElement('canvas');
    this.canvas.style.cssText = 'position:absolute;top:0;left:0;pointer-events:none';
    this.canvas.width = width * dpr;
    this.canvas.height = height * dpr;
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;
    container.appendChild(this.canvas);

    this.ctx = this.canvas.getContext('2d')!;
    this.ctx.scale(dpr, dpr);

    this.gridColor = options?.gridColor ?? 'rgba(255,255,255,0.06)';
    this.labelColor = options?.labelColor ?? 'rgba(255,255,255,0.5)';
    this.font = options?.font ?? '11px monospace';
    this.xFormat = options?.x?.format ?? defaultFormat;
    this.yFormat = options?.y?.format ?? defaultFormat;
    this.xTicks = options?.x?.ticks ?? 6;
    this.yTicks = options?.y?.ticks ?? 6;
    this.showX = options?.x?.show !== false;
    this.showY = options?.y?.show !== false;
  }

  /** Resize the overlay canvas */
  resize(width: number, height: number, dpr: number): void {
    this.canvas.width = width * dpr;
    this.canvas.height = height * dpr;
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.scale(dpr, dpr);
  }

  /** Render axes, grid, and labels */
  render(viewport: Viewport, padding: ResolvedPadding, width: number, height: number): void {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, width, height);

    const plotW = width - padding.left - padding.right;
    const plotH = height - padding.top - padding.bottom;
    const plotLeft = padding.left;
    const plotBottom = height - padding.bottom;
    const plotTop = padding.top;
    const plotRight = width - padding.right;

    ctx.font = this.font;
    ctx.textBaseline = 'middle';

    // Y-axis grid + labels
    if (this.showY) {
      const yTickVals = niceTicks(viewport.yMin, viewport.yMax, this.yTicks);
      ctx.strokeStyle = this.gridColor;
      ctx.lineWidth = 1;
      ctx.fillStyle = this.labelColor;
      ctx.textAlign = 'right';

      for (const v of yTickVals) {
        const ny = (v - viewport.yMin) / (viewport.yMax - viewport.yMin);
        const py = plotBottom - ny * plotH;
        if (py < plotTop - 5 || py > plotBottom + 5) continue;

        // Grid line
        ctx.beginPath();
        ctx.moveTo(plotLeft, py);
        ctx.lineTo(plotRight, py);
        ctx.stroke();

        // Label
        ctx.fillText(this.yFormat(v), plotLeft - 6, py);
      }
    }

    // X-axis grid + labels
    if (this.showX) {
      const xTickVals = niceTicks(viewport.xMin, viewport.xMax, this.xTicks);
      ctx.strokeStyle = this.gridColor;
      ctx.lineWidth = 1;
      ctx.fillStyle = this.labelColor;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';

      for (const v of xTickVals) {
        const nx = (v - viewport.xMin) / (viewport.xMax - viewport.xMin);
        const px = plotLeft + nx * plotW;
        if (px < plotLeft - 5 || px > plotRight + 5) continue;

        // Grid line
        ctx.beginPath();
        ctx.moveTo(px, plotTop);
        ctx.lineTo(px, plotBottom);
        ctx.stroke();

        // Label
        ctx.fillText(this.xFormat(v), px, plotBottom + 6);
      }
    }
  }

  /** Destroy the overlay */
  destroy(): void {
    this.canvas.remove();
  }
}

function defaultFormat(v: number): string {
  if (Math.abs(v) >= 1e9) return (v / 1e9).toFixed(1) + 'B';
  if (Math.abs(v) >= 1e6) return (v / 1e6).toFixed(1) + 'M';
  if (Math.abs(v) >= 1e4) return (v / 1e3).toFixed(1) + 'K';
  if (Number.isInteger(v)) return v.toString();
  if (Math.abs(v) < 0.01) return v.toExponential(1);
  return v.toFixed(2);
}
