import { createXYChart, createProgram, createBuffer, updateBuffer, setVPR, drawBuf } from './xybase';
import { LINE_VERT, LINE_FRAG, FILL_VERT, FILL_FRAG } from '../core/shaders';
import { interleaveXY, buildFillBuffer } from '../core/buffers';
import { resolveTheme } from '../core/theme';
import type { ChartOptions, ChartController } from '../types';

export function createAreaChart(options: ChartOptions): ChartController {
  const theme = resolveTheme(options.theme);
  const aOpts = options.area ?? {};
  const fillOpacity = aOpts.fillOpacity ?? (options.theme === 'spatial' ? 0.45 : 0.25);
  const lineWidth = aOpts.lineWidth ?? 1.5;

  return createXYChart(options, {
    defaultColor: aOpts.color ?? '#' + theme.fg.slice(0, 3).map((v: number) => Math.round(v * 255).toString(16).padStart(2, '0')).join(''),
    defaultWidth: lineWidth,

    initPrograms(gl) {
      return {
        fill: createProgram(gl, FILL_VERT, FILL_FRAG, ['a_posAlpha'],
          ['u_viewport', 'u_resolution', 'u_padding', 'u_color', 'u_topAlpha']),
        line: createProgram(gl, LINE_VERT, LINE_FRAG, ['a_position'],
          ['u_viewport', 'u_resolution', 'u_padding', 'u_color']),
      };
    },

    createSeriesBuffers(gl, s, ctx) {
      return {
        fill: createBuffer(gl, buildFillBuffer(s.dsX, s.dsY, s.dsCount, ctx.viewport.yMin)),
        fillVerts: s.dsCount * 2,
        line: createBuffer(gl, interleaveXY(s.dsX, s.dsY, s.dsCount)),
        lineVerts: s.dsCount,
      };
    },

    updateSeriesBuffers(gl, s, bufs, ctx) {
      updateBuffer(gl, bufs.fill, buildFillBuffer(s.dsX, s.dsY, s.dsCount, ctx.viewport.yMin));
      bufs.fillVerts = s.dsCount * 2;
      updateBuffer(gl, bufs.line, interleaveXY(s.dsX, s.dsY, s.dsCount));
      bufs.lineVerts = s.dsCount;
    },

    drawData(gl, w, h, vp, pad, series, progs, bufs) {
      // 1. Filled area
      gl.useProgram(progs.fill.program);
      setVPR(gl, progs.fill, vp, w, h, pad);
      for (let i = 0; i < series.length; i++) {
        if (bufs[i].fillVerts < 4) continue;
        const c = series[i].color;
        gl.uniform4f(progs.fill.uniforms.u_color, c[0], c[1], c[2], c[3]);
        gl.uniform1f(progs.fill.uniforms.u_topAlpha, fillOpacity);
        drawBuf(gl, bufs[i].fill, progs.fill.attribs.a_posAlpha, 3, bufs[i].fillVerts, gl.TRIANGLE_STRIP);
      }
      // 2. Line on top
      gl.useProgram(progs.line.program);
      setVPR(gl, progs.line, vp, w, h, pad);
      gl.lineWidth(lineWidth);
      for (let i = 0; i < series.length; i++) {
        if (series[i].dsCount < 2) continue;
        const c = series[i].color;
        gl.uniform4f(progs.line.uniforms.u_color, c[0], c[1], c[2], c[3]);
        drawBuf(gl, bufs[i].line, progs.line.attribs.a_position, 2, bufs[i].lineVerts, gl.LINE_STRIP);
      }
    },

    cleanup(gl, progs, bufs) {
      for (const b of bufs) {
        if (b) { gl.deleteBuffer(b.fill); gl.deleteBuffer(b.line); }
      }
      if (progs) { gl.deleteProgram(progs.fill.program); gl.deleteProgram(progs.line.program); }
    },
  });
}
