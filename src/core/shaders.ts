/** Line vertex shader — maps data-space positions through spring-animated viewport */
export const LINE_VERT = `
attribute vec2 a_position;
uniform vec4 u_viewport;   // xMin, xMax, yMin, yMax (data space)
uniform vec2 u_resolution; // canvas pixel size
uniform vec4 u_padding;    // top, right, bottom, left (pixels)

void main() {
  // Map data space → normalized [0,1]
  float plotW = u_resolution.x - u_padding.w - u_padding.y;
  float plotH = u_resolution.y - u_padding.x - u_padding.z;

  float nx = (a_position.x - u_viewport.x) / (u_viewport.y - u_viewport.x);
  float ny = (a_position.y - u_viewport.z) / (u_viewport.w - u_viewport.z);

  // Pixel position within plot area
  float px = u_padding.w + nx * plotW;
  float py = u_padding.z + ny * plotH;

  // Convert pixel → clip space (-1 to 1)
  float cx = (px / u_resolution.x) * 2.0 - 1.0;
  float cy = (py / u_resolution.y) * 2.0 - 1.0;

  gl_Position = vec4(cx, cy, 0.0, 1.0);
}
`;

/** Line fragment shader */
export const LINE_FRAG = `
precision mediump float;
uniform vec4 u_color;

void main() {
  gl_FragColor = u_color;
}
`;

/** Grid line vertex shader — takes pixel-space positions */
export const GRID_VERT = `
attribute vec2 a_position;
uniform vec2 u_resolution;

void main() {
  float cx = (a_position.x / u_resolution.x) * 2.0 - 1.0;
  float cy = (a_position.y / u_resolution.y) * 2.0 - 1.0;
  gl_Position = vec4(cx, cy, 0.0, 1.0);
}
`;

/** Grid fragment shader */
export const GRID_FRAG = `
precision mediump float;
uniform vec4 u_color;

void main() {
  gl_FragColor = u_color;
}
`;

/** Crosshair vertex shader */
export const CROSSHAIR_VERT = GRID_VERT;
export const CROSSHAIR_FRAG = GRID_FRAG;

/** Area fill vertex shader — triangle strip from line to bottom with alpha gradient */
export const FILL_VERT = `
attribute vec3 a_posAlpha; // x, y (data space), alpha (1=top, 0=bottom)
uniform vec4 u_viewport;   // xMin, xMax, yMin, yMax
uniform vec2 u_resolution;
uniform vec4 u_padding;    // top, right, bottom, left (px)
varying float v_alpha;

void main() {
  float plotW = u_resolution.x - u_padding.w - u_padding.y;
  float plotH = u_resolution.y - u_padding.x - u_padding.z;

  float nx = (a_posAlpha.x - u_viewport.x) / (u_viewport.y - u_viewport.x);
  float ny = (a_posAlpha.y - u_viewport.z) / (u_viewport.w - u_viewport.z);

  float px = u_padding.w + nx * plotW;
  float py = u_padding.z + ny * plotH;

  float cx = (px / u_resolution.x) * 2.0 - 1.0;
  float cy = (py / u_resolution.y) * 2.0 - 1.0;

  gl_Position = vec4(cx, cy, 0.0, 1.0);
  v_alpha = a_posAlpha.z;
}
`;

/** Area fill fragment shader — vertical gradient fade */
export const FILL_FRAG = `
precision mediump float;
uniform vec4 u_color;
uniform float u_topAlpha; // alpha at the line edge (e.g. 0.3)
varying float v_alpha;

void main() {
  gl_FragColor = vec4(u_color.rgb, u_color.a * u_topAlpha * v_alpha);
}
`;

