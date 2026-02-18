import { createBarChart, createLollipopChart, createStepChart, createHeatmapChart, createRayChart, createBulletChart, createScatterChart, createAreaChart, createSparkline, createBoxPlotChart, createFiberChart } from 'aerostat-charts';
import type { ChartController, ChartOptions, SeriesData, HeatmapController, RayController, BulletController, SparklineController, BoxPlotController, FiberController } from 'aerostat-charts';

// --- State ---
type ChartType = 'bar' | 'lollipop' | 'step' | 'heatmap' | 'ray' | 'bullet' | 'scatter' | 'area' | 'sparkline' | 'boxplot' | 'fiber' | 'sankey';
type ThemeType = 'dark' | 'light' | 'spatial';
type DataStyle = 'finance' | 'oscilloscope';

let chartType: ChartType = 'step';
let themeType: ThemeType = 'dark';
let dataStyle: DataStyle = 'finance';
let chart: ChartController | null = null;
let heatmapChart: HeatmapController | null = null;
let rayChart: RayController | null = null;
let bulletChart: BulletController | null = null;
let sparklineChart: SparklineController | null = null;
let boxplotChart: BoxPlotController | null = null;
let fiberChart: FiberController | null = null;
let currentCount = 1_000_000;
let streamInterval: ReturnType<typeof setInterval> | null = null;
let lastTimestamp = 0;

// Finance wave params for streaming continuity
let financeBase = 0;
let financeWaves: { freq: number; amp: number; phase: number }[] = [];
let financeNoiseAmp = 0;

// --- Helpers ---

function formatTime(ms: number): string {
  const d = new Date(ms);
  const h = d.getHours().toString().padStart(2, '0');
  const m = d.getMinutes().toString().padStart(2, '0');
  const s = d.getSeconds().toString().padStart(2, '0');
  return `${h}:${m}:${s}`;
}

function formatCount(n: number): string {
  if (n >= 1e6) return (n / 1e6).toFixed(1) + 'M';
  if (n >= 1e3) return (n / 1e3).toFixed(0) + 'K';
  return n.toString();
}

// --- Data generators ---

function generateFinanceData(count: number): SeriesData {
  const x = new Float64Array(count);
  const y = new Float64Array(count);
  const interval = 1000 / 100_000;
  const startTime = Date.now() - count * interval;

  financeBase = 300 + Math.random() * 100;
  financeWaves = [
    { freq: (2 + Math.random() * 3) / count, amp: 60 + Math.random() * 40, phase: Math.random() * Math.PI * 2 },
    { freq: (5 + Math.random() * 5) / count, amp: 25 + Math.random() * 20, phase: Math.random() * Math.PI * 2 },
    { freq: (10 + Math.random() * 10) / count, amp: 10 + Math.random() * 8, phase: Math.random() * Math.PI * 2 },
  ];
  financeNoiseAmp = 0;

  for (let i = 0; i < count; i++) {
    x[i] = startTime + i * interval;
    let val = financeBase;
    for (const w of financeWaves) {
      val += Math.sin(i * w.freq * Math.PI * 2 + w.phase) * w.amp;
    }
    y[i] = Math.max(0, val);
  }
  return { x, y };
}

function generateOscilloscopeData(count: number): SeriesData {
  const x = new Float64Array(count);
  const y = new Float64Array(count);
  const interval = 100;
  const startTime = Date.now() - count * interval;
  const freqA = 0.00003 + Math.random() * 0.00005;
  const freqB = 0.0002 + Math.random() * 0.0003;
  const freqC = 0.001 + Math.random() * 0.002;
  const ampA = 40 + Math.random() * 30;
  const ampB = 15 + Math.random() * 10;
  const ampC = 5 + Math.random() * 5;
  const noiseAmp = 3 + Math.random() * 4;
  for (let i = 0; i < count; i++) {
    x[i] = startTime + i * interval;
    y[i] = 200 + Math.sin(i * freqA) * ampA + Math.sin(i * freqB) * ampB + Math.sin(i * freqC) * ampC + (Math.random() - 0.5) * noiseAmp;
  }
  return { x, y };
}

