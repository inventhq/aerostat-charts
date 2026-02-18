// Core primitives sub-path export — aerostat-charts/core
// Exposes the low-level WebGL building blocks for creating custom chart types.

// Renderer primitives
export {
  createProgram,
  createGLContext,
  createBuffer,
  updateBuffer,
  setVPR,
  drawBuf,
  drawMulti,
  initChart,
  parseColor,
} from './core/renderer';

// Theme resolution
export { resolveTheme } from './core/theme';

// Constants & spring presets
export { DEFAULT_PADDING, MAX_DOWNSAMPLE_POINTS, SPRING_PRESETS } from './core/constants';

// Viewport-aware downsampling
export { viewportDownsample } from './core/downsample';

// Shader sources — compose your own programs from these building blocks
export {
  GRID_VERT,
  GRID_FRAG,
  FILL_VERT,
  FILL_FRAG,
  DOT_VERT,
  DOT_FRAG,
  HATCH_FRAG,
  FLOW_VERT,
  FLOW_FRAG,
  FLOW_NODE_VERT,
  FLOW_NODE_FRAG,
  FIBER_FRAG,
  FIBER_NODE_FRAG,
  SANKEY_FRAG,
  BULLET_VERT,
  BULLET_FRAG,
  BOXPLOT_FRAG,
  HALFTONE_VERT,
  HALFTONE_FRAG,
} from './core/shaders';

// XY chart base — plugin architecture for custom XY chart types
export { createXYChart } from './charts/xybase';
export type { XYHooks, XYBufCtx } from './charts/xybase';

// Types needed for custom chart development
export type {
  ProgramInfo,
  ChartOptions,
  ChartController,
  SeriesData,
  Viewport,
  DataPoint,
  ResolvedTheme,
  ResolvedPadding,
  ResolvedSeries,
  Padding,
  SpringOpts,
  AxesOptions,
  AxisConfig,
  TooltipOptions,
} from './types';
