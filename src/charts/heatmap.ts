import { createProgram, createBuffer, updateBuffer, parseColor, drawBuf, initChart } from '../core/renderer';
import { HALFTONE_VERT, HALFTONE_FRAG } from '../core/shaders';
import { DEFAULT_PADDING } from '../core/constants';
import { resolveTheme } from '../core/theme';
import type {
  ChartOptions,
  HeatmapData,
  HeatmapController,
  ResolvedPadding,
  ResolvedTheme,
} from '../types';

/**
 * Create a WebGL halftone heatmap — a grid of variable-radius SDF circles.
 * Spatial-ready: monochromatic, background-agnostic with halo outline.
 * Renders the entire grid in a single draw call using point sprites.
 *
 * @example
 * ```ts
 * const chart = createHeatmapChart({
 *   container: '#chart',
 *   heatmap: { edgeSoftness: 0.06 },
 * }, { cols: 50, rows: 30, values: new Float32Array(1500).map(() => Math.random()) });
 * ```
 */
export function createHeatmapChart(
  options: ChartOptions,
  data: HeatmapData,
): HeatmapController {
  const { wrapper, dpr, cssW: initW, cssH: initH, glCanvas, gl } = initChart(options);
  let cssW = initW, cssH = initH;

  const theme: ResolvedTheme = resolveTheme(options.theme);
  const hmOpts = options.heatmap ?? {};

  const padding: ResolvedPadding = {
    top: options.padding?.top ?? DEFAULT_PADDING.top,
    right: options.padding?.right ?? DEFAULT_PADDING.right,
    bottom: options.padding?.bottom ?? DEFAULT_PADDING.bottom,
    left: options.padding?.left ?? DEFAULT_PADDING.left,
  };

  // --- Shader program ---
  const program = createProgram(
    gl, HALFTONE_VERT, HALFTONE_FRAG,
    ['a_cellData'],
    [
      'u_gridSize', 'u_resolution', 'u_padding', 'u_cellSize',
      'u_color', 'u_outlineColor', 'u_outlineWidth',
      'u_edgeSoftness', 'u_minRadius', 'u_maxRadius',
    ],
  );

  // --- Options ---
  const dotColor = hmOpts.color ? parseColor(hmOpts.color) : theme.fg;
  const outlineColor = hmOpts.outlineColor ? parseColor(hmOpts.outlineColor) : theme.outline;
  const outlineWidth = hmOpts.outlineWidth ?? 0.12;
  const edgeSoftness = hmOpts.edgeSoftness ?? 0.04;
  const minRadius = hmOpts.minRadius ?? 0.05;
  const maxRadius = hmOpts.maxRadius ?? 0.48;

  const bgColor = options.backgroundColor ? parseColor(options.backgroundColor) : theme.bg;

  // --- Canvas 2D overlay for optional axis labels ---
  let labelCanvas: HTMLCanvasElement | null = null;
  let labelCtx: CanvasRenderingContext2D | null = null;

  if (hmOpts.showAxes) {
    labelCanvas = document.createElement('canvas');
    labelCanvas.width = cssW * dpr;
    labelCanvas.height = cssH * dpr;
    labelCanvas.style.cssText = `position:absolute;top:0;left:0;width:${cssW}px;height:${cssH}px;pointer-events:none;`;
    wrapper.appendChild(labelCanvas);
    labelCtx = labelCanvas.getContext('2d')!;
    labelCtx.scale(dpr, dpr);
  }

  // --- Data buffer ---
  let gridCols = data.cols;
  let gridRows = data.rows;
  let cellCount = gridCols * gridRows;
  let cellBuf = createBuffer(gl);

  function buildCellBuffer(d: HeatmapData): Float32Array {
    const count = d.cols * d.rows;
    const out = new Float32Array(count * 3);
    for (let row = 0; row < d.rows; row++) {
      for (let col = 0; col < d.cols; col++) {
        const idx = row * d.cols + col;
        const off = idx * 3;
        out[off]     = col;
        out[off + 1] = row;
        out[off + 2] = Math.max(0, Math.min(1, d.values[idx] as number));
      }
    }
    return out;
  }

  function uploadData(d: HeatmapData): void {
    gridCols = d.cols;
    gridRows = d.rows;
    cellCount = gridCols * gridRows;
    const buf = buildCellBuffer(d);
    updateBuffer(gl, cellBuf, buf);
  }

  uploadData(data);

  let destroyed = false;

  // =====================================================
  // DRAW
  // =====================================================

  function draw(): void {
    if (destroyed) return;
    const w = glCanvas.width;
    const h = glCanvas.height;
    const pxPad = {
      top: padding.top * dpr,
      right: padding.right * dpr,
      bottom: padding.bottom * dpr,
      left: padding.left * dpr,
    };

    gl.viewport(0, 0, w, h);
    gl.clearColor(bgColor[0], bgColor[1], bgColor[2], bgColor[3]);
    gl.clear(gl.COLOR_BUFFER_BIT);

    const plotW = w - pxPad.left - pxPad.right;
    const plotH = h - pxPad.top - pxPad.bottom;
    const cellW = plotW / gridCols;
    const cellH = plotH / gridRows;
    const cellSize = Math.min(cellW, cellH);

    gl.useProgram(program.program);
    gl.uniform2f(program.uniforms.u_gridSize, gridCols, gridRows);
    gl.uniform2f(program.uniforms.u_resolution, w, h);
    gl.uniform4f(program.uniforms.u_padding, pxPad.top, pxPad.right, pxPad.bottom, pxPad.left);
    gl.uniform1f(program.uniforms.u_cellSize, cellSize);

    gl.uniform4f(program.uniforms.u_color, dotColor[0], dotColor[1], dotColor[2], dotColor[3]);
    gl.uniform4f(program.uniforms.u_outlineColor, outlineColor[0], outlineColor[1], outlineColor[2], outlineColor[3]);
    gl.uniform1f(program.uniforms.u_outlineWidth, outlineWidth);
    gl.uniform1f(program.uniforms.u_edgeSoftness, edgeSoftness);
    gl.uniform1f(program.uniforms.u_minRadius, minRadius);
    gl.uniform1f(program.uniforms.u_maxRadius, maxRadius);

    drawBuf(gl, cellBuf, program.attribs.a_cellData, 3, cellCount, gl.POINTS);

    // Optional axis labels
    if (labelCtx && labelCanvas) {
      drawLabels();
    }
  }

  function drawLabels(): void {
    if (!labelCtx || !labelCanvas) return;
    const plotW = cssW - padding.left - padding.right;
    const plotH = cssH - padding.top - padding.bottom;

    labelCtx.clearRect(0, 0, cssW, cssH);
    labelCtx.font = '10px monospace';
    labelCtx.fillStyle = theme.labelColor;

    const xFormat = hmOpts.xFormat ?? ((c: number) => String(c));
    const yFormat = hmOpts.yFormat ?? ((r: number) => String(r));

    // X labels (bottom)
    const maxXLabels = Math.min(gridCols, Math.floor(plotW / 30));
    const xStep = Math.max(1, Math.ceil(gridCols / maxXLabels));
    labelCtx.textAlign = 'center';
    labelCtx.textBaseline = 'top';
    for (let c = 0; c < gridCols; c += xStep) {
      const px = padding.left + (c + 0.5) / gridCols * plotW;
      labelCtx.fillText(xFormat(c), px, cssH - padding.bottom + 4);
    }

    // Y labels (left)
    const maxYLabels = Math.min(gridRows, Math.floor(plotH / 14));
    const yStep = Math.max(1, Math.ceil(gridRows / maxYLabels));
    labelCtx.textAlign = 'right';
    labelCtx.textBaseline = 'middle';
    for (let r = 0; r < gridRows; r += yStep) {
      const py = cssH - padding.bottom - (r + 0.5) / gridRows * plotH;
      labelCtx.fillText(yFormat(r), padding.left - 4, py);
    }
  }

  // Initial draw
  draw();

  // =====================================================
  // PUBLIC API
  // =====================================================

  const controller: HeatmapController = {
    setData(d: HeatmapData): void {
      uploadData(d);
      draw();
    },

    setCell(col: number, row: number, value: number): void {
      // Update a single cell in the buffer
      const idx = row * gridCols + col;
      const cellData = new Float32Array([col, row, Math.max(0, Math.min(1, value))]);
      gl.bindBuffer(gl.ARRAY_BUFFER, cellBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, idx * 3 * 4, cellData);
      draw();
    },

    resize(width: number, height: number): void {
      cssW = width;
      cssH = height;
      wrapper.style.width = `${cssW}px`;
      wrapper.style.height = `${cssH}px`;
      glCanvas.width = cssW * dpr;
      glCanvas.height = cssH * dpr;
      glCanvas.style.width = `${cssW}px`;
      glCanvas.style.height = `${cssH}px`;
      if (labelCanvas) {
        labelCanvas.width = cssW * dpr;
        labelCanvas.height = cssH * dpr;
        labelCanvas.style.width = `${cssW}px`;
        labelCanvas.style.height = `${cssH}px`;
        if (labelCtx) {
          labelCtx.setTransform(1, 0, 0, 1, 0, 0);
          labelCtx.scale(dpr, dpr);
        }
      }
      draw();
    },

    destroy(): void {
      destroyed = true;
      gl.deleteBuffer(cellBuf);
      gl.deleteProgram(program.program);
      if (labelCanvas) labelCanvas.remove();
      wrapper.remove();
    },

    getCanvas(): HTMLCanvasElement {
      return glCanvas;
    },
  };

  return controller;
}
