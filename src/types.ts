/** Chart configuration passed to createChart() */
export interface ChartOptions {
  /** Container element or CSS selector */
  container: HTMLElement | string;
  /** Initial data series */
  data?: SeriesData[];
  /** Chart width (default: container width) */
  width?: number;
  /** Chart height (default: container height) */
  height?: number;
  /** Padding inside the chart area */
  padding?: Padding;
  /** Line rendering options */
  line?: LineOptions;
  /** Bar rendering options */
  bar?: BarOptions;
  /** Axis configuration */
  axes?: AxesOptions;
  /** Tooltip configuration */
  tooltip?: TooltipOptions;
  /** Spring preset for data transitions */
  transitionPreset?: 'snappy' | 'bouncy' | 'smooth' | 'heavy';
  /** Spring preset for viewport (pan/zoom) */
  viewportPreset?: 'snappy' | 'bouncy' | 'smooth' | 'heavy';
  /** Custom spring config for data transitions */
  transitionSpring?: SpringOpts;
  /** Custom spring config for viewport */
  viewportSpring?: SpringOpts;
  /** Device pixel ratio (default: window.devicePixelRatio) */
  pixelRatio?: number;
  /** Background color (default: theme-derived) */
  backgroundColor?: string;
  /** Enable zoom/pan interaction (default: false) */
  interactive?: boolean;
  /** Theme preset (default: 'dark') */
  theme?: 'dark' | 'light' | 'spatial';
  /** Initial viewport bounds — set to show a specific X/Y range on first render */
  initialViewport?: Partial<Viewport>;
  /** Streaming window width in X-axis units (e.g. 60 for 60 seconds). Controls how much data is visible during appendData(). If unset, uses the current viewport width. */
  streamingWindow?: number;
  /** Auto-scale Y axis during streaming (default: true). Set false to lock Y range. */
  streamingAutoScaleY?: boolean;
  /** Lollipop rendering options */
  lollipop?: LollipopOptions;
  /** Step-line chart rendering options */
  step?: StepOptions;
  /** Heatmap rendering options */
  heatmap?: HeatmapOptions;
  /** Ray chart rendering options */
  ray?: RayOptions;
  /** Bullet graph rendering options */
  bullet?: BulletOptions;
  /** Scatter plot rendering options */
  scatter?: ScatterOptions;
  /** Area chart rendering options */
  area?: AreaOptions;
  /** Sparkline rendering options */
  sparkline?: SparklineOptions;
  /** Box plot rendering options */
  boxplot?: BoxPlotOptions;
  /** Photonic fiber chart rendering options */
  fiber?: FiberOptions;
}

export interface SpringOpts {
  stiffness?: number;
  damping?: number;
  mass?: number;
}

export interface Padding {
  top?: number;
  right?: number;
  bottom?: number;
  left?: number;
}