function generateCategoricalData(count: number): SeriesData {
  const x = new Float64Array(count);
  const y = new Float64Array(count);
  const now = Date.now();
  for (let i = 0; i < count; i++) {
    x[i] = now - (count - i) * 60_000;
    y[i] = 50 + Math.random() * 400;
  }
  return { x, y };
}

function generateData(count: number): SeriesData {
  return dataStyle === 'oscilloscope' ? generateOscilloscopeData(count) : generateFinanceData(count);
}

// --- Theme-aware chart options ---

function getThemeBg(): string | undefined {
  switch (themeType) {
    case 'light': return '#ffffff';
    case 'spatial': return 'rgba(0,0,0,0)';
    default: return undefined; // dark default
  }
}

function getBodyBg(): string {
  switch (themeType) {
    case 'light': return '#f5f5f5';
    case 'spatial': return '#2a2a3a';
    default: return '#0a0a0c';
  }
}

function getContainerBg(): string {
  switch (themeType) {
    case 'light': return '#ffffff';
    case 'spatial': return '#1a1a2e';
    default: return '#0f0f14';
  }
}

function getAxesColors(): { gridColor: string; labelColor: string } {
  switch (themeType) {
    case 'light': return { gridColor: 'rgba(0,0,0,0.08)', labelColor: 'rgba(0,0,0,0.5)' };
    case 'spatial': return { gridColor: 'rgba(255,255,255,0.04)', labelColor: 'rgba(255,255,255,0.4)' };
    default: return { gridColor: 'rgba(255,255,255,0.04)', labelColor: 'rgba(255,255,255,0.35)' };
  }
}

function getCommonOptions(): Partial<ChartOptions> {
  const bg = getThemeBg();
  const axesCols = getAxesColors();
  return {
    theme: themeType,
    ...(bg ? { backgroundColor: bg } : {}),
    transitionPreset: 'smooth',
    viewportPreset: 'snappy',
    axes: {
      x: { format: formatTime, ticks: 8 },
      y: { ticks: 4 },
      ...axesCols,
    },
    tooltip: { stiffness: 300, damping: 22 },
  };
}

// --- Chart creation ---

function destroyChart(): void {
  if (chart) chart.destroy();
  chart = null;
  if (heatmapChart) heatmapChart.destroy();
  heatmapChart = null;
  if (rayChart) rayChart.destroy();
  rayChart = null;
  if (bulletChart) bulletChart.destroy();
  bulletChart = null;
  if (sparklineChart) sparklineChart.destroy();
  sparklineChart = null;
  if (boxplotChart) boxplotChart.destroy();
  boxplotChart = null;
  if (fiberChart) fiberChart.destroy();
  fiberChart = null;
  // Reset container styles (sparkline grid mode)
  const ct = document.getElementById('chart-container')!;
  ct.innerHTML = '';
  ct.style.display = '';
  ct.style.gridTemplateColumns = '';
  ct.style.gap = '';
  ct.style.padding = '';
  if (streamInterval) { clearInterval(streamInterval); streamInterval = null; }
  const streamBtn = document.getElementById('btn-stream')!;
  streamBtn.textContent = 'Stream Data';
  streamBtn.classList.remove('active');
}

