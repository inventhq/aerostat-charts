import { createProgram, createBuffer, updateBuffer, parseColor, drawMulti, initChart } from '../core/renderer';
import { BULLET_VERT, BULLET_FRAG } from '../core/shaders';
import { resolveTheme } from '../core/theme';
import type {
  ChartOptions,
  BulletData,
  BulletController,
  ResolvedTheme,
} from '../types';

/**
 * Create a WebGL bullet graph — high-density linear gauges using luminance layering.
 * Each bullet is rendered as a single instanced quad with a fragment shader that
 * slices it into background ranges, an actual-value bar, and a target marker.
 *
 * ```ts
 * const chart = createBulletChart({
 *   container: '#chart',
 * }, [
 *   { label: 'Revenue', actual: 0.75, target: 0.85, ranges: [0.4, 0.7, 1.0] },
 *   { label: 'Profit',  actual: 0.55, target: 0.90, ranges: [0.3, 0.6, 1.0] },
 * ]);
 * ```
 */
export function createBulletChart(
  options: ChartOptions,
  data: BulletData[],
): BulletController {
  const { wrapper, dpr, cssW: initW, cssH: initH, glCanvas, gl } = initChart(options);
  let cssW = initW, cssH = initH;

  const theme: ResolvedTheme = resolveTheme(options.theme);
  const bulletOpts = options.bullet ?? {};

  const barLum = bulletOpts.barLuminance ?? (options.theme === 'light' ? 0.0 : 1.0);
  const targetLum = bulletOpts.targetLuminance ?? (options.theme === 'light' ? 0.0 : 1.0);
  const bgLum = bulletOpts.bgLuminance ?? (options.theme === 'light' ? 0.92 : 0.05);
  const rangeLums = bulletOpts.rangeLuminances ?? (
    options.theme === 'light' ? [0.7, 0.82, 0.92] : [0.35, 0.22, 0.12]
  );
  const barHeight = bulletOpts.barHeight ?? 0.12;
  const targetHeight = bulletOpts.targetHeight ?? 0.3;
  const showTicks = bulletOpts.showTicks !== false;
  const rowGap = bulletOpts.rowGap ?? 8;
  const labelWidth = bulletOpts.labelWidth ?? 80;

  // --- Canvas 2D overlay for labels ---
  const overlayCanvas = document.createElement('canvas');
  overlayCanvas.width = cssW * dpr;
  overlayCanvas.height = cssH * dpr;
  overlayCanvas.style.cssText = `position:absolute;top:0;left:0;width:${cssW}px;height:${cssH}px;pointer-events:none;`;
  wrapper.appendChild(overlayCanvas);
  const ctx = overlayCanvas.getContext('2d')!;
  ctx.scale(dpr, dpr);

  // --- Shader program ---
  const program = createProgram(
    gl, BULLET_VERT, BULLET_FRAG,
    ['a_position', 'a_uv'],
    [
      'u_resolution', 'u_ranges', 'u_rangeLum', 'u_actual', 'u_target',
      'u_barHeight', 'u_targetHeight', 'u_targetWidth', 'u_barLum',
      'u_targetLum', 'u_tickHeight', 'u_bgLum',
    ],
  );

  // Quad buffer: 2 triangles, each vertex has position(2) + uv(2) = 4 floats
  const quadBuf = createBuffer(gl);
  let currentData = [...data];
  let destroyed = false;

  const bgColor = options.backgroundColor ? parseColor(options.backgroundColor) : theme.bg;

  function buildQuad(x: number, y: number, w: number, h: number): Float32Array {
    const x0 = x * dpr, y0 = y * dpr, x1 = (x + w) * dpr, y1 = (y + h) * dpr;
    return new Float32Array([
      // tri 1
      x0, y0, 0, 0,
      x1, y0, 1, 0,
      x0, y1, 0, 1,
      // tri 2
      x1, y0, 1, 0,
      x1, y1, 1, 1,
      x0, y1, 0, 1,
    ]);
  }

  function getRowHeight(): number {
    const totalGap = rowGap * Math.max(0, currentData.length - 1);
    return currentData.length > 0 ? (cssH - totalGap) / currentData.length : cssH;
  }

  function draw(): void {
    if (destroyed) return;
    const w = glCanvas.width;
    const h = glCanvas.height;

    gl.viewport(0, 0, w, h);
    gl.clearColor(bgColor[0], bgColor[1], bgColor[2], bgColor[3]);
    gl.clear(gl.COLOR_BUFFER_BIT);

    if (currentData.length === 0) return;

    const rowH = getRowHeight();

    gl.useProgram(program.program);
    gl.uniform2f(program.uniforms.u_resolution, w, h);
    gl.uniform1f(program.uniforms.u_barHeight, barHeight);
    gl.uniform1f(program.uniforms.u_targetHeight, targetHeight);
    gl.uniform1f(program.uniforms.u_barLum, barLum);
    gl.uniform1f(program.uniforms.u_targetLum, targetLum);
    gl.uniform1f(program.uniforms.u_bgLum, bgLum);
    gl.uniform1f(program.uniforms.u_tickHeight, showTicks ? 0.06 : 0.0);
    gl.uniform3fv(program.uniforms.u_rangeLum, new Float32Array(rangeLums));

    // Target marker width scales with row height to stay ~2px
    const targetWidthUV = Math.max(0.003, 2 / ((cssW - labelWidth) || 1));
    gl.uniform1f(program.uniforms.u_targetWidth, targetWidthUV);

    const stride = 4 * 4; // 4 floats * 4 bytes
    const aPos = program.attribs.a_position;
    const aUv = program.attribs.a_uv;

    for (let i = 0; i < currentData.length; i++) {
      const d = currentData[i];
      const rowY = i * (rowH + rowGap);
      const quadData = buildQuad(labelWidth, rowY, cssW - labelWidth, rowH);
      updateBuffer(gl, quadBuf, quadData);

      gl.uniform3fv(program.uniforms.u_ranges, new Float32Array(d.ranges));
      gl.uniform1f(program.uniforms.u_actual, d.actual);
      gl.uniform1f(program.uniforms.u_target, d.target);

      drawMulti(gl, quadBuf, [[aPos, 2, 0], [aUv, 2, 8]], stride, 6, gl.TRIANGLES);
    }

    // --- Labels overlay ---
    drawLabels(rowH);
  }

  function drawLabels(rowH: number): void {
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

  // Initial draw
  draw();

  // --- Public API ---
  const controller: BulletController = {
    setData(newData: BulletData[]): void {
      currentData = [...newData];
      draw();
    },

    setBullet(index: number, bullet: Partial<BulletData>): void {
      if (index < 0 || index >= currentData.length) return;
      currentData[index] = { ...currentData[index], ...bullet };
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

    getCanvas(): HTMLCanvasElement {
      return glCanvas;
    },
  };

  return controller;
}