export interface ResolvedPadding {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface LineOptions {
  /** Line width in pixels (default: 2) */
  width?: number;
  /** Line color as hex or rgba (default: '#3b82f6') */
  color?: string;
  /** Enable anti-aliasing (default: true) */
  antialias?: boolean;
}

export interface BarOptions {
  /** Bar color as hex or rgba (default: '#3b82f6') */
  color?: string;
  /** Bar width as fraction of available space, 0-1 (default: 0.8) */
  widthRatio?: number;
  /** Gradient alpha at the top of each bar (default: 0.9) */
  topAlpha?: number;
  /** Gradient alpha at the bottom of each bar (default: 0.3) */
  bottomAlpha?: number;
  /** Border/outline color (default: same as color) */
  borderColor?: string;
  /** Border width in pixels (default: 0, no border) */
  borderWidth?: number;
  /** Corner radius in CSS pixels for rounded bars (default: 6) */
  cornerRadius?: number;
}

export interface LollipopOptions {
  /** Stem color (default: theme fg) */
  stemColor?: string;
  /** Stem width in pixels (default: 1.5) */
  stemWidth?: number;
  /** Dot radius in pixels (default: 5) */
  dotRadius?: number;
  /** Dot shape: 'circle' | 'square' | 'diamond' (default: 'circle') */
  dotShape?: 'circle' | 'square' | 'diamond';
  /** Dot outline width in pixels (default: 1.5) */
  dotOutline?: number;
  /** Use luminance to encode magnitude (brighter = higher value) (default: true) */
  luminanceMagnitude?: boolean;
}

export interface StepOptions {
  /** Line color (default: theme fg) */
  color?: string;
  /** Line width in pixels (default: 2.5) */
  lineWidth?: number;
  /** Enable ghost hatch fill under the step line (default: true) */
  ghostFill?: boolean;
  /** Hatch stripe spacing in pixels (default: 6) */
  hatchSpacing?: number;
  /** Hatch stripe width in pixels (default: 1.5) */
  hatchWidth?: number;
  /** Outline color for double-stroke (default: theme outline) */
  outlineColor?: string;
}

export interface RayOptions {
  /** Ray color (default: theme fg) */
  color?: string;
  /** Ray line width in pixels (default: 2.5) */
  lineWidth?: number;
  /** Inner radius as fraction of chart radius — 0 for full rays, >0 for donut (default: 0.08) */
  innerRadius?: number;
  /** Show concentric ghost rings at 25/50/75/100% (default: true) */
  ghostRings?: boolean;
  /** Number of ghost rings (default: 4) */
  ringCount?: number;
  /** Ghost ring color (default: theme fgDim) */
  ringColor?: string;
  /** Show category labels around the perimeter (default: true) */
  showLabels?: boolean;
}

/** Data point for ray chart — one ray per entry */
export interface RayData {
  /** Label for this ray/category */
  label?: string;
  /** Value (0–1 normalized, where 1 = full radius) */
  value: number;
}

/** Ray chart controller */
export interface RayController {
  /** Replace all ray data */
  setData(data: RayData[]): void;
  /** Resize chart */
  resize(width: number, height: number): void;
  /** Destroy chart and free resources */
  destroy(): void;
  /** Get canvas element */
  getCanvas(): HTMLCanvasElement;
}

export interface FlowOptions {
  /** Path color (default: theme fg) */
  color?: string;
  /** Outline color for double-stroke paths (default: theme outline) */
  outlineColor?: string;
  /** Dash density — number of dash cycles along path length (default: 8) */
  dashDensity?: number;
  /** Default animation speed multiplier (default: 1) */
  speed?: number;
  /** Node outline width in pixels (default: 2) */
  nodeStroke?: number;
  /** Minimum path width in pixels (default: 2) */
  minPathWidth?: number;
  /** Maximum path width in pixels (default: 30) */
  maxPathWidth?: number;
  /** Ghost path opacity for low-value flows (default: 0.15) */
  ghostOpacity?: number;
}

/** A node in the flow chart */
export interface FlowNode {
  /** Unique identifier */
  id: string;
  /** Display label */
  label?: string;
  /** Stage column (0, 1, 2, …). Nodes in the same stage are stacked vertically. */
  stage: number;
  /** Mark as a drop-off / churn node — renders as hollow circle with gravity-curve paths */
  dropoff?: boolean;
}

/** A link (flow) between two nodes */
export interface FlowLink {
  /** Source node id */
  source: string;
  /** Target node id */
  target: string;
  /** Flow volume (determines path width). Normalized internally. */
  value: number;
  /** Animation speed multiplier (default: 1). Higher = faster marching. 0 = static solid. */
  speed?: number;
}

/** Data for the flow chart */
export interface FlowData {
  nodes: FlowNode[];
  links: FlowLink[];
}

/** Flow chart controller */
export interface FlowController {
  /** Replace flow data */
  setData(data: FlowData): void;
  /** Resize chart */
  resize(width: number, height: number): void;
  /** Destroy chart and free resources */
  destroy(): void;
  /** Get canvas element */
  getCanvas(): HTMLCanvasElement;
}

export interface HeatmapOptions {
  /** Dot color (default: theme fg) */
  color?: string;
  /** Outline/halo color for background agnosticism (default: theme outline) */
  outlineColor?: string;
  /** Outline width as fraction of dot radius, 0-1 (default: 0.12) */
  outlineWidth?: number;
  /** Smoothstep edge softness for anti-aliasing glow (default: 0.04). Increase for VR. */
  edgeSoftness?: number;
  /** Minimum dot radius as fraction of cell (default: 0.05). Prevents invisible cells. */
  minRadius?: number;
  /** Maximum dot radius as fraction of cell (default: 0.48). Prevents overlap. */
  maxRadius?: number;
  /** Show axis labels (default: false) */
  showAxes?: boolean;
  /** X-axis label formatter */
  xFormat?: (col: number) => string;
  /** Y-axis label formatter */
  yFormat?: (row: number) => string;
}

/** 2D grid data for heatmap. Values should be normalized 0–1. */
export interface HeatmapData {
  /** Number of columns */
  cols: number;
  /** Number of rows */
  rows: number;
  /** Flat array of values in row-major order (length = cols * rows). Each value 0–1. */
  values: Float32Array | number[];
}

/** Heatmap chart controller */
export interface HeatmapController {
  /** Replace heatmap data */
  setData(data: HeatmapData): void;
  /** Update a single cell */
  setCell(col: number, row: number, value: number): void;
  /** Resize chart */
  resize(width: number, height: number): void;
  /** Destroy chart and free resources */
  destroy(): void;
  /** Get canvas element */
  getCanvas(): HTMLCanvasElement;
}

/** Dash pattern preset for multi-series differentiation */
export type DashPattern = 'solid' | 'dash' | 'dot' | 'dash-dot';

/** Resolved theme colors for internal use */
export interface ResolvedTheme {
  /** Primary data color [r,g,b,a] 0-1 */
  fg: [number, number, number, number];
  /** Dimmed/secondary data color */
  fgDim: [number, number, number, number];
  /** Grid line color */
  grid: [number, number, number, number];
  /** Background color */
  bg: [number, number, number, number];
  /** Outline color for double-stroke (contrasting) */
  outline: [number, number, number, number];
  /** CSS label color string */
  labelColor: string;
  /** CSS grid color string */
  gridColor: string;
}

export interface AxesOptions {
  x?: AxisConfig;
  y?: AxisConfig;
  /** Grid line color (default: 'rgba(255,255,255,0.06)') */
  gridColor?: string;
  /** Axis label color (default: 'rgba(255,255,255,0.5)') */
  labelColor?: string;
  /** Font (default: '11px monospace') */
  font?: string;
}

export interface AxisConfig {
  /** Show this axis (default: true) */
  show?: boolean;
  /** Label formatter */
  format?: (value: number) => string;
  /** Approximate number of ticks (default: ~6) */
  ticks?: number;
}

export interface TooltipOptions {
  /** Enable tooltip (default: true) */
  enabled?: boolean;
  /** Spring stiffness for tooltip lag (default: 300) */
  stiffness?: number;
  /** Spring damping for tooltip lag (default: 24) */
  damping?: number;
  /** Custom render function */
  render?: (point: DataPoint, x: number, y: number) => string;
}

/** A single data series */
export interface SeriesData {
  /** Series label */
  label?: string;
  /** X values — Float64Array or number[] */
  x: Float64Array | number[];
  /** Y values — Float64Array or number[] */
  y: Float64Array | number[];
  /** Line color override */
  color?: string;
  /** Line width override */
  width?: number;
  /** Dash pattern for this series (default: 'solid') */
  dash?: DashPattern;
}

/** A resolved data point for tooltip/hover */
export interface DataPoint {
  x: number;
  y: number;
  seriesIndex: number;
  pointIndex: number;
}

/** Viewport bounds in data space */
export interface Viewport {
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
}

/** Public chart controller returned by createChart() */
export interface ChartController {
  /** Replace all data (spring transition) */
  setData(data: SeriesData[]): void;
  /** Append streaming data to series 0 */
  appendData(x: Float64Array | number[], y: Float64Array | number[]): void;
  /** Set viewport (spring animated) */
  setViewport(viewport: Partial<Viewport>): void;
  /** Reset viewport to fit all data */
  fitData(): void;
  /** Resize chart */
  resize(width: number, height: number): void;
  /** Destroy chart and free all resources */
  destroy(): void;
  /** Get current viewport */
  getViewport(): Viewport;
  /** Get underlying canvas element */
  getCanvas(): HTMLCanvasElement;
}

/** Internal resolved line config per series */
export interface ResolvedSeries {
  color: [number, number, number, number]; // RGBA 0-1
  width: number;
  /** Raw x data */
  x: Float64Array;
  /** Raw y data */
  y: Float64Array;
  /** Downsampled x for current viewport (GPU-ready) */
  dsX: Float32Array;
  /** Downsampled y for current viewport (GPU-ready) */
  dsY: Float32Array;
  /** Number of downsampled points */
  dsCount: number;
  /** Previous positions for transition */
  oldX: Float32Array;
  oldY: Float32Array;
  oldCount: number;
}

/** Bullet graph options */
export interface BulletOptions {
  /** Luminance of the actual-value bar (default: 1.0 = white) */
  barLuminance?: number;
  /** Luminance of the target marker (default: 1.0 = white) */
  targetLuminance?: number;
  /** Background luminance behind ranges (default: 0.05) */
  bgLuminance?: number;
  /** Luminances for [good, satisfactory, poor] range bands (default: [0.35, 0.22, 0.12]) */
  rangeLuminances?: [number, number, number];
  /** Bar half-height as fraction of row height (default: 0.12) */
  barHeight?: number;
  /** Target marker half-height as fraction (default: 0.3) */
  targetHeight?: number;
  /** Show tick marks (default: true) */
  showTicks?: boolean;
  /** Row spacing in pixels (default: 8) */
  rowGap?: number;
  /** Label width in pixels (default: 80) */
  labelWidth?: number;
}

/** Single bullet graph data item */
export interface BulletData {
  /** Label displayed to the left */
  label: string;
  /** Actual value (0-1 normalized) */
  actual: number;
  /** Target marker value (0-1 normalized) */
  target: number;
  /** Three ascending range thresholds (0-1), e.g. [0.4, 0.7, 1.0] */
  ranges: [number, number, number];
}

/** Bullet graph controller */
export interface BulletController {
  /** Replace all bullet data */
  setData(data: BulletData[]): void;
  /** Update a single bullet by index */
  setBullet(index: number, bullet: Partial<BulletData>): void;
  /** Resize chart */
  resize(width: number, height: number): void;
  /** Destroy chart and free resources */
  destroy(): void;
  /** Get underlying canvas */
  getCanvas(): HTMLCanvasElement;
}

/** Scatter plot options */
export interface ScatterOptions {
  /** Dot radius in pixels (default: 4) */
  dotRadius?: number;
  /** Dot shape: 'circle' | 'square' | 'diamond' (default: 'circle') */
  dotShape?: string;
  /** Outline width in pixels (default: 1.5) */
  dotOutline?: number;
  /** Encode y-magnitude as luminance (default: true) */
  luminanceMagnitude?: boolean;
  /** Override dot fill color */
  color?: string;
}

/** Area chart options */
export interface AreaOptions {
  /** Fill opacity at the line (default: 0.25) */
  fillOpacity?: number;
  /** Line width in pixels (default: 1.5) */
  lineWidth?: number;
  /** Override fill/line color */
  color?: string;
}

/** Sparkline options */
export interface SparklineOptions {
  /** Line width in pixels (default: 1.5) */
  lineWidth?: number;
  /** Line color override */
  color?: string;
  /** Fill opacity below the line (default: 0, no fill) */
  fillOpacity?: number;
}

/** Sparkline data — simple x/y arrays */
export interface SparklineData {
  x: Float64Array | number[];
  y: Float64Array | number[];
}

/** Sparkline controller */
export interface SparklineController {
  /** Replace data */
  setData(data: SparklineData): void;
  /** Resize */
  resize(width: number, height: number): void;
  /** Destroy */
  destroy(): void;
  /** Get canvas */
  getCanvas(): HTMLCanvasElement;
}

/** Box plot options */
export interface BoxPlotOptions {
  /** Box fill luminance (default: 0.25) */
  boxLuminance?: number;
  /** Median line luminance (default: 1.0) */
  medianLuminance?: number;
  /** Whisker luminance (default: 0.6) */
  whiskerLuminance?: number;
  /** Background luminance (default: 0.08) */
  bgLuminance?: number;
  /** Row spacing in pixels (default: 6) */
  rowGap?: number;
  /** Label width in pixels (default: 80) */
  labelWidth?: number;
}

/** Single box plot data item (values 0-1 normalized) */
export interface BoxPlotData {
  label: string;
  min: number;
  q1: number;
  median: number;
  q3: number;
  max: number;
}

/** Box plot controller */
export interface BoxPlotController {
  setData(data: BoxPlotData[]): void;
  resize(width: number, height: number): void;
  destroy(): void;
  getCanvas(): HTMLCanvasElement;
}

/** Thrust / rocket-exhaust chart options */
export interface ThrustOptions {
  /** Animation speed multiplier (default: 1) */
  speed?: number;
  /** Dash density for marching-ant animation (default: 14) */
  dashDensity?: number;
  /** Convergence point as fraction of width (default: 0.95) */
  convergenceX?: number;
  /** Minimum band opacity (default: 0.15) */
  minOpacity?: number;
}

/** Single thrust band data item */
export interface ThrustData {
  /** Label for the band */
  label: string;
  /** Band value — determines proportional width */
  value: number;
}

/** Thrust chart controller */
export interface ThrustController {
  /** Replace all band data */
  setData(data: ThrustData[]): void;
  /** Resize chart */
  resize(width: number, height: number): void;
  /** Destroy chart and free resources */
  destroy(): void;
  /** Get underlying canvas */
  getCanvas(): HTMLCanvasElement;
}

/** Photonic fiber chart options */
export interface FiberOptions {
  /** Rendering style: 'fiber' = photon pulses, 'sankey' = filled bands (default: 'fiber') */
  style?: 'fiber' | 'sankey';
  /** Fiber/pulse color (default: theme fg) */
  color?: string;
  /** Animation speed multiplier (default: 1) */
  speed?: number;
  /** Glow falloff factor — higher = tighter core (default: 12) */
  glowFalloff?: number;
  /** Number of pulse cells per path length (default: 8) */
  pulseCount?: number;
  /** Min fiber glow half-width in CSS px (default: 3) */
  minFiberWidth?: number;
  /** Max fiber glow half-width in CSS px (default: 8) */
  maxFiberWidth?: number;
  /** Base glow opacity for dim fibers (default: 0.15) */
  ghostOpacity?: number;
  /** Node glow diameter in CSS px (default: 24) */
  nodeGlowSize?: number;
  /** Sankey mode: band fill opacity (default: 0.45) */
  bandOpacity?: number;
  /** Sankey mode: node bar width in CSS px (default: 10) */
  nodeBarWidth?: number;
}

/** Photonic fiber chart controller */
export interface FiberController {
  /** Replace all node/link data */
  setData(data: FlowData): void;
  /** Resize chart */
  resize(width: number, height: number): void;
  /** Destroy chart and free resources */
  destroy(): void;
  /** Get underlying canvas */
  getCanvas(): HTMLCanvasElement;
}

/** WebGL program info */
export interface ProgramInfo {
  program: WebGLProgram;
  attribs: Record<string, number>;
  uniforms: Record<string, WebGLUniformLocation>;
}