function initChart(): void {
  const t0 = performance.now();
  destroyChart();

  // Update body/container styles for theme
  document.body.style.background = getBodyBg();
  document.body.style.color = themeType === 'light' ? 'rgba(0,0,0,0.85)' : 'rgba(255,255,255,0.85)';
  document.getElementById('chart-container')!.style.background = getContainerBg();
  document.getElementById('chart-container')!.style.borderColor = themeType === 'light' ? 'rgba(0,0,0,0.1)' : 'rgba(255,255,255,0.08)';

  const common = getCommonOptions() as ChartOptions;

  if (chartType === 'bar') {
    const count = 50;
    const data = generateCategoricalData(count);
    lastTimestamp = data.x[count - 1] as number;
    currentCount = count;

    chart = createBarChart({
      ...common,
      container: '#chart-container',
      data: [data],
      bar: { widthRatio: 0.7, topAlpha: 0.85, bottomAlpha: 0.2 },
    });

    document.getElementById('stat-points')!.textContent = formatCount(count);
    document.getElementById('stat-gpu')!.textContent = `${count}`;
  } else if (chartType === 'lollipop') {
    const count = 50;
    const data = generateCategoricalData(count);
    lastTimestamp = data.x[count - 1] as number;
    currentCount = count;

    chart = createLollipopChart({
      ...common,
      container: '#chart-container',
      data: [data],
      lollipop: { dotShape: 'circle', dotRadius: 5, luminanceMagnitude: true },
    });

    document.getElementById('stat-points')!.textContent = formatCount(count);
    document.getElementById('stat-gpu')!.textContent = `${count}`;
  } else if (chartType === 'step') {
    const count = currentCount;
    const data = generateData(count);
    lastTimestamp = data.x[count - 1] as number;

    chart = createStepChart({
      ...common,
      container: '#chart-container',
      data: [data],
      step: { lineWidth: 2.5, ghostFill: true, hatchSpacing: 6, hatchWidth: 1.5 },
    });

    document.getElementById('stat-points')!.textContent = formatCount(count);
    document.getElementById('stat-gpu')!.textContent = '≤4K (LTTB)';
  } else if (chartType === 'heatmap') {
    const cols = 60;
    const rows = 35;
    const values = new Float32Array(cols * rows);
    // Procedural data: overlapping sine waves create organic density patterns
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const nx = c / cols;
        const ny = r / rows;
        values[r * cols + c] = Math.max(0, Math.min(1,
          0.5 +
          0.3 * Math.sin(nx * 6 + ny * 4) +
          0.2 * Math.sin(nx * 12 - ny * 8 + 1.5) +
          0.15 * Math.sin((nx + ny) * 10) +
          (Math.random() - 0.5) * 0.1
        ));
      }
    }

    const bg = getThemeBg();
    heatmapChart = createHeatmapChart({
      container: '#chart-container',
      theme: themeType,
      ...(bg ? { backgroundColor: bg } : {}),
      heatmap: { edgeSoftness: 0.04, showAxes: true },
    }, { cols, rows, values });

    currentCount = cols * rows;
    document.getElementById('stat-points')!.textContent = formatCount(currentCount);
    document.getElementById('stat-gpu')!.textContent = `${currentCount} (1 draw)`;
  } else if (chartType === 'ray') {
    const categories = [
      'CPU', 'Memory', 'Disk I/O', 'Network', 'Latency',
      'Throughput', 'Cache Hit', 'Queue Depth', 'Error Rate',
      'Uptime', 'Requests', 'Response Time', 'Bandwidth', 'Threads',
      'Connections', 'Saturation',
    ];
    const rayData = categories.map(label => ({
      label,
      value: 0.2 + Math.random() * 0.8,
    }));

    const bg = getThemeBg();
    rayChart = createRayChart({
      container: '#chart-container',
      theme: themeType,
      ...(bg ? { backgroundColor: bg } : {}),
      ray: { ghostRings: true, innerRadius: 0.08, lineWidth: 2.5 },
    }, rayData);

    currentCount = rayData.length;
    document.getElementById('stat-points')!.textContent = `${currentCount} rays`;
    document.getElementById('stat-gpu')!.textContent = `${currentCount * 2} verts`;
  } else if (chartType === 'bullet') {
    const bulletData = [
      { label: 'Revenue',    actual: 0.75, target: 0.85, ranges: [0.4, 0.7, 1.0] as [number, number, number] },
      { label: 'Profit',     actual: 0.55, target: 0.90, ranges: [0.3, 0.6, 1.0] as [number, number, number] },
      { label: 'Satisfaction', actual: 0.88, target: 0.80, ranges: [0.5, 0.75, 1.0] as [number, number, number] },
      { label: 'New Cust.',  actual: 0.62, target: 0.70, ranges: [0.35, 0.65, 1.0] as [number, number, number] },
      { label: 'Churn',      actual: 0.30, target: 0.20, ranges: [0.25, 0.5, 1.0] as [number, number, number] },
      { label: 'Latency',    actual: 0.45, target: 0.35, ranges: [0.3, 0.6, 1.0] as [number, number, number] },
      { label: 'Uptime',     actual: 0.97, target: 0.99, ranges: [0.9, 0.95, 1.0] as [number, number, number] },
      { label: 'Throughput', actual: 0.68, target: 0.80, ranges: [0.4, 0.7, 1.0] as [number, number, number] },
    ];

    const bg = getThemeBg();
    bulletChart = createBulletChart({
      container: '#chart-container',
      theme: themeType,
      ...(bg ? { backgroundColor: bg } : {}),
      bullet: { labelWidth: 90, rowGap: 6 },
    }, bulletData);

    currentCount = bulletData.length;
    document.getElementById('stat-points')!.textContent = `${currentCount} bullets`;
    document.getElementById('stat-gpu')!.textContent = `${currentCount} quads (1 draw each)`;
  } else if (chartType === 'scatter') {
    const count = 500;
    const x = new Float64Array(count);
    const y = new Float64Array(count);
    const now = Date.now();
    for (let i = 0; i < count; i++) {
      x[i] = now - (count - i) * 1000;
      y[i] = 200 + Math.sin(i * 0.05) * 80 + (Math.random() - 0.5) * 120;
    }
    currentCount = count;
    lastTimestamp = x[count - 1] as number;

    chart = createScatterChart({
      ...common,
      container: '#chart-container',
      data: [{ x, y }],
      scatter: { dotRadius: 4, dotShape: 'circle', luminanceMagnitude: true },
    });

    document.getElementById('stat-points')!.textContent = formatCount(count);
    document.getElementById('stat-gpu')!.textContent = `${count} points`;
  } else if (chartType === 'area') {
    const count = currentCount;
    const data1 = generateData(count);
    lastTimestamp = data1.x[count - 1] as number;
    // Second series: damped version of first (like a moving average)
    const y2 = new Float64Array(count);
    let avg = data1.y[0] as number;
    for (let i = 0; i < count; i++) {
      avg += ((data1.y[i] as number) - avg) * 0.002;
      y2[i] = avg;
    }
    const data2: SeriesData = { x: new Float64Array(data1.x), y: y2 };

    chart = createAreaChart({
      ...common,
      container: '#chart-container',
      data: [data1, data2],
      area: { fillOpacity: 0.2, lineWidth: 1.5 },
    });

    document.getElementById('stat-points')!.textContent = formatCount(count * 2);
    document.getElementById('stat-gpu')!.textContent = '\u22648K (LTTB × 2)';
  } else if (chartType === 'sparkline') {
    // Grid of 8 sparklines
    const container = document.getElementById('chart-container')!;
    container.innerHTML = '';
    container.style.display = 'grid';
    container.style.gridTemplateColumns = 'repeat(4, 1fr)';
    container.style.gap = '4px';
    container.style.padding = '8px';

    const labels = ['CPU', 'Memory', 'Disk', 'Network', 'Latency', 'Errors', 'Queue', 'Threads'];
    const bg = getThemeBg();
    // Create first sparkline, store for destroy
    for (let si = 0; si < 8; si++) {
      const cell = document.createElement('div');
      cell.style.cssText = 'position:relative;height:55px;border-radius:4px;overflow:hidden;';
      const lbl = document.createElement('div');
      lbl.textContent = labels[si];
      lbl.style.cssText = 'position:absolute;top:2px;left:4px;font:9px monospace;opacity:0.4;z-index:1;';
      cell.appendChild(lbl);
      container.appendChild(cell);

      const pts = 60;
      const x = new Float64Array(pts);
      const y = new Float64Array(pts);
      for (let i = 0; i < pts; i++) {
        x[i] = i;
        y[i] = 50 + Math.sin(i * 0.1 + si) * 30 + (Math.random() - 0.5) * 20;
      }

      const sp = createSparkline({
        container: cell,
        theme: themeType,
        ...(bg ? { backgroundColor: bg } : {}),
        sparkline: { lineWidth: 1.5, fillOpacity: 0.15 },
      }, { x, y });

      // Store first one for destroy
      if (si === 0) sparklineChart = sp;
      else {
        // Attach extra sparklines to wrapper for cleanup
        const origDestroy = sp.destroy.bind(sp);
        const prev = sparklineChart;
        sparklineChart = {
          ...sp,
          destroy() { origDestroy(); if (prev) prev.destroy(); },
          setData: sp.setData,
          resize: sp.resize,
          getCanvas: sp.getCanvas,
        };
      }
    }

    currentCount = 8 * 60;
    document.getElementById('stat-points')!.textContent = '8 sparklines';
    document.getElementById('stat-gpu')!.textContent = '480 verts';
  } else if (chartType === 'boxplot') {
    const boxData = [
      { label: 'Latency',    min: 0.05, q1: 0.15, median: 0.25, q3: 0.40, max: 0.65 },
      { label: 'Duration',   min: 0.10, q1: 0.30, median: 0.45, q3: 0.60, max: 0.85 },
      { label: 'Queue',      min: 0.00, q1: 0.08, median: 0.15, q3: 0.35, max: 0.70 },
      { label: 'CPU',        min: 0.20, q1: 0.40, median: 0.55, q3: 0.70, max: 0.90 },
      { label: 'Memory',     min: 0.30, q1: 0.50, median: 0.62, q3: 0.75, max: 0.95 },
      { label: 'Disk I/O',   min: 0.02, q1: 0.12, median: 0.20, q3: 0.30, max: 0.50 },
      { label: 'Network',    min: 0.15, q1: 0.35, median: 0.50, q3: 0.65, max: 0.80 },
      { label: 'Error Rate', min: 0.00, q1: 0.02, median: 0.05, q3: 0.12, max: 0.30 },
    ];

    const bg = getThemeBg();
    boxplotChart = createBoxPlotChart({
      container: '#chart-container',
      theme: themeType,
      ...(bg ? { backgroundColor: bg } : {}),
      boxplot: { labelWidth: 90, rowGap: 6 },
    }, boxData);

    currentCount = boxData.length;
    document.getElementById('stat-points')!.textContent = `${currentCount} box plots`;
    document.getElementById('stat-gpu')!.textContent = `${currentCount} quads (1 draw each)`;
  } else if (chartType === 'fiber') {
    // Photonic Fiber — same e-commerce Sankey data as Flow for easy comparison
    const fiberData = {
      nodes: [
        { id: 'google', label: 'Google', stage: 0 },
        { id: 'direct', label: 'Direct', stage: 0 },
        { id: 'social', label: 'Social', stage: 0 },
        { id: 'email', label: 'Email', stage: 0 },
        { id: 'referral', label: 'Referral', stage: 0 },
        { id: 'home', label: 'Homepage', stage: 1 },
        { id: 'product_list', label: 'Product List', stage: 1 },
        { id: 'landing', label: 'Landing Page', stage: 1 },
        { id: 'blog', label: 'Blog', stage: 1 },
        { id: 'bounce1', label: 'Bounce', stage: 1, dropoff: true },
        { id: 'product', label: 'Product Page', stage: 2 },
        { id: 'search', label: 'Search', stage: 2 },
        { id: 'category', label: 'Category', stage: 2 },
        { id: 'reviews', label: 'Reviews', stage: 2 },
        { id: 'exit2', label: 'Exit', stage: 2, dropoff: true },
        { id: 'add_cart', label: 'Add to Cart', stage: 3 },
        { id: 'wishlist', label: 'Wishlist', stage: 3 },
        { id: 'compare', label: 'Compare', stage: 3 },
        { id: 'exit3', label: 'Exit', stage: 3, dropoff: true },
        { id: 'checkout', label: 'Checkout', stage: 4 },
        { id: 'abandon', label: 'Abandon Cart', stage: 4, dropoff: true },
        { id: 'purchase', label: 'Purchase', stage: 5 },
        { id: 'fail', label: 'Payment Fail', stage: 5, dropoff: true },
      ],
      links: [
        { source: 'google', target: 'home', value: 3200, speed: 1.2 },
        { source: 'google', target: 'product_list', value: 2800, speed: 1.4 },
        { source: 'google', target: 'landing', value: 1500, speed: 1.0 },
        { source: 'direct', target: 'home', value: 2400, speed: 1.0 },
        { source: 'direct', target: 'product_list', value: 800, speed: 0.8 },
        { source: 'social', target: 'landing', value: 1800, speed: 1.5 },
        { source: 'social', target: 'blog', value: 1200, speed: 0.7 },
        { source: 'social', target: 'bounce1', value: 900, speed: 0.3 },
        { source: 'email', target: 'product_list', value: 1400, speed: 1.8 },
        { source: 'email', target: 'landing', value: 600, speed: 1.2 },
        { source: 'referral', target: 'home', value: 700, speed: 0.9 },
        { source: 'referral', target: 'blog', value: 500, speed: 0.6 },
        { source: 'referral', target: 'bounce1', value: 300, speed: 0.2 },
        { source: 'home', target: 'product', value: 2500, speed: 1.3 },
        { source: 'home', target: 'search', value: 1800, speed: 1.0 },
        { source: 'home', target: 'category', value: 1200, speed: 0.9 },
        { source: 'home', target: 'exit2', value: 800, speed: 0.3 },
        { source: 'product_list', target: 'product', value: 3400, speed: 1.5 },
        { source: 'product_list', target: 'search', value: 600, speed: 0.8 },
        { source: 'product_list', target: 'exit2', value: 1000, speed: 0.2 },
        { source: 'landing', target: 'product', value: 2200, speed: 1.4 },
        { source: 'landing', target: 'category', value: 800, speed: 0.7 },
        { source: 'landing', target: 'exit2', value: 900, speed: 0.3 },
        { source: 'blog', target: 'product', value: 600, speed: 0.6 },
        { source: 'blog', target: 'category', value: 400, speed: 0.5 },
        { source: 'blog', target: 'reviews', value: 300, speed: 0.4 },
        { source: 'blog', target: 'exit2', value: 400, speed: 0.2 },
        { source: 'product', target: 'add_cart', value: 3200, speed: 2.0 },
        { source: 'product', target: 'wishlist', value: 1100, speed: 0.8 },
        { source: 'product', target: 'reviews', value: 1500, speed: 0.7 },
        { source: 'product', target: 'compare', value: 800, speed: 0.6 },
        { source: 'product', target: 'exit3', value: 2100, speed: 0.3 },
        { source: 'search', target: 'product', value: 1600, speed: 1.2 },
        { source: 'search', target: 'category', value: 800, speed: 0.9 },
        { source: 'category', target: 'product', value: 1400, speed: 1.1 },
        { source: 'category', target: 'exit3', value: 600, speed: 0.2 },
        { source: 'reviews', target: 'add_cart', value: 900, speed: 1.8 },
        { source: 'reviews', target: 'exit3', value: 400, speed: 0.3 },
        { source: 'wishlist', target: 'add_cart', value: 500, speed: 1.5 },
        { source: 'compare', target: 'add_cart', value: 400, speed: 1.3 },
        { source: 'compare', target: 'exit3', value: 400, speed: 0.3 },
        { source: 'add_cart', target: 'checkout', value: 3400, speed: 2.2 },
        { source: 'add_cart', target: 'abandon', value: 1600, speed: 0.3 },
        { source: 'checkout', target: 'purchase', value: 2800, speed: 2.5 },
        { source: 'checkout', target: 'fail', value: 600, speed: 0.2 },
      ],
    };

    const bg = getThemeBg();
    fiberChart = createFiberChart({
      container: '#chart-container',
      theme: themeType,
      ...(bg ? { backgroundColor: bg } : {}),
      fiber: { speed: 1, pulseCount: 6, glowFalloff: 12, ghostOpacity: 0.2 },
    }, fiberData);

    currentCount = fiberData.links.length;
    document.getElementById('stat-points')!.textContent = `${fiberData.nodes.length} nodes, ${currentCount} fibers`;
    document.getElementById('stat-gpu')!.textContent = `${currentCount * 28 * 6} verts (additive)`;
  } else if (chartType === 'sankey') {
    // Sankey — same data, PostHog-style filled bands with stacked node bars
    const sankeyData = {
      nodes: [
        { id: 'google', label: 'Google', stage: 0 },
        { id: 'direct', label: 'Direct', stage: 0 },
        { id: 'social', label: 'Social', stage: 0 },
        { id: 'email', label: 'Email', stage: 0 },
        { id: 'referral', label: 'Referral', stage: 0 },
        { id: 'home', label: 'Homepage', stage: 1 },
        { id: 'product_list', label: 'Product List', stage: 1 },
        { id: 'landing', label: 'Landing Page', stage: 1 },
        { id: 'blog', label: 'Blog', stage: 1 },
        { id: 'bounce1', label: 'Bounce', stage: 1, dropoff: true },
        { id: 'product', label: 'Product Page', stage: 2 },
        { id: 'search', label: 'Search', stage: 2 },
        { id: 'category', label: 'Category', stage: 2 },
        { id: 'reviews', label: 'Reviews', stage: 2 },
        { id: 'exit2', label: 'Exit', stage: 2, dropoff: true },
        { id: 'add_cart', label: 'Add to Cart', stage: 3 },
        { id: 'wishlist', label: 'Wishlist', stage: 3 },
        { id: 'compare', label: 'Compare', stage: 3 },
        { id: 'exit3', label: 'Exit', stage: 3, dropoff: true },
        { id: 'checkout', label: 'Checkout', stage: 4 },
        { id: 'abandon', label: 'Abandon Cart', stage: 4, dropoff: true },
        { id: 'purchase', label: 'Purchase', stage: 5 },
        { id: 'fail', label: 'Payment Fail', stage: 5, dropoff: true },
      ],
      links: [
        { source: 'google', target: 'home', value: 3200 },
        { source: 'google', target: 'product_list', value: 2800 },
        { source: 'google', target: 'landing', value: 1500 },
        { source: 'direct', target: 'home', value: 2400 },
        { source: 'direct', target: 'product_list', value: 800 },
        { source: 'social', target: 'landing', value: 1800 },
        { source: 'social', target: 'blog', value: 1200 },
        { source: 'social', target: 'bounce1', value: 900 },
        { source: 'email', target: 'product_list', value: 1400 },
        { source: 'email', target: 'landing', value: 600 },
        { source: 'referral', target: 'home', value: 700 },
        { source: 'referral', target: 'blog', value: 500 },
        { source: 'referral', target: 'bounce1', value: 300 },
        { source: 'home', target: 'product', value: 2500 },
        { source: 'home', target: 'search', value: 1800 },
        { source: 'home', target: 'category', value: 1200 },
        { source: 'home', target: 'exit2', value: 800 },
        { source: 'product_list', target: 'product', value: 3400 },
        { source: 'product_list', target: 'search', value: 600 },
        { source: 'product_list', target: 'exit2', value: 1000 },
        { source: 'landing', target: 'product', value: 2200 },
        { source: 'landing', target: 'category', value: 800 },
        { source: 'landing', target: 'exit2', value: 900 },
        { source: 'blog', target: 'product', value: 600 },
        { source: 'blog', target: 'category', value: 400 },
        { source: 'blog', target: 'reviews', value: 300 },
        { source: 'blog', target: 'exit2', value: 400 },
        { source: 'product', target: 'add_cart', value: 3200 },
        { source: 'product', target: 'wishlist', value: 1100 },
        { source: 'product', target: 'reviews', value: 1500 },
        { source: 'product', target: 'compare', value: 800 },
        { source: 'product', target: 'exit3', value: 2100 },
        { source: 'search', target: 'product', value: 1600 },
        { source: 'search', target: 'category', value: 800 },
        { source: 'category', target: 'product', value: 1400 },
        { source: 'category', target: 'exit3', value: 600 },
        { source: 'reviews', target: 'add_cart', value: 900 },
        { source: 'reviews', target: 'exit3', value: 400 },
        { source: 'wishlist', target: 'add_cart', value: 500 },
        { source: 'compare', target: 'add_cart', value: 400 },
        { source: 'compare', target: 'exit3', value: 400 },
        { source: 'add_cart', target: 'checkout', value: 3400 },
        { source: 'add_cart', target: 'abandon', value: 1600 },
        { source: 'checkout', target: 'purchase', value: 2800 },
        { source: 'checkout', target: 'fail', value: 600 },
      ],
    };

    const bg = getThemeBg();
    fiberChart = createFiberChart({
      container: '#chart-container',
      theme: themeType,
      ...(bg ? { backgroundColor: bg } : {}),
      fiber: { style: 'sankey', bandOpacity: 0.45, nodeBarWidth: 10 },
    }, sankeyData);

    currentCount = sankeyData.links.length;
    document.getElementById('stat-points')!.textContent = `${sankeyData.nodes.length} nodes, ${currentCount} bands`;
    document.getElementById('stat-gpu')!.textContent = `${currentCount * 28 * 6} verts (alpha)`;
  }

  const renderTime = performance.now() - t0;
  document.getElementById('stat-render')!.textContent = `${renderTime.toFixed(1)}ms`;
}

