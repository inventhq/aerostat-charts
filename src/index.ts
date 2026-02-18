// Barrel re-export — tree-shakeable chart types + shared types

// Chart factories
export { createBarChart } from './charts/bar';
export { createLollipopChart } from './charts/lollipop';
export { createStepChart } from './charts/step';
export { createHeatmapChart } from './charts/heatmap';
export { createRayChart } from './charts/ray';
export { createBulletChart } from './charts/bullet';
export { createScatterChart } from './charts/scatter';
export { createAreaChart } from './charts/area';
export { createSparkline } from './charts/sparkline';
export { createBoxPlotChart } from './charts/boxplot';
export { createFiberChart } from './charts/fiber';

// Types
export type {
  ChartOptions,
  ChartController,
  SeriesData,
  Viewport,
  DataPoint,
  BarOptions,
  LollipopOptions,
  DashPattern,
  ResolvedTheme,
  StepOptions,
  HeatmapOptions,
  HeatmapData,
  HeatmapController,
  RayOptions,
  RayData,
  RayController,
  FlowData,
  FlowNode,
  FlowLink,
  BulletOptions,
  BulletData,
  BulletController,
  ScatterOptions,
  AreaOptions,
  SparklineOptions,
  SparklineData,
  SparklineController,
  BoxPlotOptions,
  BoxPlotData,
  BoxPlotController,
  FiberOptions,
  FiberController,
  AxesOptions,
  AxisConfig,
  TooltipOptions,
  Padding,
  SpringOpts,
} from './types';
