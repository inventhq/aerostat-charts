import { createProgram, createBuffer, updateBuffer, parseColor, initChart, drawBuf } from '../core/renderer';
import { LINE_VERT, LINE_FRAG, FILL_VERT, FILL_FRAG } from '../core/shaders';
import { interleaveXY, buildFillBuffer } from '../core/buffers';
import { resolveTheme } from '../core/theme';
import type { ChartOptions, SparklineData, SparklineController } from '../types';

/**
 * Ultra-lightweight sparkline — no axes, no tooltip, no interaction.
 * Renders a simple line (optionally with area fill) inside a tiny container.
 */
export function createSparkline(
  options: ChartOptions,
  data: SparklineData,
): SparklineController {
  const { wrapper, dpr, cssW: initW, cssH: initH, glCanvas, gl } = initChart(options);
  let cssW = initW, cssH = initH;

  const theme = resolveTheme(options.theme);
  const spOpts = options.sparkline ?? {};
  const lineWidth = spOpts.lineWidth ?? 1.5;
  const rawFillOpacity = spOpts.fillOpacity ?? 0;
  const fillOpacity = options.theme === 'spatial' && rawFillOpacity > 0 ? Math.max(rawFillOpacity, 0.4) : rawFillOpacity;
  const color = spOpts.color ? parseColor(spOpts.color) : theme.fg;
  const bgColor = options.backgroundColor ? parseColor(options.backgroundColor) : theme.bg;

  // Small padding so line doesn't clip at edges
  const pad = 2;

  const lineProgram = createProgram(gl, LINE_VERT, LINE_FRAG, ['a_position'],
    ['u_viewport', 'u_resolution', 'u_padding', 'u_color']);

  let fillProgram: ReturnType<typeof createProgram> | null = null;
  if (fillOpacity > 0) {
    fillProgram = createProgram(gl, FILL_VERT, FILL_FRAG, ['a_posAlpha'],
      ['u_viewport', 'u_resolution', 'u_padding', 'u_color', 'u_topAlpha']);
  }

  const lineBuf = createBuffer(gl);
  const fillBuf = fillOpacity > 0 ? createBuffer(gl) : null;

  let currentData = data;
  let destroyed = false;

  function computeViewport(d: SparklineData): [number, number, number, number] {
    const count = d.x.length;
    if (count === 0) return [0, 1, 0, 1];
    let xMin = d.x[0] as number, xMax = d.x[0] as number;
    let yMin = d.y[0] as number, yMax = d.y[0] as number;
    for (let i = 1; i < count; i++) {
      const xv = d.x[i] as number, yv = d.y[i] as number;
      if (xv < xMin) xMin = xv;
      if (xv > xMax) xMax = xv;
      if (yv < yMin) yMin = yv;
      if (yv > yMax) yMax = yv;
    }
    // Add small Y padding
    const yRange = yMax - yMin || 1;
    yMin -= yRange * 0.05;
    yMax += yRange * 0.05;
    return [xMin, xMax, yMin, yMax];
  }

  function draw(): void {
    if (destroyed) return;
    const w = glCanvas.width, h = glCanvas.height;
    const count = currentData.x.length;
    const vp = computeViewport(currentData);

    gl.viewport(0, 0, w, h);
    gl.clearColor(bgColor[0], bgColor[1], bgColor[2], bgColor[3]);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    if (count < 2) return;

    // Convert data to Float32
    const fx = new Float32Array(count);
    const fy = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      fx[i] = currentData.x[i] as number;
      fy[i] = currentData.y[i] as number;
    }

    const padArr: [number, number, number, number] = [pad * dpr, pad * dpr, pad * dpr, pad * dpr];

    // Fill area
    if (fillProgram && fillBuf && fillOpacity > 0) {
      updateBuffer(gl, fillBuf, buildFillBuffer(fx, fy, count, vp[2]));
      gl.useProgram(fillProgram.program);
      gl.uniform4f(fillProgram.uniforms.u_viewport, vp[0], vp[1], vp[2], vp[3]);
      gl.uniform2f(fillProgram.uniforms.u_resolution, w, h);
      gl.uniform4f(fillProgram.uniforms.u_padding, padArr[0], padArr[1], padArr[2], padArr[3]);
      gl.uniform4f(fillProgram.uniforms.u_color, color[0], color[1], color[2], color[3]);
      gl.uniform1f(fillProgram.uniforms.u_topAlpha, fillOpacity);
      drawBuf(gl, fillBuf, fillProgram.attribs.a_posAlpha, 3, count * 2, gl.TRIANGLE_STRIP);
    }

    // Line
    updateBuffer(gl, lineBuf, interleaveXY(fx, fy, count));
    gl.useProgram(lineProgram.program);
    gl.uniform4f(lineProgram.uniforms.u_viewport, vp[0], vp[1], vp[2], vp[3]);
    gl.uniform2f(lineProgram.uniforms.u_resolution, w, h);
    gl.uniform4f(lineProgram.uniforms.u_padding, padArr[0], padArr[1], padArr[2], padArr[3]);
    gl.uniform4f(lineProgram.uniforms.u_color, color[0], color[1], color[2], color[3]);
    gl.lineWidth(lineWidth);
    drawBuf(gl, lineBuf, lineProgram.attribs.a_position, 2, count, gl.LINE_STRIP);
  }

  draw();

  return {
    setData(newData: SparklineData): void {
      currentData = newData;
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
      draw();
    },
    destroy(): void {
      destroyed = true;
      gl.deleteBuffer(lineBuf);
      if (fillBuf) gl.deleteBuffer(fillBuf);
      gl.deleteProgram(lineProgram.program);
      if (fillProgram) gl.deleteProgram(fillProgram.program);
      wrapper.remove();
    },
    getCanvas(): HTMLCanvasElement { return glCanvas; },
  };
}