/** Rounded bar vertex shader — maps data-space bar quads with UV + grow animation */
export const BAR_VERT = `
attribute vec2 a_position;    // x, y in data space
attribute vec2 a_uv;          // u, v (0-1 within bar)
attribute vec2 a_barSize;     // bar data-space [width, height]
uniform vec4 u_viewport;      // xMin, xMax, yMin, yMax
uniform vec2 u_resolution;    // canvas pixel size
uniform vec4 u_padding;       // top, right, bottom, left (px)
uniform float u_growTime;     // elapsed grow animation time (-1 = no animation)
uniform float u_growDur;      // single bar grow duration
uniform float u_growSpread;   // total stagger spread across all bars
varying vec2 v_uv;
varying vec2 v_barPx;         // bar pixel dimensions [width, height]

void main() {
  float plotW = u_resolution.x - u_padding.w - u_padding.y;
  float plotH = u_resolution.y - u_padding.x - u_padding.z;
  float vpW = u_viewport.y - u_viewport.x;
  float vpH = u_viewport.w - u_viewport.z;

  // Compute bar pixel dimensions for SDF rounding
  v_barPx = vec2(
    abs(a_barSize.x / vpW) * plotW,
    abs(a_barSize.y / vpH) * plotH
  );

  float nx = (a_position.x - u_viewport.x) / vpW;
  float ny = (a_position.y - u_viewport.z) / vpH;

  // Grow animation: stagger bars left to right
  if (u_growTime >= 0.0) {
    float delay = nx * u_growSpread;
    float t = clamp((u_growTime - delay) / u_growDur, 0.0, 1.0);
    // Ease-out cubic
    float ease = 1.0 - (1.0 - t) * (1.0 - t) * (1.0 - t);
    ny *= ease;
    v_barPx.y *= ease;
  }

  float px = u_padding.w + nx * plotW;
  float py = u_padding.z + ny * plotH;

  float cx = (px / u_resolution.x) * 2.0 - 1.0;
  float cy = (py / u_resolution.y) * 2.0 - 1.0;

  gl_Position = vec4(cx, cy, 0.0, 1.0);
  v_uv = a_uv;
}
`;

/** Rounded bar fragment shader — SDF rounded rectangle with gradient */
export const BAR_FRAG = `
precision mediump float;
uniform vec4 u_color;
uniform float u_topAlpha;     // gradient alpha at top
uniform float u_cornerRadius; // corner radius in pixels

varying vec2 v_uv;
varying vec2 v_barPx;

float roundedBoxSDF(vec2 center, vec2 halfSize, float radius) {
  vec2 d = abs(center) - halfSize + radius;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - radius;
}

void main() {
  // Convert UV to pixel space relative to bar center
  vec2 pos = (v_uv - 0.5) * v_barPx;
  vec2 halfSize = v_barPx * 0.5;

  // Clamp corner radius to half of shortest dimension
  float r = min(u_cornerRadius, min(halfSize.x, halfSize.y));

  float d = roundedBoxSDF(pos, halfSize, r);

  // Anti-aliased edge (1.5px transition)
  float shape = 1.0 - smoothstep(-1.0, 1.5, d);

  // Gradient: v_uv.y goes 0 (bottom) to 1 (top)
  float gradient = mix(0.08, u_topAlpha, v_uv.y);

  float finalAlpha = shape * gradient * u_color.a;
  if (finalAlpha < 0.01) discard;
  gl_FragColor = vec4(u_color.rgb, finalAlpha);
}
`;