// --- FPS counter ---

let frameCount = 0;
let lastFpsTime = performance.now();
function updateFps(): void {
  frameCount++;
  const now = performance.now();
  if (now - lastFpsTime >= 1000) {
    const fps = Math.round((frameCount * 1000) / (now - lastFpsTime));
    document.getElementById('stat-fps')!.textContent = `${fps}`;
    frameCount = 0;
    lastFpsTime = now;
  }
  requestAnimationFrame(updateFps);
}
requestAnimationFrame(updateFps);

// --- Dropdown handlers ---

(document.getElementById('sel-chart-type') as HTMLSelectElement).addEventListener('change', (e) => {
  chartType = (e.target as HTMLSelectElement).value as ChartType;
  // For categorical charts, use a smaller point count
  if (chartType === 'bar' || chartType === 'lollipop') {
    currentCount = 50;
  } else {
    currentCount = parseInt((document.getElementById('sel-points') as HTMLSelectElement).value, 10);
  }
  initChart();
});

(document.getElementById('sel-theme') as HTMLSelectElement).addEventListener('change', (e) => {
  themeType = (e.target as HTMLSelectElement).value as ThemeType;
  initChart();
});

(document.getElementById('sel-points') as HTMLSelectElement).addEventListener('change', (e) => {
  const count = parseInt((e.target as HTMLSelectElement).value, 10);
  currentCount = count;
  initChart();
});

