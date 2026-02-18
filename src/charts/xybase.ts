import { springStep, isAtRest } from '@vishinvents/aerostat';
import type { SpringState, SpringParams } from '@vishinvents/aerostat';
import { createGLContext, createProgram, createBuffer, updateBuffer, parseColor, drawBuf, initChart } from '../core/renderer';
import { GRID_VERT, GRID_FRAG } from '../core/shaders';
import { viewportDownsample } from '../core/downsample';
import { DEFAULT_PADDING, MAX_DOWNSAMPLE_POINTS, SPRING_PRESETS } from '../core/constants';
import { computeExtents, padExtents } from '../scales/linear';
import { zoomViewport, panViewport, pixelToData, clampViewport } from '../interaction/viewport';
import type { DataBounds } from '../interaction/viewport';
import { findNearestPoint, dataToPixel } from '../interaction/hover';
import { TooltipController } from '../interaction/tooltip';
import { AxesOverlay } from '../overlay/axes';
import type {
  ChartOptions,
  ChartController,
  SeriesData,
  Viewport,
  ResolvedPadding,
  ResolvedSeries,
  DataPoint,
} from '../types';

export { parseColor, createProgram, createBuffer, updateBuffer, setVPR, drawBuf, drawMulti } from '../core/renderer';

export interface XYBufCtx {
  dpr: number;
  canvasW: number;
  canvasH: number;
  padding: ResolvedPadding;
  viewport: Viewport;
  xOffset: number;
}

/** Chart-specific hooks provided by each XY chart type */
export interface XYHooks {
  defaultColor: string;
  defaultWidth: number;
  initPrograms(gl: WebGLRenderingContext): any;
  createSeriesBuffers(gl: WebGLRenderingContext, s: ResolvedSeries, ctx: XYBufCtx, opts: ChartOptions): any;
  updateSeriesBuffers(gl: WebGLRenderingContext, s: ResolvedSeries, bufs: any, ctx: XYBufCtx, opts: ChartOptions): void;
  drawData(
    gl: WebGLRenderingContext, w: number, h: number,
    vp: [number, number, number, number], pad: [number, number, number, number],
    series: ResolvedSeries[], programs: any, buffers: any[], dpr: number,
  ): void | boolean;
  cleanup(gl: WebGLRenderingContext, programs: any, buffers: any[]): void;
}

/**
 * Shared XY chart factory — handles DOM, WebGL, springs, viewport, interaction,
 * axes, tooltip, resize, destroy. Chart-specific rendering via hooks.
 */