/** Thick line vertex shader — miter-join expansion in screen space */
export const THICK_VERT = `
attribute vec2 a_prev;
attribute vec2 a_curr;
attribute vec2 a_next;
attribute float a_side;    // +1 or -1
uniform vec4 u_viewport;   // xMin, xMax, yMin, yMax
uniform vec2 u_resolution;
uniform vec4 u_padding;    // top, right, bottom, left (px)
uniform float u_width;     // half-width in pixels
varying float v_edge;      // -1..+1 for SDF AA

vec2 toPixel(vec2 d) {
  float plotW = u_resolution.x - u_padding.w - u_padding.y;
  float plotH = u_resolution.y - u_padding.x - u_padding.z;
  float nx = (d.x - u_viewport.x) / (u_viewport.y - u_viewport.x);
  float ny = (d.y - u_viewport.z) / (u_viewport.w - u_viewport.z);
  return vec2(u_padding.w + nx * plotW, u_padding.z + ny * plotH);
}

void main() {
  vec2 pPx = toPixel(a_prev);
  vec2 cPx = toPixel(a_curr);
  vec2 nPx = toPixel(a_next);

  vec2 d1 = cPx - pPx;
  vec2 d2 = nPx - cPx;
  if (dot(d1, d1) < 0.001) d1 = d2;
  if (dot(d2, d2) < 0.001) d2 = d1;
  d1 = normalize(d1);
  d2 = normalize(d2);

  vec2 n1 = vec2(-d1.y, d1.x);
  vec2 n2 = vec2(-d2.y, d2.x);
  vec2 miter = normalize(n1 + n2);
  float miterLen = 1.0 / max(dot(miter, n1), 0.25);
  miterLen = min(miterLen, 2.5);

  vec2 pos = cPx + miter * a_side * u_width * miterLen;

  float cx = (pos.x / u_resolution.x) * 2.0 - 1.0;
  float cy = (pos.y / u_resolution.y) * 2.0 - 1.0;
  gl_Position = vec4(cx, cy, 0.0, 1.0);
  v_edge = a_side;
}
`;

/** Thick line fragment shader — SDF edge softening */
export const THICK_FRAG = `
precision mediump float;
uniform vec4 u_color;

varying float v_edge;

void main() {
  float d = abs(v_edge);
  float alpha = smoothstep(1.0, 0.65, d);
  gl_FragColor = vec4(u_color.rgb, u_color.a * alpha);
}
`;

/** Double-stroke thick line vertex shader — adds v_arcLen for dash patterns */
export const OUTLINE_THICK_VERT = `
attribute vec2 a_prev;
attribute vec2 a_curr;
attribute vec2 a_next;
attribute float a_side;
attribute float a_arcLen;   // cumulative pixel distance along polyline
uniform vec4 u_viewport;
uniform vec2 u_resolution;
uniform vec4 u_padding;
uniform float u_width;       // half-width in pixels (includes outline)
varying float v_edge;
varying float v_arc;

vec2 toPixel(vec2 d) {
  float plotW = u_resolution.x - u_padding.w - u_padding.y;
  float plotH = u_resolution.y - u_padding.x - u_padding.z;
  float nx = (d.x - u_viewport.x) / (u_viewport.y - u_viewport.x);
  float ny = (d.y - u_viewport.z) / (u_viewport.w - u_viewport.z);
  return vec2(u_padding.w + nx * plotW, u_padding.z + ny * plotH);
}

void main() {
  vec2 pPx = toPixel(a_prev);
  vec2 cPx = toPixel(a_curr);
  vec2 nPx = toPixel(a_next);

  vec2 d1 = cPx - pPx;
  vec2 d2 = nPx - cPx;
  if (dot(d1, d1) < 0.001) d1 = d2;
  if (dot(d2, d2) < 0.001) d2 = d1;
  d1 = normalize(d1);
  d2 = normalize(d2);

  vec2 n1 = vec2(-d1.y, d1.x);
  vec2 n2 = vec2(-d2.y, d2.x);
  vec2 miter = normalize(n1 + n2);
  float miterLen = 1.0 / max(dot(miter, n1), 0.25);
  miterLen = min(miterLen, 2.5);

  vec2 pos = cPx + miter * a_side * u_width * miterLen;

  float cx = (pos.x / u_resolution.x) * 2.0 - 1.0;
  float cy = (pos.y / u_resolution.y) * 2.0 - 1.0;
  gl_Position = vec4(cx, cy, 0.0, 1.0);
  v_edge = a_side;
  v_arc = a_arcLen;
}
`;

