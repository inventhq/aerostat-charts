import { createXYChart, createProgram, createBuffer, updateBuffer, parseColor, setVPR, drawBuf, drawMulti } from './xybase';
import { FILL_VERT, HATCH_FRAG, OUTLINE_THICK_VERT, OUTLINE_THICK_FRAG } from '../core/shaders';
import { buildStepVertices, buildStepFillBuffer, buildOutlineThickBuffer } from '../core/buffers';
import { resolveTheme } from '../core/theme';
import type { ChartOptions, ChartController, DashPattern } from '../types';

const DASH_PRESETS: Record<DashPattern, [number, number]> = {
  'solid': [0, 0], 'dash': [12, 8], 'dot': [3, 5], 'dash-dot': [12, 5],
};

export function createStepChart(options: ChartOptions): ChartController {
  const stepOpts = options.step ?? {};
  const ghostFill = stepOpts.ghostFill !== false;
  const dpr = options.pixelRatio ?? window.devicePixelRatio ?? 1;
  const hatchSpacing = (stepOpts.hatchSpacing ?? 6) * dpr;
  const hatchWidth = (stepOpts.hatchWidth ?? 1.5) * dpr;
  const lineWidth = stepOpts.lineWidth ?? 2.5;
  const theme = resolveTheme(options.theme);
  const outlineColor = stepOpts.outlineColor ? parseColor(stepOpts.outlineColor) : theme.outline;

  return createXYChart(options, {
    defaultColor: stepOpts.color ?? '#' + theme.fg.slice(0, 3).map((v: number) => Math.round(v * 255).toString(16).padStart(2, '0')).join(''),
    defaultWidth: lineWidth,

    initPrograms(gl) {
      return {
        hatch: createProgram(gl, FILL_VERT, HATCH_FRAG, ['a_posAlpha'],
          ['u_viewport', 'u_resolution', 'u_padding', 'u_color', 'u_spacing', 'u_lineWidth']),
        outline: createProgram(gl, OUTLINE_THICK_VERT, OUTLINE_THICK_FRAG,
          ['a_prev', 'a_curr', 'a_next', 'a_side', 'a_arcLen'],
          ['u_viewport', 'u_resolution', 'u_padding', 'u_width', 'u_color', 'u_outlineColor', 'u_outlineEdge', 'u_dashOn', 'u_dashOff']),
      };
    },

    createSeriesBuffers(gl, s, ctx) {
      const { stepX, stepY, stepCount } = buildStepVertices(s.dsX, s.dsY, s.dsCount);
      const vpX0 = ctx.viewport.xMin - ctx.xOffset;
      const vpX1 = ctx.viewport.xMax - ctx.xOffset;
      const vpY0 = ctx.viewport.yMin;
      const vpY1 = ctx.viewport.yMax;
      const pxPadL = ctx.padding.left * ctx.dpr;
      const pxPadR = ctx.padding.right * ctx.dpr;
      const pxPadT = ctx.padding.top * ctx.dpr;
      const pxPadB = ctx.padding.bottom * ctx.dpr;
      const plotW = ctx.canvasW - pxPadL - pxPadR;
      const plotH = ctx.canvasH - pxPadT - pxPadB;
      return {
        fill: ghostFill ? createBuffer(gl, buildStepFillBuffer(stepX, stepY, stepCount, vpY0)) : null,
        fillVerts: ghostFill ? stepCount * 2 : 0,
        line: createBuffer(gl, buildOutlineThickBuffer(stepX, stepY, stepCount, plotW, plotH, vpX0, vpX1, vpY0, vpY1, pxPadL, pxPadB)),
        lineVerts: stepCount * 2,
      };
    },

    updateSeriesBuffers(gl, s, bufs, ctx) {
      const { stepX, stepY, stepCount } = buildStepVertices(s.dsX, s.dsY, s.dsCount);
      const vpX0 = ctx.viewport.xMin - ctx.xOffset;
      const vpX1 = ctx.viewport.xMax - ctx.xOffset;
      const vpY0 = ctx.viewport.yMin;
      const vpY1 = ctx.viewport.yMax;
      const pxPadL = ctx.padding.left * ctx.dpr;
      const pxPadR = ctx.padding.right * ctx.dpr;
      const pxPadT = ctx.padding.top * ctx.dpr;
      const pxPadB = ctx.padding.bottom * ctx.dpr;
      const plotW = ctx.canvasW - pxPadL - pxPadR;
      const plotH = ctx.canvasH - pxPadT - pxPadB;
      if (ghostFill && bufs.fill) {
        updateBuffer(gl, bufs.fill, buildStepFillBuffer(stepX, stepY, stepCount, vpY0));
        bufs.fillVerts = stepCount * 2;
      }
      updateBuffer(gl, bufs.line, buildOutlineThickBuffer(stepX, stepY, stepCount, plotW, plotH, vpX0, vpX1, vpY0, vpY1, pxPadL, pxPadB));
      bufs.lineVerts = stepCount * 2;
    },

    drawData(gl, w, h, vp, pad, series, progs, bufs, dpr) {
      // 1. Ghost hatch fill
      if (ghostFill) {
        gl.useProgram(progs.hatch.program);
        setVPR(gl, progs.hatch, vp, w, h, pad);
        gl.uniform1f(progs.hatch.uniforms.u_spacing, hatchSpacing);
        gl.uniform1f(progs.hatch.uniforms.u_lineWidth, hatchWidth);
        for (let i = 0; i < series.length; i++) {
          if (bufs[i].fillVerts < 4) continue;
          const c = series[i].color;
          gl.uniform4f(progs.hatch.uniforms.u_color, c[0], c[1], c[2], c[3] * 0.5);
          drawBuf(gl, bufs[i].fill, progs.hatch.attribs.a_posAlpha, 3, bufs[i].fillVerts, gl.TRIANGLE_STRIP);
        }
      }
      // 2. Double-stroke outlined step line
      gl.useProgram(progs.outline.program);
      setVPR(gl, progs.outline, vp, w, h, pad);
      gl.uniform1f(progs.outline.uniforms.u_width, lineWidth * dpr * 0.5);
      gl.uniform1f(progs.outline.uniforms.u_outlineEdge, 0.55);
      const a = progs.outline.attribs;
      for (let i = 0; i < series.length; i++) {
        const s = series[i];
        if (bufs[i].lineVerts < 4) continue;
        gl.uniform4f(progs.outline.uniforms.u_color, s.color[0], s.color[1], s.color[2], s.color[3]);
        gl.uniform4f(progs.outline.uniforms.u_outlineColor, outlineColor[0], outlineColor[1], outlineColor[2], outlineColor[3]);
        const dashKey = (options.data?.[i]?.dash ?? 'solid') as DashPattern;
        const [dashOn, dashOff] = DASH_PRESETS[dashKey] ?? [0, 0];
        gl.uniform1f(progs.outline.uniforms.u_dashOn, dashOn * dpr);
        gl.uniform1f(progs.outline.uniforms.u_dashOff, dashOff * dpr);
        drawMulti(gl, bufs[i].line, [[a.a_prev,2,0],[a.a_curr,2,8],[a.a_next,2,16],[a.a_side,1,24],[a.a_arcLen,1,28]], 32, bufs[i].lineVerts, gl.TRIANGLE_STRIP);
      }
    },

    cleanup(gl, progs, bufs) {
      for (const b of bufs) {
        if (b) { if (b.fill) gl.deleteBuffer(b.fill); gl.deleteBuffer(b.line); }
      }
      if (progs) {
        gl.deleteProgram(progs.hatch.program);
        gl.deleteProgram(progs.outline.program);
      }
    },
  });
}
