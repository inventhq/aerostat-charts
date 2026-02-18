import type { ResolvedTheme } from '../types';

/**
 * Resolve a theme name into concrete colors.
 * All charts use these values as defaults — user overrides take precedence.
 */
export function resolveTheme(theme: 'dark' | 'light' | 'spatial' = 'dark'): ResolvedTheme {
  switch (theme) {
    case 'light':
      return {
        fg:         [0, 0, 0, 1],
        fgDim:      [0, 0, 0, 0.4],
        grid:       [0, 0, 0, 0.08],
        bg:         [1, 1, 1, 1],
        outline:    [1, 1, 1, 0.9],
        labelColor: 'rgba(0,0,0,0.5)',
        gridColor:  'rgba(0,0,0,0.08)',
      };
    case 'spatial':
      return {
        fg:         [1, 1, 1, 1],
        fgDim:      [1, 1, 1, 0.3],
        grid:       [1, 1, 1, 0.04],
        bg:         [0, 0, 0, 0],        // transparent — passthrough
        outline:    [0, 0, 0, 0.6],
        labelColor: 'rgba(255,255,255,0.4)',
        gridColor:  'rgba(255,255,255,0.04)',
      };
    case 'dark':
    default:
      return {
        fg:         [1, 1, 1, 1],
        fgDim:      [1, 1, 1, 0.35],
        grid:       [1, 1, 1, 0.06],
        bg:         [0.06, 0.06, 0.08, 1],
        outline:    [0, 0, 0, 0.7],
        labelColor: 'rgba(255,255,255,0.5)',
        gridColor:  'rgba(255,255,255,0.06)',
      };
  }
}
