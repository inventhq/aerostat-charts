import { createXYChart, createProgram, createBuffer, updateBuffer, parseColor, setVPR, drawBuf } from './xybase';
import { LINE_VERT, LINE_FRAG, DOT_VERT, DOT_FRAG } from '../core/shaders';
import { buildLollipopStemBuffer, buildLollipopDotBuffer } from '../core/buffers';
import { resolveTheme } from '../core/theme';
import type { ChartOptions, ChartController } from '../types';

const SHAPE_MAP: Record<string, number> = { circle: 0, square: 1, diamond: 2 };

export function createLollipopChart(options: ChartOptions): ChartController {
  const theme = resolveTheme(options.theme);
  const lolOpts = options.lollipop ?? {};
  const stemColor = lolOpts.stemColor ? parseColor(lolOpts.stemColor) : theme.fg;
  const stemWidth = lolOpts.stemWidth ?? 1.5;
  const dotRadius = lolOpts.dotRadius ?? 5;
  const dotShape = SHAPE_MAP[lolOpts.dotShape ?? 'circle'] ?? 0;
  const dotOutline = lolOpts.dotOutline ?? 1.5;
  const useLuminance = lolOpts.luminanceMagnitude !== false;
  const dpr = options.pixelRatio ?? window.devicePixelRatio ?? 1;

  return createXYChart(options, {
    defaultColor: lolOpts.stemColor ?? '#' + theme.fg.slice(0, 3).map((v: number) => Math.round(v * 255).toString(16).padStart(2, '0')).join(''),
    defaultWidth: stemWidth,

    initPrograms(gl) {
      return {
        stem: createProgram(gl, LINE_VERT, LINE_FRAG, ['a_position'],
          ['u_viewport', 'u_resolution', 'u_padding', 'u_color']),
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
        stem: createBuffer(gl, buildLollipopStemBuffer(s.dsX, s.dsY, s.dsCount, 0)),
        dot: createBuffer(gl, buildLollipopDotBuffer(s.dsX, s.dsY, s.dsCount, yMin, yMax, useLuminance)),
      };
    },

    updateSeriesBuffers(gl, s, bufs) {
      updateBuffer(gl, bufs.stem, buildLollipopStemBuffer(s.dsX, s.dsY, s.dsCount, 0));
      let yMin = Infinity, yMax = -Infinity;
      for (let j = 0; j < s.dsCount; j++) {
        if (s.dsY[j] < yMin) yMin = s.dsY[j];
        if (s.dsY[j] > yMax) yMax = s.dsY[j];
      }
      updateBuffer(gl, bufs.dot, buildLollipopDotBuffer(s.dsX, s.dsY, s.dsCount, yMin, yMax, useLuminance));
    },

    drawData(gl, w, h, vp, pad, series, progs, bufs, dpr) {
      // Stems
      gl.useProgram(progs.stem.program);
      setVPR(gl, progs.stem, vp, w, h, pad);
      gl.lineWidth(stemWidth);
      for (let i = 0; i < series.length; i++) {
        if (series[i].dsCount < 1) continue;
        gl.uniform4f(progs.stem.uniforms.u_color, stemColor[0], stemColor[1], stemColor[2], stemColor[3] * 0.5);
        drawBuf(gl, bufs[i].stem, progs.stem.attribs.a_position, 2, series[i].dsCount * 2, gl.LINES);
      }
      // Dots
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
      for (const b of bufs) {
        if (b) { gl.deleteBuffer(b.stem); gl.deleteBuffer(b.dot); }
      }
      if (progs) {
        gl.deleteProgram(progs.stem.program);
        gl.deleteProgram(progs.dot.program);
      }
    },
  });
}