/** Double-stroke thick line fragment shader — outline + fill + dash */
export const OUTLINE_THICK_FRAG = `
precision mediump float;
uniform vec4 u_color;        // fill color
uniform vec4 u_outlineColor; // outline/border color
uniform float u_outlineEdge; // normalized edge where outline starts (e.g. 0.55)
// Dash uniforms: dashOn + dashOff = total period. 0 = solid.
uniform float u_dashOn;
uniform float u_dashOff;
varying float v_edge;
varying float v_arc;

void main() {
  // Dash pattern
  float total = u_dashOn + u_dashOff;
  if (total > 0.0) {
    float t = mod(v_arc, total);
    if (t > u_dashOn) discard;
  }

  float d = abs(v_edge);
  // Outer AA edge
  float outerAlpha = smoothstep(1.0, 0.85, d);
  if (outerAlpha < 0.001) discard;

  // Determine if we are in outline zone or fill zone
  float fillAlpha = smoothstep(u_outlineEdge + 0.1, u_outlineEdge, d);

  vec3 col = mix(u_outlineColor.rgb, u_color.rgb, fillAlpha);
  float a = mix(u_outlineColor.a, u_color.a, fillAlpha) * outerAlpha;
  gl_FragColor = vec4(col, a);
}
`;

/** SDF dot vertex shader — point sprites for lollipop heads */
export const DOT_VERT = `
attribute vec3 a_posLum;     // x, y (data-space), luminance (0-1)
uniform vec4 u_viewport;
uniform vec2 u_resolution;
uniform vec4 u_padding;
uniform float u_dotSize;     // gl_PointSize in pixels
varying float v_lum;

void main() {
  float plotW = u_resolution.x - u_padding.w - u_padding.y;
  float plotH = u_resolution.y - u_padding.x - u_padding.z;

  float nx = (a_posLum.x - u_viewport.x) / (u_viewport.y - u_viewport.x);
  float ny = (a_posLum.y - u_viewport.z) / (u_viewport.w - u_viewport.z);

  float px = u_padding.w + nx * plotW;
  float py = u_padding.z + ny * plotH;

  float cx = (px / u_resolution.x) * 2.0 - 1.0;
  float cy = (py / u_resolution.y) * 2.0 - 1.0;

  gl_Position = vec4(cx, cy, 0.0, 1.0);
  gl_PointSize = u_dotSize;
  v_lum = a_posLum.z;
}
`;

/** SDF dot fragment shader — circle/square/diamond with outline */
export const DOT_FRAG = `
precision mediump float;
uniform vec4 u_color;         // fill color
uniform vec4 u_outlineColor;  // outline color
uniform float u_outlineWidth; // outline width as fraction of radius (0-1)
uniform int u_shape;          // 0=circle, 1=square, 2=diamond
varying float v_lum;

void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0; // -1 to 1
  float dist;

  if (u_shape == 1) {
    // Square SDF
    vec2 q = abs(p);
    dist = max(q.x, q.y);
  } else if (u_shape == 2) {
    // Diamond SDF
    dist = abs(p.x) + abs(p.y);
  } else {
    // Circle SDF
    dist = length(p);
  }

  float outerEdge = 1.0;
  float outerAA = smoothstep(outerEdge, outerEdge - 0.08, dist);
  if (outerAA < 0.001) discard;

  float innerEdge = 1.0 - u_outlineWidth;
  float innerAA = smoothstep(innerEdge + 0.06, innerEdge - 0.06, dist);

  // Apply luminance to fill brightness
  vec3 fillCol = u_color.rgb * v_lum;
  vec3 col = mix(u_outlineColor.rgb, fillCol, innerAA);
  float a = mix(u_outlineColor.a, u_color.a, innerAA) * outerAA;

  gl_FragColor = vec4(col, a);
}
`;

