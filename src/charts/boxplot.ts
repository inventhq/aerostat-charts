import { createProgram, createBuffer, updateBuffer, parseColor, drawMulti, initChart } from '../core/renderer';
import { BULLET_VERT, BOXPLOT_FRAG } from '../core/shaders';
import { resolveTheme } from '../core/theme';
import type { ChartOptions, BoxPlotData, BoxPlotController, ResolvedTheme } from '../types';

/**
 * WebGL box plot — renders each box-and-whisker as a single instanced quad.
 * The fragment shader slices the quad into whiskers, IQR box, and median line.
 * Reuses BULLET_VERT for pixel-space quad positioning with UV.
 */
export function createBoxPlotChart(
  options: ChartOptions,
  data: BoxPlotData[],
): BoxPlotController {
  const { wrapper, dpr, cssW: initW, cssH: initH, glCanvas, gl } = initChart(options);
  let cssW = initW, cssH = initH;

  const theme: ResolvedTheme = resolveTheme(options.theme);
  const bpOpts = options.boxplot ?? {};

  const boxLum = bpOpts.boxLuminance ?? (options.theme === 'light' ? 0.78 : 0.25);
  const medianLum = bpOpts.medianLuminance ?? (options.theme === 'light' ? 0.0 : 1.0);
  const whiskerLum = bpOpts.whiskerLuminance ?? (options.theme === 'light' ? 0.2 : 0.6);
  const bgLum = bpOpts.bgLuminance ?? (options.theme === 'light' ? 0.95 : 0.08);
  const rowGap = bpOpts.rowGap ?? 6;
  const labelWidth = bpOpts.labelWidth ?? 80;

  // Canvas 2D overlay for labels
  const overlayCanvas = document.createElement('canvas');
  overlayCanvas.width = cssW * dpr;
  overlayCanvas.height = cssH * dpr;
  overlayCanvas.style.cssText = `position:absolute;top:0;left:0;width:${cssW}px;height:${cssH}px;pointer-events:none;`;
  wrapper.appendChild(overlayCanvas);
  const ctx = overlayCanvas.getContext('2d')!;
  ctx.scale(dpr, dpr);

  const program = createProgram(
    gl, BULLET_VERT, BOXPLOT_FRAG,
    ['a_position', 'a_uv'],
    [
      'u_resolution', 'u_min', 'u_q1', 'u_median', 'u_q3', 'u_max',
      'u_boxLum', 'u_medianLum', 'u_whiskerLum', 'u_bgLum',
    ],
  );

  const quadBuf = createBuffer(gl);
  let currentData = [...data];
  let destroyed = false;
  const bgColor = options.backgroundColor ? parseColor(options.backgroundColor) : theme.bg;

  function buildQuad(x: number, y: number, w: number, h: number): Float32Array {
    const x0 = x * dpr, y0 = y * dpr, x1 = (x + w) * dpr, y1 = (y + h) * dpr;
    return new Float32Array([
      x0, y0, 0, 0,  x1, y0, 1, 0,  x0, y1, 0, 1,
      x1, y0, 1, 0,  x1, y1, 1, 1,  x0, y1, 0, 1,
    ]);
  }

  function getRowHeight(): number {
    const totalGap = rowGap * Math.max(0, currentData.length - 1);
    return currentData.length > 0 ? (cssH - totalGap) / currentData.length : cssH;
  }

  function draw(): void {
    if (destroyed) return;
    const w = glCanvas.width, h = glCanvas.height;

    gl.viewport(0, 0, w, h);
    gl.clearColor(bgColor[0], bgColor[1], bgColor[2], bgColor[3]);
    gl.clear(gl.COLOR_BUFFER_BIT);

    if (currentData.length === 0) return;

    const rowH = getRowHeight();
    gl.useProgram(program.program);
    gl.uniform2f(program.uniforms.u_resolution, w, h);
    gl.uniform1f(program.uniforms.u_boxLum, boxLum);
    gl.uniform1f(program.uniforms.u_medianLum, medianLum);
    gl.uniform1f(program.uniforms.u_whiskerLum, whiskerLum);
    gl.uniform1f(program.uniforms.u_bgLum, bgLum);

    const stride = 4 * 4;
    const aPos = program.attribs.a_position;
    const aUv = program.attribs.a_uv;

    for (let i = 0; i < currentData.length; i++) {
      const d = currentData[i];
      const rowY = i * (rowH + rowGap);
      updateBuffer(gl, quadBuf, buildQuad(labelWidth, rowY, cssW - labelWidth, rowH));

      gl.uniform1f(program.uniforms.u_min, d.min);
      gl.uniform1f(program.uniforms.u_q1, d.q1);
      gl.uniform1f(program.uniforms.u_median, d.median);
      gl.uniform1f(program.uniforms.u_q3, d.q3);
      gl.uniform1f(program.uniforms.u_max, d.max);

      drawMulti(gl, quadBuf, [[aPos, 2, 0], [aUv, 2, 8]], stride, 6, gl.TRIANGLES);
    }

    // Labels
    ctx.clearRect(0, 0, cssW, cssH);
    ctx.font = '11px monospace';
    ctx.fillStyle = theme.labelColor;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < currentData.length; i++) {
      const rowY = i * (rowH + rowGap);
      ctx.fillText(currentData[i].label, labelWidth - 8, rowY + rowH / 2);
    }
  }

  draw();

  return {
    setData(newData: BoxPlotData[]): void {
      currentData = [...newData];
      draw();
    },
    resize(width: number, height: number): void {
      cssW = width; cssH = height;
      wrapper.style.width = `${cssW}px`;
      wrapper.style.height = `${cssH}px`;
      glCanvas.width = cssW * dpr;
      glCanvas.height = cssH * dpr;
      glCanvas.style.width = `${cssW}px`;
      glCanvas.style.height = `${cssH}px`;
      overlayCanvas.width = cssW * dpr;
      overlayCanvas.height = cssH * dpr;
      overlayCanvas.style.width = `${cssW}px`;
      overlayCanvas.style.height = `${cssH}px`;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.scale(dpr, dpr);
      draw();
    },
    destroy(): void {
      destroyed = true;
      gl.deleteBuffer(quadBuf);
      gl.deleteProgram(program.program);
      overlayCanvas.remove();
      wrapper.remove();
    },
    getCanvas(): HTMLCanvasElement { return glCanvas; },
  };
}