export function createXYChart(options: ChartOptions, hooks: XYHooks): ChartController {
  const { wrapper, dpr, cssW: initW, cssH: initH, glCanvas, gl } = initChart(options);
  let cssW = initW, cssH = initH;

  const padding: ResolvedPadding = {
    top: options.padding?.top ?? DEFAULT_PADDING.top,
    right: options.padding?.right ?? DEFAULT_PADDING.right,
    bottom: options.padding?.bottom ?? DEFAULT_PADDING.bottom,
    left: options.padding?.left ?? DEFAULT_PADDING.left,
  };

  // Grid program (crosshair)
  const gridProgram = createProgram(gl, GRID_VERT, GRID_FRAG, ['a_position'], ['u_resolution', 'u_color']);
  let crosshairBuf = createBuffer(gl);

  // Chart-specific programs & per-series buffers
  const programs = hooks.initPrograms(gl);
  let seriesBufs: any[] = [];

  // State
  let seriesState: ResolvedSeries[] = [];
  let viewport: Viewport = { xMin: 0, xMax: 1, yMin: 0, yMax: 1 };
  let animatedViewport: Viewport = { ...viewport };
  let xOffset = 0;
  let dataBounds: DataBounds | null = null;
  let needsRedraw = true;
  let destroyed = false;

  // Viewport springs
  let vpXMinS: SpringState = { value: 0, velocity: 0 };
  let vpXMaxS: SpringState = { value: 1, velocity: 0 };
  let vpYMinS: SpringState = { value: 0, velocity: 0 };
  let vpYMaxS: SpringState = { value: 1, velocity: 0 };

  const vpSpringCfg: SpringParams = options.viewportSpring
    ? { stiffness: options.viewportSpring.stiffness ?? 300, damping: options.viewportSpring.damping ?? 26, mass: options.viewportSpring.mass ?? 1 }
    : SPRING_PRESETS[options.viewportPreset ?? 'snappy'];

  // Background
  const bgColor = options.backgroundColor ? parseColor(options.backgroundColor) : [0.06, 0.06, 0.08, 1] as [number, number, number, number];

  // Axes + Tooltip
  const axesOverlay = new AxesOverlay(wrapper, cssW, cssH, dpr, options.axes);
  const tooltipEnabled = options.tooltip?.enabled !== false;
  const tooltipCtrl = tooltipEnabled ? new TooltipController(wrapper, options.tooltip) : null;

  // Interaction
  let isDragging = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let hoverPoint: DataPoint | null = null;

  // --- Animation loop ---
  let loopRunning = false;
  let vpAnimating = false;
  let tooltipAnimating = false;
  let rafId = 0;
  let lastTime = 0;

  function startLoop(): void {
    if (loopRunning || destroyed) return;
    loopRunning = true;
    lastTime = 0;
    rafId = requestAnimationFrame(tick);
  }

  function stopLoop(): void {
    loopRunning = false;
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
  }

  function tick(time: number): void {
    if (destroyed) return;
    const dt = lastTime ? Math.min((time - lastTime) / 1000, 0.064) : 0.016;
    lastTime = time;
    let active = false;

    if (vpAnimating) {
      springStep(vpXMinS, viewport.xMin, vpSpringCfg, dt);
      springStep(vpXMaxS, viewport.xMax, vpSpringCfg, dt);
      springStep(vpYMinS, viewport.yMin, vpSpringCfg, dt);
      springStep(vpYMaxS, viewport.yMax, vpSpringCfg, dt);
      animatedViewport.xMin = vpXMinS.value;
      animatedViewport.xMax = vpXMaxS.value;
      animatedViewport.yMin = vpYMinS.value;
      animatedViewport.yMax = vpYMaxS.value;

      if (
        isAtRest(vpXMinS, viewport.xMin, 0.01, 0.001) &&
        isAtRest(vpXMaxS, viewport.xMax, 0.01, 0.001) &&
        isAtRest(vpYMinS, viewport.yMin, 0.01, 0.001) &&
        isAtRest(vpYMaxS, viewport.yMax, 0.01, 0.001)
      ) {
        animatedViewport = { ...viewport };
        vpAnimating = false;
        redownsample();
      } else {
        active = true;
      }
      needsRedraw = true;
    }

    if (tooltipCtrl) {
      tooltipAnimating = tooltipCtrl.step(dt);
      if (tooltipAnimating) active = true;
    }

    if (needsRedraw) {
      needsRedraw = false;  // clear before draw; draw() may re-set if drawData requests more frames
      draw();
      active = true;
    }

    if (active) rafId = requestAnimationFrame(tick);
    else loopRunning = false;
  }

  // --- Draw ---
  function draw(): void {
    const w = glCanvas.width;
    const h = glCanvas.height;
    const pxPad: [number, number, number, number] = [
      padding.top * dpr, padding.right * dpr, padding.bottom * dpr, padding.left * dpr,
    ];

    gl.viewport(0, 0, w, h);
    gl.clearColor(bgColor[0], bgColor[1], bgColor[2], bgColor[3]);
    gl.clear(gl.COLOR_BUFFER_BIT);

    const vpX0 = animatedViewport.xMin - xOffset;
    const vpX1 = animatedViewport.xMax - xOffset;
    const vpY0 = animatedViewport.yMin;
    const vpY1 = animatedViewport.yMax;

    const moreFrames = hooks.drawData(gl, w, h, [vpX0, vpX1, vpY0, vpY1], pxPad, seriesState, programs, seriesBufs, dpr);
    if (moreFrames) needsRedraw = true;

    // Crosshair
    if (hoverPoint) {
      const dprPadL = pxPad[3], dprPadR = pxPad[1], dprPadT = pxPad[0], dprPadB = pxPad[2];
      const plotW = w - dprPadL - dprPadR;
      const nx = (hoverPoint.x - animatedViewport.xMin) / (animatedViewport.xMax - animatedViewport.xMin);
      const crossX = dprPadL + nx * plotW;
      const verts = new Float32Array([crossX, dprPadB, crossX, h - dprPadT]);
      gl.useProgram(gridProgram.program);
      gl.uniform2f(gridProgram.uniforms.u_resolution, w, h);
      gl.uniform4f(gridProgram.uniforms.u_color, 1, 1, 1, 0.2);
      updateBuffer(gl, crosshairBuf, verts);
      drawBuf(gl, crosshairBuf, gridProgram.attribs.a_position, 2, 2, gl.LINES);
    }

    axesOverlay.render(animatedViewport, padding, cssW, cssH);
  }

  // --- Data ---
  function processSeriesData(data: SeriesData[]): void {
    for (const b of seriesBufs) hooks.cleanup(gl, null as any, [b]);
    seriesBufs = [];
    seriesState = [];

    const defaultColor = parseColor(hooks.defaultColor);
    const defaultWidth = hooks.defaultWidth;

    let fullXMin = Infinity, fullXMax = -Infinity;
    for (const s of data) {
      const count = Math.min(s.x.length, s.y.length);
      for (let i = 0; i < count; i++) {
        const v = s.x[i] as number;
        if (v < fullXMin) fullXMin = v;
        if (v > fullXMax) fullXMax = v;
      }
    }
    if (!isFinite(fullXMin)) { fullXMin = 0; fullXMax = 1; }
    xOffset = fullXMin;

    let fullYMax = -Infinity;
    for (const s of data) {
      const count = Math.min(s.x.length, s.y.length);
      for (let i = 0; i < count; i++) {
        const v = s.y[i] as number;
        if (v > fullYMax) fullYMax = v;
      }
    }
    dataBounds = { xMin: fullXMin, xMax: fullXMax, yMax: fullYMax };

    for (const s of data) {
      const count = Math.min(s.x.length, s.y.length);
      const x = s.x instanceof Float64Array ? s.x : Float64Array.from(s.x);
      const y = s.y instanceof Float64Array ? s.y : Float64Array.from(s.y);

      const { dsX, dsY, dsCount } = viewportDownsample(
        x, y, count, fullXMin, fullXMax, MAX_DOWNSAMPLE_POINTS, xOffset,
      );

      const color = s.color ? parseColor(s.color) : defaultColor;
      const width = s.width ?? defaultWidth;

      const resolved: ResolvedSeries = {
        color: color as [number, number, number, number],
        width, x, y, dsX, dsY, dsCount,
        oldX: dsX, oldY: dsY, oldCount: dsCount,
      };
      seriesState.push(resolved);
      const bufCtx: XYBufCtx = { dpr, canvasW: glCanvas.width, canvasH: glCanvas.height, padding, viewport, xOffset };
      seriesBufs.push(hooks.createSeriesBuffers(gl, resolved, bufCtx, options));
    }
  }

  function redownsample(): void {
    for (let i = 0; i < seriesState.length; i++) {
      const s = seriesState[i];
      const { dsX, dsY, dsCount } = viewportDownsample(
        s.x, s.y, s.x.length, viewport.xMin, viewport.xMax, MAX_DOWNSAMPLE_POINTS, xOffset,
      );
      s.dsX = dsX; s.dsY = dsY; s.dsCount = dsCount;
      const bufCtx: XYBufCtx = { dpr, canvasW: glCanvas.width, canvasH: glCanvas.height, padding, viewport, xOffset };
      hooks.updateSeriesBuffers(gl, s, seriesBufs[i], bufCtx, options);
    }
  }

  // --- Viewport ---
  function setViewportAnimated(vp: Viewport, immediate = false): void {
    viewport = clampViewport(vp, dataBounds);
    redownsample();
    if (immediate) {
      animatedViewport = { ...viewport };
      vpXMinS = { value: viewport.xMin, velocity: 0 };
      vpXMaxS = { value: viewport.xMax, velocity: 0 };
      vpYMinS = { value: viewport.yMin, velocity: 0 };
      vpYMaxS = { value: viewport.yMax, velocity: 0 };
      vpAnimating = false;
      needsRedraw = true;
      startLoop();
      return;
    }
    vpAnimating = true;
    needsRedraw = true;
    startLoop();
  }

  function fitDataViewport(immediate = false): Viewport {
    if (seriesState.length === 0) return viewport;
    let xMin = Infinity, xMax = -Infinity, yMin = Infinity, yMax = -Infinity;
    for (const s of seriesState) {
      const ext = computeExtents(s.x, s.y, s.x.length);
      if (ext.xMin < xMin) xMin = ext.xMin;
      if (ext.xMax > xMax) xMax = ext.xMax;
      if (ext.yMin < yMin) yMin = ext.yMin;
      if (ext.yMax > yMax) yMax = ext.yMax;
    }
    const padded = padExtents({ xMin, xMax, yMin, yMax });
    setViewportAnimated(padded, immediate);
    return padded;
  }

  // --- Interaction ---
  function onWheel(e: WheelEvent): void {
    e.preventDefault();
    const rect = glCanvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = cssH - (e.clientY - rect.top);
    const mouseData = pixelToData(mx, my, animatedViewport, padding, cssW, cssH);
    const newVp = zoomViewport(animatedViewport, mouseData.x, mouseData.y, e.deltaY, padding, cssW, cssH);
    setViewportAnimated(newVp);
  }

  function onMouseDown(e: MouseEvent): void {
    if (e.button !== 0) return;
    isDragging = true;
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    glCanvas.style.cursor = 'grabbing';
  }

  function onMouseMove(e: MouseEvent): void {
    const rect = glCanvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = cssH - (e.clientY - rect.top);

    if (isDragging) {
      const dx = e.clientX - dragStartX;
      const dy = e.clientY - dragStartY;
      dragStartX = e.clientX;
      dragStartY = e.clientY;
      viewport = panViewport(animatedViewport, dx, dy, padding, cssW, cssH);
      vpAnimating = true;
      needsRedraw = true;
      startLoop();
      return;
    }

    const mouseData = pixelToData(mx, my, animatedViewport, padding, cssW, cssH);
    hoverPoint = findNearestPoint(seriesState, mouseData.x, mouseData.y, animatedViewport, padding, cssW, cssH);

    if (hoverPoint && tooltipCtrl) {
      const { px, py } = dataToPixel(hoverPoint.x, hoverPoint.y, animatedViewport, padding, cssW, cssH);
      tooltipCtrl.setTarget(px, py, hoverPoint);
    } else if (tooltipCtrl) {
      tooltipCtrl.setTarget(0, 0, null);
    }

    needsRedraw = true;
    startLoop();
  }

  function onMouseUp(): void {
    isDragging = false;
    glCanvas.style.cursor = 'crosshair';
  }

  function onMouseLeave(): void {
    isDragging = false;
    hoverPoint = null;
    if (tooltipCtrl) tooltipCtrl.hide();
    needsRedraw = true;
    startLoop();
    glCanvas.style.cursor = 'crosshair';
  }

  let lastTouchDist = 0;

  function onTouchStart(e: TouchEvent): void {
    e.preventDefault();
    if (e.touches.length === 1) {
      isDragging = true;
      dragStartX = e.touches[0].clientX;
      dragStartY = e.touches[0].clientY;
    } else if (e.touches.length === 2) {
      isDragging = false;
      const dx = e.touches[1].clientX - e.touches[0].clientX;
      const dy = e.touches[1].clientY - e.touches[0].clientY;
      lastTouchDist = Math.sqrt(dx * dx + dy * dy);
    }
  }

  function onTouchMove(e: TouchEvent): void {
    e.preventDefault();
    if (e.touches.length === 1 && isDragging) {
      const dx = e.touches[0].clientX - dragStartX;
      const dy = e.touches[0].clientY - dragStartY;
      dragStartX = e.touches[0].clientX;
      dragStartY = e.touches[0].clientY;
      viewport = panViewport(animatedViewport, dx, dy, padding, cssW, cssH);
      vpAnimating = true;
      needsRedraw = true;
      startLoop();
    } else if (e.touches.length === 2) {
      const dx = e.touches[1].clientX - e.touches[0].clientX;
      const dy = e.touches[1].clientY - e.touches[0].clientY;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const scale = lastTouchDist / dist;
      lastTouchDist = dist;
      const rect = glCanvas.getBoundingClientRect();
      const midX = (e.touches[0].clientX + e.touches[1].clientX) / 2 - rect.left;
      const midY = cssH - ((e.touches[0].clientY + e.touches[1].clientY) / 2 - rect.top);
      const mouseData = pixelToData(midX, midY, animatedViewport, padding, cssW, cssH);
      const deltaY = (scale - 1) * 100;
      setViewportAnimated(zoomViewport(animatedViewport, mouseData.x, mouseData.y, deltaY, padding, cssW, cssH));
    }
  }

  function onTouchEnd(): void { isDragging = false; }

  // --- Attach events ---
  const interactive = options.interactive === true;
  glCanvas.style.cursor = interactive ? 'crosshair' : 'default';
  if (interactive) {
    glCanvas.addEventListener('wheel', onWheel, { passive: false });
    glCanvas.addEventListener('mousedown', onMouseDown);
    glCanvas.addEventListener('mouseup', onMouseUp);
    glCanvas.addEventListener('touchstart', onTouchStart, { passive: false });
    glCanvas.addEventListener('touchmove', onTouchMove, { passive: false });
    glCanvas.addEventListener('touchend', onTouchEnd);
  }
  glCanvas.addEventListener('mousemove', onMouseMove);
  glCanvas.addEventListener('mouseleave', onMouseLeave);

  // --- Streaming options ---
  const streamingWindow = options.streamingWindow ?? null;
  const streamingAutoScaleY = options.streamingAutoScaleY !== false;

  // --- Init ---
  if (options.data && options.data.length > 0) {
    processSeriesData(options.data);
    if (options.initialViewport) {
      const iv = options.initialViewport;
      setViewportAnimated({
        xMin: iv.xMin ?? viewport.xMin,
        xMax: iv.xMax ?? viewport.xMax,
        yMin: iv.yMin ?? viewport.yMin,
        yMax: iv.yMax ?? viewport.yMax,
      }, true);
    } else {
      fitDataViewport(true);
    }
  } else if (options.initialViewport) {
    const iv = options.initialViewport;
    viewport = {
      xMin: iv.xMin ?? 0, xMax: iv.xMax ?? 1,
      yMin: iv.yMin ?? 0, yMax: iv.yMax ?? 1,
    };
    animatedViewport = { ...viewport };
    vpXMinS = { value: viewport.xMin, velocity: 0 };
    vpXMaxS = { value: viewport.xMax, velocity: 0 };
    vpYMinS = { value: viewport.yMin, velocity: 0 };
    vpYMaxS = { value: viewport.yMax, velocity: 0 };
    needsRedraw = true;
    startLoop();
  }

  // --- Controller ---
  return {
    setData(data: SeriesData[]): void {
      processSeriesData(data);
      fitDataViewport(false);
    },

    appendData(x: Float64Array | number[], y: Float64Array | number[]): void {
      if (seriesState.length === 0) {
        processSeriesData([{ x: x instanceof Float64Array ? x : Float64Array.from(x), y: y instanceof Float64Array ? y : Float64Array.from(y) }]);
        fitDataViewport(true);
        return;
      }
      const s = seriesState[0];
      const oldLen = s.x.length;
      const addLen = x.length;
      const newLen = oldLen + addLen;
      const newX = new Float64Array(newLen);
      const newY = new Float64Array(newLen);
      newX.set(s.x); newY.set(s.y);
      for (let i = 0; i < addLen; i++) {
        newX[oldLen + i] = x[i] as number;
        newY[oldLen + i] = y[i] as number;
      }
      s.x = newX; s.y = newY;
      if (dataBounds) {
        const latestXVal = newX[newLen - 1];
        if (latestXVal > dataBounds.xMax) dataBounds.xMax = latestXVal;
        for (let i = oldLen; i < newLen; i++) {
          if (newY[i] > dataBounds.yMax) dataBounds.yMax = newY[i];
        }
      }
      const windowW = streamingWindow ?? (viewport.xMax - viewport.xMin);
      const latestX = newX[newLen - 1];
      const newXMin = latestX - windowW;
      const newXMax = latestX;
      if (streamingAutoScaleY) {
        let yMin = Infinity, yMax = -Infinity;
        for (let i = newLen - 1; i >= 0; i--) {
          if (newX[i] < newXMin) break;
          const v = newY[i];
          if (v < yMin) yMin = v;
          if (v > yMax) yMax = v;
        }
        setViewportAnimated(padExtents({ xMin: newXMin, xMax: newXMax, yMin, yMax }));
      } else {
        setViewportAnimated({ xMin: newXMin, xMax: newXMax, yMin: viewport.yMin, yMax: viewport.yMax });
      }
    },

    setViewport(vp: Partial<Viewport>): void {
      setViewportAnimated({
        xMin: vp.xMin ?? viewport.xMin,
        xMax: vp.xMax ?? viewport.xMax,
        yMin: vp.yMin ?? viewport.yMin,
        yMax: vp.yMax ?? viewport.yMax,
      });
    },

    fitData(): void { fitDataViewport(false); },

    resize(width: number, height: number): void {
      cssW = width; cssH = height;
      wrapper.style.width = `${cssW}px`;
      wrapper.style.height = `${cssH}px`;
      glCanvas.width = cssW * dpr;
      glCanvas.height = cssH * dpr;
      glCanvas.style.width = `${cssW}px`;
      glCanvas.style.height = `${cssH}px`;
      axesOverlay.resize(cssW, cssH, dpr);
      needsRedraw = true;
      startLoop();
    },

    destroy(): void {
      destroyed = true;
      stopLoop();
      glCanvas.removeEventListener('wheel', onWheel);
      glCanvas.removeEventListener('mousedown', onMouseDown);
      glCanvas.removeEventListener('mousemove', onMouseMove);
      glCanvas.removeEventListener('mouseup', onMouseUp);
      glCanvas.removeEventListener('mouseleave', onMouseLeave);
      glCanvas.removeEventListener('touchstart', onTouchStart);
      glCanvas.removeEventListener('touchmove', onTouchMove);
      glCanvas.removeEventListener('touchend', onTouchEnd);
      hooks.cleanup(gl, programs, seriesBufs);
      gl.deleteBuffer(crosshairBuf);
      gl.deleteProgram(gridProgram.program);
      axesOverlay.destroy();
      if (tooltipCtrl) tooltipCtrl.destroy();
      wrapper.remove();
    },

    getViewport(): Viewport { return { ...animatedViewport }; },
    getCanvas(): HTMLCanvasElement { return glCanvas; },
  };
}
