import { createProgram, createBuffer, updateBuffer, parseColor, drawMulti, initChart } from '../core/renderer';
import { FLOW_VERT, FLOW_NODE_VERT, FIBER_FRAG, FIBER_NODE_FRAG, SANKEY_FRAG } from '../core/shaders';
import { resolveTheme } from '../core/theme';
import type {
  ChartOptions,
  FlowData,
  FlowNode,
  FlowLink,
  FiberController,
  ResolvedTheme,
} from '../types';

// --- Layout types ---
interface LayoutNode {
  id: string;
  label: string;
  stage: number;
  x: number;
  y: number;
  radius: number;
  hollow: boolean;
  totalIn: number;
  totalOut: number;
  total: number;
  // Sankey mode: bar geometry
  barTop: number;
  barBottom: number;
  barHeight: number;
}

interface LayoutLink {
  srcX: number; srcY: number;
  dstX: number; dstY: number;
  srcWidth: number;
  dstWidth: number;
  speed: number;
  alpha: number;
  phase: number;
  isDropoff: boolean;
}

function cubicBezier(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const mt = 1 - t;
  return mt * mt * mt * p0 + 3 * mt * mt * t * p1 + 3 * mt * t * t * p2 + t * t * t * p3;
}

/**
 * Photonic Fiber Chart — two rendering styles:
 * - 'fiber' (default): thin glowing fibers with photon pulse animation, additive blending
 * - 'sankey': PostHog-style filled bezier bands with stacked node bars, standard alpha blending
 *
 * Both share the same Sankey topology layout and data model.
 */
