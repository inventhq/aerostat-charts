import { createXYChart, createProgram, createBuffer, updateBuffer, setVPR, drawBuf, drawMulti } from './xybase';
import { FILL_VERT, FILL_FRAG, THICK_VERT, THICK_FRAG } from '../core/shaders';
import { interleaveXY, buildFillBuffer, buildThickLineBuffer } from '../core/buffers';
import type { ChartOptions, ChartController, ResolvedSeries } from '../types';

export function createLineChart(options: ChartOptions): ChartController {
  return createXYChart(options, {
    defaultColor: options.line?.color ?? '#3b82f6',
    defaultWidth: options.line?.width ?? 2,

    initPrograms(gl) {
      return {
        fill: createProgram(gl, FILL_VERT, FILL_FRAG, ['a_posAlpha'],
          ['u_viewport', 'u_resolution', 'u_padding', 'u_color', 'u_topAlpha']),
        thick: createProgram(gl, THICK_VERT, THICK_FRAG,
          ['a_prev', 'a_curr', 'a_next', 'a_side'],
          ['u_viewport', 'u_resolution', 'u_padding', 'u_color', 'u_width']),
      };
    },

    createSeriesBuffers(gl, s, ctx) {
      return {
        line: createBuffer(gl, interleaveXY(s.dsX, s.dsY, s.dsCount)),
        fill: createBuffer(gl, buildFillBuffer(s.dsX, s.dsY, s.dsCount, 0)),
        thick: createBuffer(gl, buildThickLineBuffer(s.dsX, s.dsY, s.dsCount)),
      };
    },

    updateSeriesBuffers(gl, s, bufs, ctx) {
      updateBuffer(gl, bufs.line, interleaveXY(s.dsX, s.dsY, s.dsCount));
      updateBuffer(gl, bufs.fill, buildFillBuffer(s.dsX, s.dsY, s.dsCount, 0));
      updateBuffer(gl, bufs.thick, buildThickLineBuffer(s.dsX, s.dsY, s.dsCount));
    },

    drawData(gl, w, h, vp, pad, series, progs, bufs, dpr) {
      // 1) Area fill gradient
      gl.useProgram(progs.fill.program);
      setVPR(gl, progs.fill, vp, w, h, pad);
      for (let i = 0; i < series.length; i++) {
        const s = series[i];
        if (s.dsCount < 2) continue;
        gl.uniform4f(progs.fill.uniforms.u_color, s.color[0], s.color[1], s.color[2], s.color[3]);
        gl.uniform1f(progs.fill.uniforms.u_topAlpha, 0.3);
        drawBuf(gl, bufs[i].fill, progs.fill.attribs.a_posAlpha, 3, s.dsCount * 2, gl.TRIANGLE_STRIP);
      }
      // 2) Thick anti-aliased line
      gl.useProgram(progs.thick.program);
      setVPR(gl, progs.thick, vp, w, h, pad);
      const a = progs.thick.attribs;
      for (let i = 0; i < series.length; i++) {
        const s = series[i];
        if (s.dsCount < 2) continue;
        gl.uniform4f(progs.thick.uniforms.u_color, s.color[0], s.color[1], s.color[2], s.color[3]);
        gl.uniform1f(progs.thick.uniforms.u_width, s.width * dpr);
        drawMulti(gl, bufs[i].thick, [[a.a_prev,2,0],[a.a_curr,2,8],[a.a_next,2,16],[a.a_side,1,24]], 28, s.dsCount * 2, gl.TRIANGLE_STRIP);
      }
    },

    cleanup(gl, progs, bufs) {
      for (const b of bufs) {
        if (b) { gl.deleteBuffer(b.line); gl.deleteBuffer(b.fill); gl.deleteBuffer(b.thick); }
      }
      if (progs) {
        gl.deleteProgram(progs.fill.program);
        gl.deleteProgram(progs.thick.program);
      }
    },
  });
}
