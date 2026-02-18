import { createXYChart, createProgram, createBuffer, updateBuffer, setVPR, drawMulti } from './xybase';
import { BAR_VERT, BAR_FRAG } from '../core/shaders';
import { buildRoundedBarBuffer } from '../core/buffers';
import { resolveTheme } from '../core/theme';
import type { ChartOptions, ChartController } from '../types';

export function createBarChart(options: ChartOptions): ChartController {
  const theme = resolveTheme(options.theme);
  const fgHex = '#' + theme.fg.slice(0, 3).map((v: number) => Math.round(v * 255).toString(16).padStart(2, '0')).join('');
  const barWidthRatio = options.bar?.widthRatio ?? 0.8;
  const barTopAlpha = options.bar?.topAlpha ?? 0.9;
  const cornerRadius = options.bar?.cornerRadius ?? 6;

  // Grow animation state
  const growDur = 0.4;     // seconds for one bar to fully grow
  const growSpread = 0.8;  // total stagger spread across all bars
  let growStartTime = -1;  // -1 = not started yet
  let growDone = false;

  function computeBarHalfWidth(dsX: Float32Array, dsCount: number): number {
    if (dsCount < 2) return 0.05 * barWidthRatio * 0.5;
    let total = 0;
    for (let i = 1; i < dsCount; i++) total += dsX[i] - dsX[i - 1];
    return (total / (dsCount - 1)) * barWidthRatio * 0.5;
  }

  return createXYChart(options, {
    defaultColor: options.bar?.color ?? fgHex,
    defaultWidth: 2,

    initPrograms(gl) {
      return {
        bar: createProgram(gl, BAR_VERT, BAR_FRAG,
          ['a_position', 'a_uv', 'a_barSize'],
          ['u_viewport', 'u_resolution', 'u_padding', 'u_color', 'u_topAlpha',
           'u_cornerRadius', 'u_growTime', 'u_growDur', 'u_growSpread']),
      };
    },

    createSeriesBuffers(gl, s, ctx) {
      const hw = computeBarHalfWidth(s.dsX, s.dsCount);
      return {
        bar: createBuffer(gl, buildRoundedBarBuffer(s.dsX, s.dsY, s.dsCount, 0, hw)),
        vertCount: s.dsCount * 6,
      };
    },

    updateSeriesBuffers(gl, s, bufs, ctx) {
      const hw = computeBarHalfWidth(s.dsX, s.dsCount);
      updateBuffer(gl, bufs.bar, buildRoundedBarBuffer(s.dsX, s.dsY, s.dsCount, 0, hw));
      bufs.vertCount = s.dsCount * 6;
    },

    drawData(gl, w, h, vp, pad, series, progs, bufs, dpr) {
      // Initialize grow animation on first draw
      if (growStartTime < 0) growStartTime = performance.now() / 1000;
      const elapsed = performance.now() / 1000 - growStartTime;
      const totalGrowTime = growSpread + growDur;
      const animating = elapsed < totalGrowTime;
      if (!animating) growDone = true;

      gl.useProgram(progs.bar.program);
      setVPR(gl, progs.bar, vp, w, h, pad);
      gl.uniform1f(progs.bar.uniforms.u_cornerRadius, cornerRadius * dpr);
      gl.uniform1f(progs.bar.uniforms.u_growTime, growDone ? -1.0 : elapsed);
      gl.uniform1f(progs.bar.uniforms.u_growDur, growDur);
      gl.uniform1f(progs.bar.uniforms.u_growSpread, growSpread);

      const stride = 6 * 4; // 6 floats × 4 bytes
      for (let i = 0; i < series.length; i++) {
        const s = series[i];
        if (s.dsCount < 1) continue;
        gl.uniform4f(progs.bar.uniforms.u_color, s.color[0], s.color[1], s.color[2], s.color[3]);
        gl.uniform1f(progs.bar.uniforms.u_topAlpha, barTopAlpha);
        drawMulti(gl, bufs[i].bar,
          [
            [progs.bar.attribs.a_position, 2, 0],
            [progs.bar.attribs.a_uv, 2, 8],
            [progs.bar.attribs.a_barSize, 2, 16],
          ],
          stride, bufs[i].vertCount, gl.TRIANGLES);
      }

      // Keep animation loop running until grow completes
      return animating;
    },

    cleanup(gl, progs, bufs) {
      for (const b of bufs) { if (b) gl.deleteBuffer(b.bar); }
      if (progs) gl.deleteProgram(progs.bar.program);
    },
  });
}