/** Hatched area fill fragment shader — diagonal stripes instead of gradient */
export const HATCH_FRAG = `
precision mediump float;
uniform vec4 u_color;
uniform float u_spacing;   // stripe spacing in pixels (e.g. 6.0)
uniform float u_lineWidth; // stripe width in pixels (e.g. 1.5)
varying float v_alpha;

void main() {
  // Diagonal stripes: use (x + y) in screen space
  float coord = gl_FragCoord.x + gl_FragCoord.y;
  float stripe = mod(coord, u_spacing);
  float mask = smoothstep(u_lineWidth + 0.5, u_lineWidth, stripe);

  float a = u_color.a * v_alpha * mask;
  if (a < 0.01) discard;
  gl_FragColor = vec4(u_color.rgb, a);
}
`;

/** Flow node vertex shader — SDF circle nodes with dual-tone fill/hollow */
export const FLOW_NODE_VERT = `
attribute vec2 a_position;   // center in pixel-space
attribute float a_size;      // diameter in pixels
attribute float a_hollow;    // 0 = filled, 1 = hollow (drop-off dead-end)
uniform vec2 u_resolution;
varying float v_hollow;

void main() {
  float cx = (a_position.x / u_resolution.x) * 2.0 - 1.0;
  float cy = (a_position.y / u_resolution.y) * 2.0 - 1.0;
  gl_Position = vec4(cx, cy, 0.0, 1.0);
  gl_PointSize = a_size;
  v_hollow = a_hollow;
}
`;

/** Flow node fragment shader — SDF circle with dual-tone stroke, hollow for drop-offs */
export const FLOW_NODE_FRAG = `
precision mediump float;
uniform vec4 u_fillColor;
uniform vec4 u_strokeColor;
varying float v_hollow;

void main() {
  vec2 uv = gl_PointCoord;
  float dist = length(uv - vec2(0.5));
  float r = 0.5;
  float aa = 0.02;
  float sw = 0.07;

  float outer = smoothstep(r, r - aa, dist);
  float inner = smoothstep(r - sw, r - sw - aa, dist);

  // Filled: full disc with colored stroke ring
  // Hollow: only the stroke ring
  float fillMask = outer;
  float hollowMask = outer * (1.0 - inner);
  float mask = mix(fillMask, hollowMask, v_hollow);

  vec3 fillCol = mix(u_strokeColor.rgb, u_fillColor.rgb, inner);
  vec3 col = mix(fillCol, u_strokeColor.rgb, v_hollow);

  if (mask < 0.01) discard;
  gl_FragColor = vec4(col, mask);
}
`;

/** Flow path vertex shader — positions quad vertices for flow links */
export const FLOW_VERT = `
attribute vec2 a_position;   // pixel-space quad corner
attribute vec2 a_uv;         // UV for marching pattern (u = along path, v = across)
attribute float a_speed;     // animation speed for this link
attribute float a_alpha;     // opacity (ghost paths vs hot paths)
uniform vec2 u_resolution;
varying vec2 v_uv;
varying float v_speed;
varying float v_alpha;

void main() {
  float cx = (a_position.x / u_resolution.x) * 2.0 - 1.0;
  float cy = (a_position.y / u_resolution.y) * 2.0 - 1.0;
  gl_Position = vec4(cx, cy, 0.0, 1.0);
  v_uv = a_uv;
  v_speed = a_speed;
  v_alpha = a_alpha;
}
`;

