import { createXYChart, createProgram, createBuffer, updateBuffer, parseColor, setVPR, drawBuf } from './xybase';
import { DOT_VERT, DOT_FRAG } from '../core/shaders';
import { buildLollipopDotBuffer } from '../core/buffers';
import { resolveTheme } from '../core/theme';
import type { ChartOptions, ChartController } from '../types';

const SHAPE_MAP: Record<string, number> = { circle: 0, square: 1, diamond: 2 };

export function createScatterChart(options: ChartOptions): ChartController {
  const theme = resolveTheme(options.theme);
  const scOpts = options.scatter ?? {};
  const dotRadius = scOpts.dotRadius ?? 4;
  const dotShape = SHAPE_MAP[scOpts.dotShape ?? 'circle'] ?? 0;
  const dotOutline = scOpts.dotOutline ?? 1.5;
  const useLuminance = scOpts.luminanceMagnitude !== false;
  const dpr = options.pixelRatio ?? window.devicePixelRatio ?? 1;

  return createXYChart(options, {
    defaultColor: scOpts.color ?? '#' + theme.fg.slice(0, 3).map((v: number) => Math.round(v * 255).toString(16).padStart(2, '0')).join(''),
    defaultWidth: 1,

    initPrograms(gl) {
      return {
        dot: createProgram(gl, DOT_VERT, DOT_FRAG, ['a_posLum'],
          ['u_viewport', 'u_resolution', 'u_padding', 'u_dotSize', 'u_color', 'u_outlineColor', 'u_outlineWidth', 'u_shape']),
      };
    },

    createSeriesBuffers(gl, s) {
      let yMin = Infinity, yMax = -Infinity;
      for (let i = 0; i < s.dsCount; i++) {
        if (s.dsY[i] < yMin) yMin = s.dsY[i];
        if (s.dsY[i] > yMax) yMax = s.dsY[i];
      }
      return {
        dot: createBuffer(gl, buildLollipopDotBuffer(s.dsX, s.dsY, s.dsCount, yMin, yMax, useLuminance)),
      };
    },

    updateSeriesBuffers(gl, s, bufs) {
      let yMin = Infinity, yMax = -Infinity;
      for (let j = 0; j < s.dsCount; j++) {
        if (s.dsY[j] < yMin) yMin = s.dsY[j];
        if (s.dsY[j] > yMax) yMax = s.dsY[j];
      }
      updateBuffer(gl, bufs.dot, buildLollipopDotBuffer(s.dsX, s.dsY, s.dsCount, yMin, yMax, useLuminance));
    },

    drawData(gl, w, h, vp, pad, series, progs, bufs, dpr) {
      gl.useProgram(progs.dot.program);
      setVPR(gl, progs.dot, vp, w, h, pad);
      gl.uniform1f(progs.dot.uniforms.u_dotSize, dotRadius * 2 * dpr);
      gl.uniform1i(progs.dot.uniforms.u_shape, dotShape);
      gl.uniform1f(progs.dot.uniforms.u_outlineWidth, dotOutline / dotRadius);
      for (let i = 0; i < series.length; i++) {
        if (series[i].dsCount < 1) continue;
        const c = series[i].color;
        gl.uniform4f(progs.dot.uniforms.u_color, c[0], c[1], c[2], c[3]);
        gl.uniform4f(progs.dot.uniforms.u_outlineColor, theme.outline[0], theme.outline[1], theme.outline[2], theme.outline[3]);
        drawBuf(gl, bufs[i].dot, progs.dot.attribs.a_posLum, 3, series[i].dsCount, gl.POINTS);
      }
    },

    cleanup(gl, progs, bufs) {
      for (const b of bufs) { if (b) gl.deleteBuffer(b.dot); }
      if (progs) gl.deleteProgram(progs.dot.program);
    },
  });
}
