import { createProgram, createBuffer, updateBuffer, parseColor, drawBuf, initChart } from '../core/renderer';
import { GRID_VERT, GRID_FRAG } from '../core/shaders';
import { resolveTheme } from '../core/theme';
import type {
  ChartOptions,
  RayData,
  RayController,
  ResolvedTheme,
} from '../types';

/**
 * Create a WebGL ray chart — radial lines from a center point.
 * Ray length encodes value. Ghost rings show scale.
 * Spatial-ready: monochromatic, background-agnostic, negative-space rich.
 *
 * @example
 * ```ts
 * const chart = createRayChart({
 *   container: '#chart',
 *   ray: { ghostRings: true, innerRadius: 0.08 },
 * }, [
 *   { label: 'A', value: 0.9 },
 *   { label: 'B', value: 0.6 },
 * ]);
 * ```
 */
export function createRayChart(
  options: ChartOptions,
  data: RayData[],
): RayController {
  const { wrapper, dpr, cssW: initW, cssH: initH, glCanvas, gl } = initChart(options);
  let cssW = initW, cssH = initH;

  const theme: ResolvedTheme = resolveTheme(options.theme);
  const rayOpts = options.ray ?? {};

  // --- Canvas 2D overlay for labels + ghost rings ---
  const overlayCanvas = document.createElement('canvas');
  overlayCanvas.width = cssW * dpr;
  overlayCanvas.height = cssH * dpr;
  overlayCanvas.style.cssText = `position:absolute;top:0;left:0;width:${cssW}px;height:${cssH}px;pointer-events:none;`;
  wrapper.appendChild(overlayCanvas);
  const ctx = overlayCanvas.getContext('2d')!;
  ctx.scale(dpr, dpr);

  // --- Shader program (pixel-space lines) ---
  const lineProgram = createProgram(
    gl, GRID_VERT, GRID_FRAG,
    ['a_position'],
    ['u_resolution', 'u_color'],
  );

  // --- Options ---
  const rayColor = rayOpts.color ? parseColor(rayOpts.color) : theme.fg;
  const rayLineWidth = rayOpts.lineWidth ?? 2.5;
  const innerRadiusFrac = rayOpts.innerRadius ?? 0.08;
  const ghostRings = rayOpts.ghostRings !== false;
  const ringCount = rayOpts.ringCount ?? 4;
  const ringColor = rayOpts.ringColor ? parseColor(rayOpts.ringColor)
    : options.theme === 'spatial' ? [1, 1, 1, 0.5] as [number, number, number, number] : theme.fgDim;
  const showLabels = rayOpts.showLabels !== false;
  const bgColor = options.backgroundColor ? parseColor(options.backgroundColor) : theme.bg;

  // --- Buffers ---
  let rayBuf = createBuffer(gl);
  let rayVertCount = 0;
  let ringBuf = createBuffer(gl);
  let ringVertCount = 0;
  let currentData: RayData[] = [...data];
  let destroyed = false;

  // --- Layout helpers ---
  const labelMargin = showLabels ? 28 : 10;

  function getLayout() {
    const w = cssW;
    const h = cssH;
    const cx = w / 2;
    const cy = h / 2;
    const maxR = Math.min(w, h) / 2 - labelMargin;
    return { cx, cy, maxR };
  }

  // --- Build ray line buffer ---
  function buildRays(): void {
    const { cx, cy, maxR } = getLayout();
    const n = currentData.length;
    if (n === 0) { rayVertCount = 0; return; }

    // 2 vertices per ray, 2 floats per vertex (pixel coords)
    const verts = new Float32Array(n * 4);
    const innerR = innerRadiusFrac * maxR;

    for (let i = 0; i < n; i++) {
      const angle = (i / n) * Math.PI * 2 - Math.PI / 2; // start at top
      const value = Math.max(0, Math.min(1, currentData[i].value));
      const outerR = innerR + value * (maxR - innerR);

      const cos = Math.cos(angle);
      const sin = Math.sin(angle);

      const off = i * 4;
      // Inner vertex (pixel space, y-up for GL)
      verts[off]     = (cx + cos * innerR) * dpr;
      verts[off + 1] = (cy + sin * innerR) * dpr;
      // Outer vertex
      verts[off + 2] = (cx + cos * outerR) * dpr;
      verts[off + 3] = (cy + sin * outerR) * dpr;
    }

    updateBuffer(gl, rayBuf, verts);
    rayVertCount = n * 2;
  }

  // --- Build ghost ring buffer ---
  function buildRings(): void {
    if (!ghostRings || ringCount < 1) { ringVertCount = 0; return; }
    const { cx, cy, maxR } = getLayout();
    const innerR = innerRadiusFrac * maxR;
    const segments = 64;

    // Each ring = segments line segments = segments * 2 vertices
    const verts = new Float32Array(ringCount * segments * 4);
    let vi = 0;

    for (let r = 1; r <= ringCount; r++) {
      const frac = r / ringCount;
      const radius = innerR + frac * (maxR - innerR);

      for (let s = 0; s < segments; s++) {
        const a0 = (s / segments) * Math.PI * 2;
        const a1 = ((s + 1) / segments) * Math.PI * 2;

        verts[vi++] = (cx + Math.cos(a0) * radius) * dpr;
        verts[vi++] = (cy + Math.sin(a0) * radius) * dpr;
        verts[vi++] = (cx + Math.cos(a1) * radius) * dpr;
        verts[vi++] = (cy + Math.sin(a1) * radius) * dpr;
      }
    }

    updateBuffer(gl, ringBuf, verts);
    ringVertCount = ringCount * segments * 2;
  }

  // --- Draw ---
  function draw(): void {
    if (destroyed) return;
    const w = glCanvas.width;
    const h = glCanvas.height;

    gl.viewport(0, 0, w, h);
    gl.clearColor(bgColor[0], bgColor[1], bgColor[2], bgColor[3]);
    gl.clear(gl.COLOR_BUFFER_BIT);

    gl.useProgram(lineProgram.program);
    gl.uniform2f(lineProgram.uniforms.u_resolution, w, h);

    // 1. Ghost rings (thin, dimmed)
    if (ringVertCount > 0) {
      gl.uniform4f(lineProgram.uniforms.u_color, ringColor[0], ringColor[1], ringColor[2], ringColor[3]);
      gl.lineWidth(1);
      drawBuf(gl, ringBuf, lineProgram.attribs.a_position, 2, ringVertCount, gl.LINES);
    }

    // 2. Rays — shadow pass then fill pass
    if (rayVertCount > 0) {
      const a = lineProgram.attribs.a_position;
      gl.bindBuffer(gl.ARRAY_BUFFER, rayBuf);
      gl.enableVertexAttribArray(a);
      gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
      const outlineC = theme.outline;
      gl.uniform4f(lineProgram.uniforms.u_color, outlineC[0], outlineC[1], outlineC[2], outlineC[3]);
      gl.lineWidth(Math.min((rayLineWidth + 2) * dpr, 10));
      gl.drawArrays(gl.LINES, 0, rayVertCount);
      gl.uniform4f(lineProgram.uniforms.u_color, rayColor[0], rayColor[1], rayColor[2], rayColor[3]);
      gl.lineWidth(Math.min(rayLineWidth * dpr, 8));
      gl.drawArrays(gl.LINES, 0, rayVertCount);
      gl.disableVertexAttribArray(a);
    }

    // 3. Canvas 2D overlay: labels + ring percentages
    drawOverlay();
  }

  function drawOverlay(): void {
    ctx.clearRect(0, 0, cssW, cssH);
    const { cx, cy, maxR } = getLayout();
    const innerR = innerRadiusFrac * maxR;
    const n = currentData.length;

    // Ring percentage labels
    if (ghostRings && ringCount > 0) {
      ctx.font = '9px monospace';
      ctx.fillStyle = theme.labelColor;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';

      for (let r = 1; r <= ringCount; r++) {
        const frac = r / ringCount;
        const radius = innerR + frac * (maxR - innerR);
        const pct = Math.round(frac * 100);
        // Place label at ~15° from top
        ctx.fillText(`${pct}%`, cx + 4, cy - radius);
      }
    }

    // Category labels around perimeter
    if (showLabels && n > 0) {
      ctx.font = '10px monospace';
      ctx.fillStyle = theme.labelColor;

      for (let i = 0; i < n; i++) {
        const label = currentData[i].label ?? `${i}`;
        const angle = (i / n) * Math.PI * 2 - Math.PI / 2;
        const labelR = maxR + 14;
        const lx = cx + Math.cos(angle) * labelR;
        const ly = cy + Math.sin(angle) * labelR;

        // Align text based on position around the circle
        const cos = Math.cos(angle);
        if (cos > 0.3) ctx.textAlign = 'left';
        else if (cos < -0.3) ctx.textAlign = 'right';
        else ctx.textAlign = 'center';

        const sin = Math.sin(angle);
        if (sin > 0.3) ctx.textBaseline = 'top';
        else if (sin < -0.3) ctx.textBaseline = 'bottom';
        else ctx.textBaseline = 'middle';

        ctx.fillText(label, lx, ly);
      }
    }
  }

  // --- Init ---
  buildRays();
  buildRings();
  draw();

  // =====================================================
  // PUBLIC API
  // =====================================================

  const controller: RayController = {
    setData(newData: RayData[]): void {
      currentData = [...newData];
      buildRays();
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
      buildRays();
      buildRings();
      draw();
    },

    destroy(): void {
      destroyed = true;
      gl.deleteBuffer(rayBuf);
      gl.deleteBuffer(ringBuf);
      gl.deleteProgram(lineProgram.program);
      overlayCanvas.remove();
      wrapper.remove();
    },

    getCanvas(): HTMLCanvasElement {
      return glCanvas;
    },
  };

  return controller;
}