/** Flow path fragment shader — star-trail animated blocks with trailing fade */
export const FLOW_FRAG = `
precision mediump float;
uniform vec4 u_color;
uniform vec4 u_outlineColor;
uniform float u_time;
uniform float u_density;     // dash cycles along path length

varying vec2 v_uv;
varying float v_speed;
varying float v_alpha;

void main() {
  // Cross-section: soft rounded fade at path edges
  float edgeDist = abs(v_uv.y - 0.5) * 2.0;
  float edgeAlpha = smoothstep(1.0, 0.65, edgeDist);

  // Star-trail blocks — elongated rectangles with trailing luminance fade
  float block = 1.0;
  if (v_speed > 0.001) {
    float cellPos = fract(v_uv.x * u_density - u_time * v_speed);
    // Block occupies 0.05..0.75 of cell — elongated shape
    float headEdge = smoothstep(0.78, 0.72, cellPos);
    float tailEdge = smoothstep(0.03, 0.10, cellPos);
    block = headEdge * tailEdge;
    // Trailing fade: bright at head, dim at tail (star-trail effect)
    float trail = smoothstep(0.05, 0.75, cellPos);
    block *= mix(0.15, 1.0, trail * trail);
  }

  float a = edgeAlpha * block * v_alpha;
  if (a < 0.01) discard;
  gl_FragColor = vec4(u_color.rgb, a);
}
`;

/** Photonic fiber fragment shader — traveling photon pulses with gaussian glow */
export const FIBER_FRAG = `
precision mediump float;
uniform vec4 u_color;
uniform float u_time;
uniform float u_density;
uniform float u_glowFalloff;  // glow tightness (higher = tighter core, default ~12)

varying vec2 v_uv;
varying float v_speed;
varying float v_alpha;

void main() {
  // Cross-section: distance from center (0=center, 1=edge)
  float d = abs(v_uv.y - 0.5) * 2.0;

  // Razor-sharp core — steep falloff, no bloom
  float coreGlow = exp(-u_glowFalloff * d * d);
  // Hard edge cutoff — kills anything past 55% of strip width
  coreGlow *= smoothstep(1.0, 0.55, d);

  // Traveling photon pulse — compact bright packet
  float cell = fract(v_uv.x * u_density - u_time * v_speed);
  float pulse = smoothstep(0.0, 0.08, cell) * exp(-8.0 * (1.0 - cell));

  // Secondary dimmer pulse
  float cell2 = fract(v_uv.x * u_density - u_time * v_speed + 0.5);
  float pulse2 = smoothstep(0.0, 0.08, cell2) * exp(-10.0 * (1.0 - cell2)) * 0.3;

  float peakPulse = max(pulse, pulse2);

  // Crisp continuous core + pulse brightens core only (no width expansion)
  float base = 0.25;
  float brightness = base + peakPulse * 0.75;

  float a = brightness * coreGlow * v_alpha;
  if (a < 0.004) discard;
  gl_FragColor = vec4(u_color.rgb, a);
}
`;

/** Photonic fiber node fragment shader — radial glow point */
export const FIBER_NODE_FRAG = `
precision mediump float;
uniform vec4 u_fillColor;
varying float v_hollow;

void main() {
  float dist = length(gl_PointCoord - vec2(0.5)) * 2.0;
  // Bright core + soft radial halo
  float core = exp(-10.0 * dist * dist);
  float halo = exp(-2.5 * dist * dist) * 0.3;
  float intensity = core + halo;
  // Subtle ring at ~0.4 radius
  float ring = smoothstep(0.42, 0.38, dist) - smoothstep(0.38, 0.34, dist);
  intensity += ring * 0.15;
  float a = intensity * u_fillColor.a;
  if (a < 0.005) discard;
  gl_FragColor = vec4(u_fillColor.rgb, a);
}
`;

/** Sankey band fragment shader — soft-edge filled region for classic Sankey */
export const SANKEY_FRAG = `
precision mediump float;
uniform vec4 u_color;
varying vec2 v_uv;
varying float v_speed;
varying float v_alpha;

void main() {
  float d = abs(v_uv.y - 0.5) * 2.0;
  // Soft feathered edge — just enough to prevent jaggies
  float edge = smoothstep(1.0, 0.82, d);
  float a = edge * v_alpha * u_color.a;
  if (a < 0.004) discard;
  gl_FragColor = vec4(u_color.rgb, a);
}
`;

