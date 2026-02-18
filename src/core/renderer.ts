import type { ProgramInfo } from '../types';

/** Compile a shader from source */
function compileShader(gl: WebGLRenderingContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type)!;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(`Shader compile error: ${info}`);
  }
  return shader;
}

/** Create a WebGL program from vertex + fragment source */
export function createProgram(
  gl: WebGLRenderingContext,
  vertSrc: string,
  fragSrc: string,
  attribNames: string[],
  uniformNames: string[],
): ProgramInfo {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vertSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fragSrc);
  const program = gl.createProgram()!;
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);

  // Bind attribute locations BEFORE linking to guarantee deterministic locations
  for (let i = 0; i < attribNames.length; i++) {
    gl.bindAttribLocation(program, i, attribNames[i]);
  }

  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const info = gl.getProgramInfoLog(program);
    gl.deleteProgram(program);
    throw new Error(`Program link error: ${info}`);
  }
  // Clean up shaders (linked into program)
  gl.deleteShader(vs);
  gl.deleteShader(fs);

  const attribs: Record<string, number> = {};
  for (let i = 0; i < attribNames.length; i++) {
    attribs[attribNames[i]] = i;
  }
  const uniforms: Record<string, WebGLUniformLocation> = {};
  for (const name of uniformNames) {
    uniforms[name] = gl.getUniformLocation(program, name)!;
  }
  return { program, attribs, uniforms };
}

/** Create a WebGL context from a canvas */
export function createGLContext(canvas: HTMLCanvasElement): WebGLRenderingContext {
  const gl = canvas.getContext('webgl', {
    antialias: true,
    alpha: true,
    premultipliedAlpha: false,
    preserveDrawingBuffer: false,
  });
  if (!gl) throw new Error('WebGL not supported');
  gl.enable(gl.BLEND);
  gl.blendFuncSeparate(
    gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA,  // color: standard alpha blend
    gl.ONE, gl.ONE_MINUS_SRC_ALPHA,         // alpha: accumulate correctly for transparent canvases
  );
  return gl;
}

/** Create a buffer and optionally upload data */
export function createBuffer(
  gl: WebGLRenderingContext,
  data?: Float32Array,
  usage: number = gl.DYNAMIC_DRAW,
): WebGLBuffer {
  const buf = gl.createBuffer()!;
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  if (data) {
    gl.bufferData(gl.ARRAY_BUFFER, data, usage);
  }
  return buf;
}

/** Upload new data to an existing buffer */
export function updateBuffer(
  gl: WebGLRenderingContext,
  buf: WebGLBuffer,
  data: Float32Array,
  usage: number = gl.DYNAMIC_DRAW,
): void {
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, data, usage);
}

/** Set standard viewport+resolution+padding uniforms on a program */
export function setVPR(
  gl: WebGLRenderingContext,
  prog: { uniforms: Record<string, WebGLUniformLocation> },
  vp: [number, number, number, number],
  w: number, h: number,
  pad: [number, number, number, number],
): void {
  gl.uniform4f(prog.uniforms.u_viewport, vp[0], vp[1], vp[2], vp[3]);
  gl.uniform2f(prog.uniforms.u_resolution, w, h);
  gl.uniform4f(prog.uniforms.u_padding, pad[0], pad[1], pad[2], pad[3]);
}

/** Bind buffer, enable attrib, set pointer, draw, disable — single-attrib shortcut */
export function drawBuf(
  gl: WebGLRenderingContext,
  buf: WebGLBuffer,
  attrib: number,
  size: number,
  count: number,
  mode: number,
  stride?: number,
  offset?: number,
): void {
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.enableVertexAttribArray(attrib);
  gl.vertexAttribPointer(attrib, size, gl.FLOAT, false, stride ?? 0, offset ?? 0);
  gl.drawArrays(mode, 0, count);
  gl.disableVertexAttribArray(attrib);
}

/** Multi-attrib draw: bind buffer, enable/set multiple attribs, draw, disable */
export function drawMulti(
  gl: WebGLRenderingContext,
  buf: WebGLBuffer,
  attribs: [number, number, number][], // [location, size, offset][]
  stride: number,
  count: number,
  mode: number,
): void {
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  for (const [loc, sz, off] of attribs) {
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, sz, gl.FLOAT, false, stride, off);
  }
  gl.drawArrays(mode, 0, count);
  for (const [loc] of attribs) gl.disableVertexAttribArray(loc);
}

/** Common chart DOM setup: resolve container, create wrapper + sized canvas + GL context */
export function initChart(options: { container: string | HTMLElement; pixelRatio?: number; width?: number; height?: number }) {
  const container = typeof options.container === 'string'
    ? document.querySelector<HTMLElement>(options.container)! : options.container;
  if (!container) throw new Error('Aerostat Charts: container not found');
  const wrapper = document.createElement('div');
  wrapper.style.cssText = 'position:relative;overflow:hidden;';
  container.appendChild(wrapper);
  const dpr = options.pixelRatio ?? window.devicePixelRatio ?? 1;
  const cssW = options.width ?? container.clientWidth ?? 800;
  const cssH = options.height ?? container.clientHeight ?? 400;
  wrapper.style.width = `${cssW}px`;
  wrapper.style.height = `${cssH}px`;
  const glCanvas = document.createElement('canvas');
  glCanvas.width = cssW * dpr;
  glCanvas.height = cssH * dpr;
  glCanvas.style.cssText = `position:absolute;top:0;left:0;width:${cssW}px;height:${cssH}px;`;
  wrapper.appendChild(glCanvas);
  const gl = createGLContext(glCanvas);
  return { container, wrapper, dpr, cssW, cssH, glCanvas, gl };
}

/** Parse a CSS color string to RGBA 0-1 array */
export function parseColor(color: string): [number, number, number, number] {
  if (color.startsWith('#')) {
    const hex = color.slice(1);
    if (hex.length === 3) {
      const r = parseInt(hex[0] + hex[0], 16) / 255;
      const g = parseInt(hex[1] + hex[1], 16) / 255;
      const b = parseInt(hex[2] + hex[2], 16) / 255;
      return [r, g, b, 1];
    }
    const r = parseInt(hex.slice(0, 2), 16) / 255;
    const g = parseInt(hex.slice(2, 4), 16) / 255;
    const b = parseInt(hex.slice(4, 6), 16) / 255;
    const a = hex.length === 8 ? parseInt(hex.slice(6, 8), 16) / 255 : 1;
    return [r, g, b, a];
  }
  if (color.startsWith('rgba')) {
    const m = color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
    if (m) {
      return [+m[1] / 255, +m[2] / 255, +m[3] / 255, m[4] !== undefined ? +m[4] : 1];
    }
  }
  if (color.startsWith('rgb')) {
    const m = color.match(/rgb\((\d+),\s*(\d+),\s*(\d+)\)/);
    if (m) {
      return [+m[1] / 255, +m[2] / 255, +m[3] / 255, 1];
    }
  }
  return [1, 1, 1, 1];
}
