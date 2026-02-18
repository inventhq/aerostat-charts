# Theming

Aerostat Charts uses a monochromatic design philosophy — **no color by default**. Visual encoding relies on luminance, size, pattern, and motion instead of hue. This makes charts universally accessible and spatial/VR-ready.

---

## Built-in Themes

### `'dark'` (default)

| Property | Value | Description |
|----------|-------|-------------|
| Foreground | `rgba(255, 255, 255, 1.0)` | White lines, dots, fills |
| Foreground dim | `rgba(255, 255, 255, 0.35)` | Ghost rings, secondary elements |
| Grid | `rgba(255, 255, 255, 0.06)` | Subtle grid lines |
| Background | `rgb(15, 15, 20)` | Near-black |
| Outline | `rgba(0, 0, 0, 0.7)` | Dark outline for contrast |
| Label color | `rgba(255, 255, 255, 0.5)` | Axis labels |

### `'light'`

| Property | Value | Description |
|----------|-------|-------------|
| Foreground | `rgba(0, 0, 0, 1.0)` | Black lines, dots, fills |
| Foreground dim | `rgba(0, 0, 0, 0.4)` | Ghost rings, secondary elements |
| Grid | `rgba(0, 0, 0, 0.08)` | Subtle grid lines |
| Background | `rgb(255, 255, 255)` | White |
| Outline | `rgba(255, 255, 255, 0.9)` | Light outline for contrast |
| Label color | `rgba(0, 0, 0, 0.5)` | Axis labels |

### `'spatial'`

Designed for AR/VR headsets and glass overlays:

| Property | Value | Description |
|----------|-------|-------------|
| Foreground | `rgba(255, 255, 255, 1.0)` | White, high contrast |
| Foreground dim | `rgba(255, 255, 255, 0.3)` | Subtle secondary |
| Grid | `rgba(255, 255, 255, 0.04)` | Nearly invisible grid |
| Background | `rgba(0, 0, 0, 0)` | **Transparent** — passthrough |
| Outline | `rgba(0, 0, 0, 0.6)` | Dark outline for glass contrast |
| Label color | `rgba(255, 255, 255, 0.4)` | Dim labels |

**Key difference:** The spatial theme uses a fully transparent background, so the chart floats over whatever is behind it. The area chart automatically boosts fill opacity to 0.45 on spatial to remain visible.

---

## Per-Series Color Override

While the default is monochromatic, you can add color per-series:

```typescript
chart.setData([
  { x, y: revenue, color: '#f97316' },  // Orange
  { x, y: cost, color: '#888888' },      // Gray
]);
```

This works on all XY charts (step, bar, lollipop, area, scatter).

---

## Custom Background

Override the background for any theme:

```typescript
createStepChart({
  container: '#chart',
  theme: 'dark',
  backgroundColor: '#1a1a2e',  // Custom dark purple
  data: [{ x, y }],
});
```

---

## Standalone Chart Theme Adaptation

Standalone charts (bullet, boxplot, fiber) automatically adapt their luminance values based on the theme:

- **Dark:** Light bars/markers on dark ranges
- **Light:** Dark bars/markers on light ranges
- **Spatial:** Same as dark but with transparent background

You can override any luminance value via chart-specific options:

```typescript
createBulletChart({
  container: '#chart',
  theme: 'dark',
  bullet: {
    barLuminance: 0.9,
    rangeLuminances: [0.4, 0.25, 0.15],
  },
}, data);
```