/** Bullet graph vertex shader — positions a full-screen quad with UV */
export const BULLET_VERT = `
attribute vec2 a_position; // pixel-space quad corners
attribute vec2 a_uv;       // 0..1 UV coordinates
uniform vec2 u_resolution;
varying vec2 v_uv;
void main() {
  vec2 clip = (a_position / u_resolution) * 2.0 - 1.0;
  clip.y = -clip.y;
  gl_Position = vec4(clip, 0.0, 1.0);
  v_uv = a_uv;
}
`;

/** Bullet graph fragment shader — ranges, actual bar, target marker, ticks */
export const BULLET_FRAG = `
precision mediump float;
uniform vec3 u_ranges;         // 3 range thresholds (0-1), ascending
uniform vec3 u_rangeLum;       // luminance for each range band
uniform float u_actual;        // actual value (0-1)
uniform float u_target;        // target marker position (0-1)
uniform float u_barHeight;     // actual bar half-height (fraction of quad, e.g. 0.12)
uniform float u_targetHeight;  // target marker half-height (fraction, e.g. 0.3)
uniform float u_targetWidth;   // target marker half-width in UV (e.g. 0.005)
uniform float u_barLum;        // luminance of the actual bar (e.g. 1.0)
uniform float u_targetLum;     // luminance of target marker (e.g. 1.0)
uniform float u_tickHeight;    // tick mark height in UV fraction (e.g. 0.04)
uniform float u_bgLum;         // background luminance behind all ranges
varying vec2 v_uv;

void main() {
  float x = v_uv.x;
  float y = v_uv.y;
  float cy = 0.5; // center Y

  // 1. Background ranges — three luminance bands
  float lum = u_bgLum;
  if (x < u_ranges.x) lum = u_rangeLum.z; // poor = darkest
  else if (x < u_ranges.y) lum = u_rangeLum.y; // satisfactory = medium
  else if (x < u_ranges.z) lum = u_rangeLum.x; // good = lightest

  // 2. Actual value bar — centered horizontal strip
  if (x < u_actual && abs(y - cy) < u_barHeight) {
    lum = u_barLum;
  }

  // 3. Target marker — thin perpendicular stroke with 1px drop shadow
  float dx = abs(x - u_target);
  float dy = abs(y - cy);
  // Shadow (slightly offset, darker)
  float shadowDx = abs(x - u_target - 0.003);
  if (shadowDx < u_targetWidth * 1.2 && dy < u_targetHeight && dx > u_targetWidth * 0.5) {
    lum = mix(lum, 0.0, 0.4);
  }
  // Main target stroke
  if (dx < u_targetWidth && dy < u_targetHeight) {
    lum = u_targetLum;
  }

  // 4. Tick marks at bottom — 3 evenly spaced
  float tickY = 1.0 - u_tickHeight;
  if (y > tickY) {
    for (int i = 1; i <= 3; i++) {
      float tickX = float(i) * 0.25;
      if (abs(x - tickX) < 0.002) {
        lum = u_targetLum * 0.6;
      }
    }
  }

  gl_FragColor = vec4(vec3(lum), 1.0);
}
`;

