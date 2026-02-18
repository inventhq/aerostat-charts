import type { ResolvedPadding } from '../types';

export const DEFAULT_PADDING: ResolvedPadding = { top: 20, right: 20, bottom: 40, left: 60 };
export const MAX_DOWNSAMPLE_POINTS = 4000;

export const SPRING_PRESETS: Record<string, { stiffness: number; damping: number; mass: number }> = {
  snappy: { stiffness: 400, damping: 30, mass: 1 },
  bouncy: { stiffness: 180, damping: 12, mass: 1 },
  smooth: { stiffness: 120, damping: 20, mass: 1 },
  heavy: { stiffness: 100, damping: 18, mass: 1 },
};