export function createFiberChart(
  options: ChartOptions,
  data: FlowData,
): FiberController {
  const { wrapper, dpr, cssW: initW, cssH: initH, glCanvas, gl } = initChart(options);
  let cssW = initW, cssH = initH;

  const theme: ResolvedTheme = resolveTheme(options.theme);
  const fOpts = options.fiber ?? {};
  const style = fOpts.style ?? 'fiber';
  const isSankey = style === 'sankey';

  // --- Shared options ---
  const fiberColor = fOpts.color ? parseColor(fOpts.color) : theme.fg;
  const defaultSpeed = fOpts.speed ?? 1;
  const bgColor = options.backgroundColor ? parseColor(options.backgroundColor) : theme.bg;
  const isLightTheme = options.theme === 'light';
  const isSpatial = options.theme === 'spatial';

  // --- Fiber-mode options ---
  const glowFalloff = fOpts.glowFalloff ?? 12;
  const pulseCount = fOpts.pulseCount ?? 8;
  const minFiberW = fOpts.minFiberWidth ?? 3;
  const maxFiberW = fOpts.maxFiberWidth ?? 8;
  const ghostOpacity = fOpts.ghostOpacity ?? (isSpatial ? 0.35 : 0.15);
  const nodeGlowSize = fOpts.nodeGlowSize ?? 24;

  // --- Sankey-mode options ---
  const bandOpacity = fOpts.bandOpacity ?? (isSpatial ? 0.55 : 0.45);
  const nodeBarWidth = fOpts.nodeBarWidth ?? 10;
  const sankeyMinBandW = 2;
  const sankeyMaxBandW = 60;

  // --- Shared layout params ---
  const padLeft = isSankey ? 80 : 60;
  const padRight = isSankey ? 60 : 40;
  const padTop = isSankey ? 32 : 24;
  const padBottom = isSankey ? 32 : 24;
  const minNodeR = 5;
  const maxNodeR = 14;
  const dropoffYOffset = isSankey ? 30 : 20;

  // --- Hover tooltip ---
  const tooltip = document.createElement('div');
  tooltip.style.cssText = 'position:absolute;pointer-events:none;padding:6px 10px;border-radius:6px;font:11px monospace;color:#fff;background:rgba(0,0,0,0.82);white-space:nowrap;opacity:0;transition:opacity 0.12s;z-index:10;';
  wrapper.appendChild(tooltip);

  function onMouseMove(e: MouseEvent): void {
    const rect = glCanvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    let hit: LayoutNode | null = null;
    for (const n of layoutNodes) {
      if (isSankey) {
        // Hit test against node bar rectangle
        const hw = nodeBarWidth / 2 + 4;
        if (Math.abs(mx - n.x) <= hw && my >= n.barTop - 4 && my <= n.barBottom + 4) { hit = n; break; }
      } else {
        const dx = mx - n.x;
        const dy = my - n.y;
        if (dx * dx + dy * dy <= (n.radius + 8) * (n.radius + 8)) { hit = n; break; }
      }
    }
    if (hit) {
      const kind = hit.hollow ? ' (drop-off)' : '';
      tooltip.textContent = `${hit.label}${kind} \u2014 ${hit.total.toLocaleString()}`;
      tooltip.style.opacity = '1';
      const tipX = hit.x;
      const tipY = isSankey ? hit.barTop - 10 : hit.y - 30;
      tooltip.style.left = `${tipX}px`;
      tooltip.style.top = `${tipY}px`;
      tooltip.style.transform = 'translateX(-50%)';
    } else {
      tooltip.style.opacity = '0';
    }
  }
  glCanvas.style.cursor = 'default';
  glCanvas.addEventListener('mousemove', onMouseMove);
  glCanvas.addEventListener('mouseleave', () => { tooltip.style.opacity = '0'; });

  // --- Shader programs ---
  // Band/fiber shader: fiber mode uses FIBER_FRAG, sankey mode uses SANKEY_FRAG
  const bandFrag = isSankey ? SANKEY_FRAG : FIBER_FRAG;
  const bandUniforms = isSankey
    ? ['u_resolution', 'u_color']
    : ['u_resolution', 'u_color', 'u_time', 'u_density', 'u_glowFalloff'];

  const bandProgram = createProgram(
    gl, FLOW_VERT, bandFrag,
    ['a_position', 'a_uv', 'a_speed', 'a_alpha'],
    bandUniforms,
  );

  // Node shader: fiber mode uses glow points, sankey mode uses same band program for quads
  const nodeProgram = isSankey ? null : createProgram(
    gl, FLOW_NODE_VERT, FIBER_NODE_FRAG,
    ['a_position', 'a_size', 'a_hollow'],
    ['u_resolution', 'u_fillColor'],
  );

  // --- Buffers ---
  let bandBuf = createBuffer(gl);
  let bandVertCount = 0;
  let nodeBuf = createBuffer(gl);
  let nodeVertCount = 0;

  let layoutNodes: LayoutNode[] = [];
  let layoutLinks: LayoutLink[] = [];
  let currentData: FlowData = { nodes: [...data.nodes], links: [...data.links] };
  let destroyed = false;
  let animTime = 0;
  let rafId = 0;

  // =====================================================
  // LAYOUT
  // =====================================================

  function computeLayout(): void {
    const nodes = currentData.nodes;
    const links = currentData.links;

    const stages: Map<number, FlowNode[]> = new Map();
    for (const n of nodes) {
      if (!stages.has(n.stage)) stages.set(n.stage, []);
      stages.get(n.stage)!.push(n);
    }
    const stageKeys = [...stages.keys()].sort((a, b) => a - b);
    const numStages = stageKeys.length;
    if (numStages === 0) { layoutNodes = []; layoutLinks = []; return; }

    const plotW = cssW - padLeft - padRight;
    const plotH = cssH - padTop - padBottom;

    // Compute totals per node
    const nodeMap: Map<string, LayoutNode> = new Map();
    for (const n of nodes) {
      nodeMap.set(n.id, {
        id: n.id,
        label: n.label ?? n.id,
        stage: n.stage,
        x: 0, y: 0, radius: minNodeR,
        hollow: !!n.dropoff,
        totalIn: 0, totalOut: 0, total: 0,
        barTop: 0, barBottom: 0, barHeight: 0,
      });
    }
    for (const l of links) {
      const src = nodeMap.get(l.source);
      const dst = nodeMap.get(l.target);
      if (src) src.totalOut += l.value;
      if (dst) dst.totalIn += l.value;
    }

    let maxTotal = 0;
    for (const n of nodeMap.values()) {
      n.total = Math.max(n.totalIn, n.totalOut);
      if (n.total > maxTotal) maxTotal = n.total;
    }
    if (maxTotal === 0) maxTotal = 1;

    // Node sizing
    for (const n of nodeMap.values()) {
      const frac = Math.sqrt(n.total / maxTotal);
      n.radius = minNodeR + frac * (maxNodeR - minNodeR);
      if (n.hollow) n.radius = Math.max(minNodeR, n.radius * 0.5);
    }

    const stageSpacing = numStages > 1 ? plotW / (numStages - 1) : plotW / 2;

    if (isSankey) {
      // --- SANKEY LAYOUT: stacked node bars, positioned bands ---
      // Node bar heights proportional to total value
      const minBarH = 20;
      const maxBarH = plotH * 0.6;

      for (let si = 0; si < stageKeys.length; si++) {
        const stageNodes = stages.get(stageKeys[si])!;
        const x = numStages > 1 ? padLeft + si * stageSpacing : padLeft + plotW / 2;

        const regular = stageNodes.filter(sn => !sn.dropoff);
        const dropoffs = stageNodes.filter(sn => !!sn.dropoff);

        // Compute bar heights
        for (const sn of [...regular, ...dropoffs]) {
          const ln = nodeMap.get(sn.id)!;
          const frac = ln.total / maxTotal;
          ln.barHeight = minBarH + frac * (maxBarH - minBarH);
          if (ln.hollow) ln.barHeight = Math.max(minBarH * 0.5, ln.barHeight * 0.4);
        }

        const totalBarH = regular.reduce((s, sn) => s + nodeMap.get(sn.id)!.barHeight, 0);
        const gapPx = regular.length > 1
          ? Math.min(16, (plotH - totalBarH) / (regular.length - 1))
          : 0;
        const totalH = totalBarH + gapPx * Math.max(0, regular.length - 1);
        let curY = padTop + (plotH - totalH) / 2;

        for (const sn of regular) {
          const ln = nodeMap.get(sn.id)!;
          ln.x = x;
          ln.barTop = curY;
          ln.barBottom = curY + ln.barHeight;
          ln.y = curY + ln.barHeight / 2;
          curY += ln.barHeight + gapPx;
        }

        let dropY = curY + dropoffYOffset;
        for (const sn of dropoffs) {
          const ln = nodeMap.get(sn.id)!;
          ln.x = x;
          ln.barTop = dropY;
          ln.barBottom = dropY + ln.barHeight;
          ln.y = dropY + ln.barHeight / 2;
          dropY += ln.barHeight + 10;
        }
      }

      layoutNodes = [...nodeMap.values()];

      // Compute stacked link positions
      // Track current output offset per node and input offset per node
      const srcOffsets: Map<string, number> = new Map();
      const dstOffsets: Map<string, number> = new Map();
      for (const n of layoutNodes) {
        srcOffsets.set(n.id, n.barTop);
        dstOffsets.set(n.id, n.barTop);
      }

      layoutLinks = [];
      // Sort links by value descending for better visual stacking
      const sortedLinks = [...links].sort((a, b) => b.value - a.value);

      for (const l of sortedLinks) {
        const src = nodeMap.get(l.source);
        const dst = nodeMap.get(l.target);
        if (!src || !dst) continue;

        const isDrop = dst.hollow;

        // Band width at source = proportion of source total * bar height
        const srcBandH = src.total > 0 ? (l.value / src.total) * src.barHeight : 4;
        const dstBandH = dst.total > 0 ? (l.value / dst.total) * dst.barHeight : 4;

        const srcOff = srcOffsets.get(l.source)!;
        const dstOff = dstOffsets.get(l.target)!;

        // Band center Y at source and destination
        const srcCY = srcOff + srcBandH / 2;
        const dstCY = dstOff + dstBandH / 2;

        // Advance offsets
        srcOffsets.set(l.source, srcOff + srcBandH);
        dstOffsets.set(l.target, dstOff + dstBandH);

        // Anchor X: just outside the node bar
        const halfBar = nodeBarWidth / 2;
        const anchorSrcX = src.x + halfBar;
        const anchorDstX = dst.x - halfBar;

        // Clamp band widths to min/max
        const srcW = Math.max(sankeyMinBandW, Math.min(sankeyMaxBandW, srcBandH / 2));
        const dstW = Math.max(sankeyMinBandW, Math.min(sankeyMaxBandW, (isDrop ? dstBandH * 0.4 : dstBandH) / 2));

        const normVal = l.value / maxTotal;
        const alpha = isDrop
          ? bandOpacity * 0.5 + normVal * 0.2
          : bandOpacity;

        layoutLinks.push({
          srcX: anchorSrcX, srcY: srcCY,
          dstX: anchorDstX, dstY: dstCY,
          srcWidth: srcW, dstWidth: dstW,
          speed: 0, alpha, phase: 0,
          isDropoff: isDrop,
        });
      }

    } else {
      // --- FIBER LAYOUT: original circle-node layout ---
      for (let si = 0; si < stageKeys.length; si++) {
        const stageNodes = stages.get(stageKeys[si])!;
        const x = numStages > 1 ? padLeft + si * stageSpacing : padLeft + plotW / 2;

        const regular = stageNodes.filter(sn => !sn.dropoff);
        const dropoffs = stageNodes.filter(sn => !!sn.dropoff);

        const totalDiameter = regular.reduce((s, sn) => s + nodeMap.get(sn.id)!.radius * 2, 0);
        const gapPx = regular.length > 1 ? Math.min(20, (plotH - totalDiameter) / (regular.length - 1)) : 0;
        const totalH = totalDiameter + gapPx * Math.max(0, regular.length - 1);
        let curY = padTop + (plotH - totalH) / 2;

        for (const sn of regular) {
          const ln = nodeMap.get(sn.id)!;
          ln.x = x;
          ln.y = curY + ln.radius;
          curY += ln.radius * 2 + gapPx;
        }

        let dropY = curY + dropoffYOffset;
        for (const sn of dropoffs) {
          const ln = nodeMap.get(sn.id)!;
          ln.x = x;
          ln.y = Math.min(dropY, cssH - padBottom - ln.radius);
          dropY += ln.radius * 2 + 15;
        }
      }

      layoutNodes = [...nodeMap.values()];

      let maxLinkVal = 0;
      for (const l of links) if (l.value > maxLinkVal) maxLinkVal = l.value;
      if (maxLinkVal === 0) maxLinkVal = 1;

      layoutLinks = [];
      let linkIdx = 0;
      for (const l of links) {
        const src = nodeMap.get(l.source);
        const dst = nodeMap.get(l.target);
        if (!src || !dst) continue;

        const normVal = l.value / maxLinkVal;
        const isDrop = !!dst.hollow;

        const ddx = dst.x - src.x;
        const ddy = dst.y - src.y;
        const dist = Math.sqrt(ddx * ddx + ddy * ddy) || 1;
        const dirX = ddx / dist;
        const dirY = ddy / dist;

        const anchorSrcX = src.x + dirX * src.radius;
        const anchorSrcY = src.y + dirY * src.radius;
        const anchorDstX = dst.x - dirX * dst.radius;
        const anchorDstY = dst.y - dirY * dst.radius;

        const srcPropW = src.total > 0 ? (l.value / src.total) * maxFiberW : minFiberW;
        const dstPropW = dst.total > 0 ? (l.value / dst.total) * maxFiberW : minFiberW;
        const srcW = Math.max(minFiberW, Math.min(maxFiberW, srcPropW));
        const dstW = Math.max(minFiberW, Math.min(maxFiberW, isDrop ? dstPropW * 0.5 : dstPropW));

        const alpha = isDrop
          ? ghostOpacity + normVal * 0.25
          : normVal * 0.7 + 0.3 * normVal * normVal + ghostOpacity * (1 - normVal);

        const phase = linkIdx * 1.618;

        layoutLinks.push({
          srcX: anchorSrcX, srcY: anchorSrcY,
          dstX: anchorDstX, dstY: anchorDstY,
          srcWidth: srcW, dstWidth: dstW,
          speed: l.speed ?? defaultSpeed,
          alpha, phase, isDropoff: isDrop,
        });
        linkIdx++;
      }
    }
  }

  // =====================================================
  // BUILD BUFFERS
  // =====================================================

  const CURVE_SEGMENTS = 28;

  function buildBandBuffer(): void {
    const floatsPerLink = CURVE_SEGMENTS * 6 * 6;
    const verts = new Float32Array(layoutLinks.length * floatsPerLink);
    let vi = 0;

    for (const link of layoutLinks) {
      const sx = link.srcX * dpr;
      const sy = link.srcY * dpr;
      const dx = link.dstX * dpr;
      const dy = link.dstY * dpr;
      const spd = link.speed;
      const a = link.alpha;
      const phase = link.phase;

      const midX = (sx + dx) * 0.5;
      let cp1x: number, cp1y: number, cp2x: number, cp2y: number;

      if (link.isDropoff) {
        cp1x = midX; cp1y = sy;
        cp2x = midX; cp2y = sy;
      } else {
        cp1x = midX; cp1y = sy;
        cp2x = midX; cp2y = dy;
      }

      const srcHW = link.srcWidth * dpr;
      const dstHW = link.dstWidth * dpr;

      for (let seg = 0; seg < CURVE_SEGMENTS; seg++) {
        const t0 = seg / CURVE_SEGMENTS;
        const t1 = (seg + 1) / CURVE_SEGMENTS;

        const x0 = cubicBezier(sx, cp1x, cp2x, dx, t0);
        const y0 = cubicBezier(sy, cp1y, cp2y, dy, t0);
        const x1 = cubicBezier(sx, cp1x, cp2x, dx, t1);
        const y1 = cubicBezier(sy, cp1y, cp2y, dy, t1);

        const hw0 = srcHW + (dstHW - srcHW) * t0;
        const hw1 = srcHW + (dstHW - srcHW) * t1;

        const segDx = x1 - x0;
        const segDy = y1 - y0;
        const segLen = Math.sqrt(segDx * segDx + segDy * segDy) || 1;
        const nx = -segDy / segLen;
        const ny = segDx / segLen;

        const u0 = (link.isDropoff ? t0 * t0 : t0) + phase;
        const u1 = (link.isDropoff ? t1 * t1 : t1) + phase;

        verts[vi++] = x0 + nx * hw0; verts[vi++] = y0 + ny * hw0;
        verts[vi++] = u0; verts[vi++] = 0; verts[vi++] = spd; verts[vi++] = a;
        verts[vi++] = x0 - nx * hw0; verts[vi++] = y0 - ny * hw0;
        verts[vi++] = u0; verts[vi++] = 1; verts[vi++] = spd; verts[vi++] = a;
        verts[vi++] = x1 + nx * hw1; verts[vi++] = y1 + ny * hw1;
        verts[vi++] = u1; verts[vi++] = 0; verts[vi++] = spd; verts[vi++] = a;
        verts[vi++] = x1 + nx * hw1; verts[vi++] = y1 + ny * hw1;
        verts[vi++] = u1; verts[vi++] = 0; verts[vi++] = spd; verts[vi++] = a;
        verts[vi++] = x0 - nx * hw0; verts[vi++] = y0 - ny * hw0;
        verts[vi++] = u0; verts[vi++] = 1; verts[vi++] = spd; verts[vi++] = a;
        verts[vi++] = x1 - nx * hw1; verts[vi++] = y1 - ny * hw1;
        verts[vi++] = u1; verts[vi++] = 1; verts[vi++] = spd; verts[vi++] = a;
      }
    }

    updateBuffer(gl, bandBuf, verts.subarray(0, vi));
    bandVertCount = vi / 6;
  }

  function buildNodeBuffer(): void {
    if (isSankey) {
      // Node bars: 6 verts per bar (2 triangles), using same stride as bands
      // Attributes: a_position(2), a_uv(2), a_speed(1), a_alpha(1)
      const verts = new Float32Array(layoutNodes.length * 6 * 6);
      let vi = 0;
      const hw = (nodeBarWidth / 2) * dpr;
      const barAlpha = isLightTheme ? 0.85 : 0.9;

      for (const n of layoutNodes) {
        const cx = n.x * dpr;
        const top = n.barTop * dpr;
        const bot = n.barBottom * dpr;

        // Left-top
        verts[vi++] = cx - hw; verts[vi++] = top;
        verts[vi++] = 0; verts[vi++] = 0.5; verts[vi++] = 0; verts[vi++] = barAlpha;
        // Left-bottom
        verts[vi++] = cx - hw; verts[vi++] = bot;
        verts[vi++] = 0; verts[vi++] = 0.5; verts[vi++] = 0; verts[vi++] = barAlpha;
        // Right-top
        verts[vi++] = cx + hw; verts[vi++] = top;
        verts[vi++] = 0; verts[vi++] = 0.5; verts[vi++] = 0; verts[vi++] = barAlpha;
        // Right-top
        verts[vi++] = cx + hw; verts[vi++] = top;
        verts[vi++] = 0; verts[vi++] = 0.5; verts[vi++] = 0; verts[vi++] = barAlpha;
        // Left-bottom
        verts[vi++] = cx - hw; verts[vi++] = bot;
        verts[vi++] = 0; verts[vi++] = 0.5; verts[vi++] = 0; verts[vi++] = barAlpha;
        // Right-bottom
        verts[vi++] = cx + hw; verts[vi++] = bot;
        verts[vi++] = 0; verts[vi++] = 0.5; verts[vi++] = 0; verts[vi++] = barAlpha;
      }
      updateBuffer(gl, nodeBuf, verts.subarray(0, vi));
      nodeVertCount = vi / 6;
    } else {
      // Fiber mode: glow point sprites
      const verts = new Float32Array(layoutNodes.length * 4);
      let vi = 0;
      for (const n of layoutNodes) {
        verts[vi++] = n.x * dpr;
        verts[vi++] = n.y * dpr;
        verts[vi++] = nodeGlowSize * dpr;
        verts[vi++] = n.hollow ? 1.0 : 0.0;
      }
      updateBuffer(gl, nodeBuf, verts.subarray(0, vi));
      nodeVertCount = vi / 4;
    }
  }

  // =====================================================
  // DRAW
  // =====================================================

  function draw(): void {
    if (destroyed) return;
    const w = glCanvas.width;
    const h = glCanvas.height;

    gl.viewport(0, 0, w, h);
    gl.clearColor(bgColor[0], bgColor[1], bgColor[2], bgColor[3]);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);

    if (isSankey) {
      // Sankey: standard alpha blending — overlaps create visual density
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    } else if (isLightTheme) {
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    } else {
      // Fiber dark/spatial: additive blending
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    }

    // 1. Band/fiber paths
    if (bandVertCount > 0) {
      gl.useProgram(bandProgram.program);
      gl.uniform2f(bandProgram.uniforms.u_resolution, w, h);
      gl.uniform4f(bandProgram.uniforms.u_color,
        fiberColor[0], fiberColor[1], fiberColor[2], fiberColor[3]);

      if (!isSankey) {
        gl.uniform1f(bandProgram.uniforms.u_time, animTime);
        gl.uniform1f(bandProgram.uniforms.u_density, pulseCount);
        gl.uniform1f(bandProgram.uniforms.u_glowFalloff, glowFalloff);
      }

      const fa = bandProgram.attribs;
      drawMulti(gl, bandBuf,
        [[fa.a_position, 2, 0], [fa.a_uv, 2, 8], [fa.a_speed, 1, 16], [fa.a_alpha, 1, 20]],
        24, bandVertCount, gl.TRIANGLES);
    }

    // 2. Nodes
    if (nodeVertCount > 0) {
      if (isSankey) {
        // Node bars use same band program (solid quads with UV at 0.5 = full fill)
        // Already bound from step 1, but re-set color for node bars
        gl.useProgram(bandProgram.program);
        gl.uniform4f(bandProgram.uniforms.u_color,
          fiberColor[0], fiberColor[1], fiberColor[2], fiberColor[3]);

        const fa = bandProgram.attribs;
        drawMulti(gl, nodeBuf,
          [[fa.a_position, 2, 0], [fa.a_uv, 2, 8], [fa.a_speed, 1, 16], [fa.a_alpha, 1, 20]],
          24, nodeVertCount, gl.TRIANGLES);
      } else {
        gl.useProgram(nodeProgram!.program);
        gl.uniform2f(nodeProgram!.uniforms.u_resolution, w, h);
        gl.uniform4f(nodeProgram!.uniforms.u_fillColor,
          fiberColor[0], fiberColor[1], fiberColor[2], fiberColor[3]);

        const na = nodeProgram!.attribs;
        drawMulti(gl, nodeBuf,
          [[na.a_position, 2, 0], [na.a_size, 1, 8], [na.a_hollow, 1, 12]],
          16, nodeVertCount, gl.POINTS);
      }
    }

    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  // =====================================================
  // ANIMATION LOOP
  // =====================================================

  let lastTime = 0;

  function tick(time: number): void {
    if (destroyed) return;
    if (!isSankey) {
      const dt = lastTime ? Math.min((time - lastTime) / 1000, 0.064) : 0.016;
      lastTime = time;
      animTime += dt;
    }
    draw();
    rafId = requestAnimationFrame(tick);
  }

  // =====================================================
  // INIT
  // =====================================================

  function rebuild(): void {
    computeLayout();
    buildBandBuffer();
    buildNodeBuffer();
  }

  rebuild();
  rafId = requestAnimationFrame(tick);

  // =====================================================
  // PUBLIC API
  // =====================================================

  const controller: FiberController = {
    setData(newData: FlowData): void {
      currentData = { nodes: [...newData.nodes], links: [...newData.links] };
      rebuild();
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
      rebuild();
    },

    destroy(): void {
      destroyed = true;
      if (rafId) cancelAnimationFrame(rafId);
      gl.deleteBuffer(bandBuf);
      gl.deleteBuffer(nodeBuf);
      gl.deleteProgram(bandProgram.program);
      if (nodeProgram) gl.deleteProgram(nodeProgram.program);
      glCanvas.removeEventListener('mousemove', onMouseMove);
      tooltip.remove();
      wrapper.remove();
    },

    getCanvas(): HTMLCanvasElement {
      return glCanvas;
    },
  };

  return controller;
}