/** Box plot fragment shader — whiskers, box, median line via single quad */
export const BOXPLOT_FRAG = `
precision mediump float;
uniform float u_min;         // min whisker (0-1)
uniform float u_q1;          // first quartile (0-1)
uniform float u_median;      // median (0-1)
uniform float u_q3;          // third quartile (0-1)
uniform float u_max;         // max whisker (0-1)
uniform float u_boxLum;      // box fill luminance
uniform float u_medianLum;   // median line luminance
uniform float u_whiskerLum;  // whisker line luminance
uniform float u_bgLum;       // background luminance
varying vec2 v_uv;

void main() {
  float x = v_uv.x;
  float y = v_uv.y;
  float cy = 0.5;
  float lum = u_bgLum;

  // 1. Whisker lines (thin horizontal at center)
  float whiskerH = 0.03;
  if (abs(y - cy) < whiskerH && x >= u_min && x <= u_max) {
    lum = u_whiskerLum;
  }

  // 2. Whisker caps (vertical end marks)
  float capH = 0.15;
  float capW = 0.004;
  if (abs(y - cy) < capH) {
    if (abs(x - u_min) < capW || abs(x - u_max) < capW) {
      lum = u_whiskerLum;
    }
  }

  // 3. Box (IQR region)
  float boxH = 0.22;
  if (x >= u_q1 && x <= u_q3 && abs(y - cy) < boxH) {
    lum = u_boxLum;
    // Box outline
    float edge = 0.003;
    if (abs(x - u_q1) < edge || abs(x - u_q3) < edge ||
        abs(abs(y - cy) - boxH) < 0.02) {
      lum = u_whiskerLum;
    }
  }

  // 4. Median line (high contrast vertical stroke)
  float medW = 0.004;
  float medH = 0.24;
  if (abs(x - u_median) < medW && abs(y - cy) < medH) {
    lum = u_medianLum;
  }

  gl_FragColor = vec4(vec3(lum), 1.0);
}
`;

/** Halftone heatmap vertex shader — positions point sprites on a grid */
export const HALFTONE_VERT = `
attribute vec3 a_cellData;   // col, row, value (0-1)
uniform vec2 u_gridSize;     // cols, rows
uniform vec2 u_resolution;   // canvas size in pixels
uniform vec4 u_padding;      // top, right, bottom, left (pixels)
uniform float u_cellSize;    // cell size in pixels
varying float v_value;

void main() {
  float plotW = u_resolution.x - u_padding.w - u_padding.y;
  float plotH = u_resolution.y - u_padding.x - u_padding.z;

  // Cell center in pixel space
  float cx = u_padding.w + (a_cellData.x + 0.5) / u_gridSize.x * plotW;
  float cy = u_padding.z + (a_cellData.y + 0.5) / u_gridSize.y * plotH;

  // To clip space
  float clipX = (cx / u_resolution.x) * 2.0 - 1.0;
  float clipY = (cy / u_resolution.y) * 2.0 - 1.0;

  gl_Position = vec4(clipX, clipY, 0.0, 1.0);
  gl_PointSize = u_cellSize;
  v_value = a_cellData.z;
}
`;

/** Halftone heatmap fragment shader — SDF circle with halo outline */
export const HALFTONE_FRAG = `
precision mediump float;
uniform vec4 u_color;         // dot fill color
uniform vec4 u_outlineColor;  // halo/outline color
uniform float u_outlineWidth; // outline as fraction of 0.5 (e.g. 0.06)
uniform float u_edgeSoftness; // smoothstep width for AA glow (e.g. 0.04)
uniform float u_minRadius;    // min radius fraction (e.g. 0.05)
uniform float u_maxRadius;    // max radius fraction (e.g. 0.48)
varying float v_value;

void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;  // -1 to 1
  float dist = length(p);

  // Data-driven radius
  float radius = mix(u_minRadius, u_maxRadius, v_value) * 2.0; // scale to -1..1 space

  // Outer edge (with AA glow)
  float outerAlpha = smoothstep(radius + u_edgeSoftness, radius - u_edgeSoftness, dist);
  if (outerAlpha < 0.001) discard;

  // Inner edge (outline zone)
  float innerRadius = radius - u_outlineWidth * 2.0;
  float innerAlpha = smoothstep(innerRadius + u_edgeSoftness, innerRadius - u_edgeSoftness, dist);

  // Blend outline → fill
  vec3 col = mix(u_outlineColor.rgb, u_color.rgb, innerAlpha);
  float a = mix(u_outlineColor.a, u_color.a, innerAlpha) * outerAlpha;

  gl_FragColor = vec4(col, a);
}
`;