// --- Button handlers ---

document.getElementById('btn-new-data')!.addEventListener('click', () => {
  initChart();
});

document.getElementById('btn-stream')!.addEventListener('click', () => {
  if (streamInterval) {
    clearInterval(streamInterval);
    streamInterval = null;
    document.getElementById('btn-stream')!.textContent = 'Stream Data';
    document.getElementById('btn-stream')!.classList.remove('active');
    return;
  }

  document.getElementById('btn-stream')!.textContent = 'Stop Stream';
  document.getElementById('btn-stream')!.classList.add('active');

  if (chartType === 'bar' || chartType === 'lollipop') {
    // Categorical streaming: 1 point per second
    streamInterval = setInterval(() => {
      if (!chart) return;
      lastTimestamp += 60_000;
      const x = new Float64Array([lastTimestamp]);
      const y = new Float64Array([50 + Math.random() * 400]);
      chart.appendData(x, y);
      currentCount += 1;
      document.getElementById('stat-points')!.textContent = formatCount(currentCount);
    }, 1000);
    return;
  }

  // Step/XY chart streaming: 100K points/sec
  const ptInterval = 1000 / 100_000;
  streamInterval = setInterval(() => {
    if (!chart) return;
    const batchSize = 10_000;
    const x = new Float64Array(batchSize);
    const y = new Float64Array(batchSize);
    for (let i = 0; i < batchSize; i++) {
      lastTimestamp += ptInterval;
      x[i] = lastTimestamp;
      const t = currentCount + i;
      if (dataStyle === 'oscilloscope' as DataStyle) {
        y[i] = 200 + Math.sin(t * 0.00005) * 50 + Math.sin(t * 0.0003) * 20 + (Math.random() - 0.5) * 4;
      } else {
        let val = financeBase;
        for (const w of financeWaves) {
          val += Math.sin(t * w.freq * Math.PI * 2 + w.phase) * w.amp;
        }
        val += (Math.random() - 0.5) * financeNoiseAmp;
        y[i] = Math.max(0, val);
      }
    }
    chart.appendData(x, y);
    currentCount += batchSize;
    document.getElementById('stat-points')!.textContent = formatCount(currentCount);
  }, 50);
});

document.getElementById('btn-fit')!.addEventListener('click', () => {
  if (chart) chart.fitData();
});

document.getElementById('btn-style')!.addEventListener('click', () => {
  const btn = document.getElementById('btn-style')!;
  if (dataStyle === 'finance') {
    dataStyle = 'oscilloscope';
    btn.textContent = 'Finance';
    btn.classList.add('active');
  } else {
    dataStyle = 'finance';
    btn.textContent = 'Oscilloscope';
    btn.classList.remove('active');
  }
  if (chartType === 'step') initChart();
});

// --- Init ---
initChart();
