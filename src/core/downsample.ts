/**
 * Largest-Triangle-Three-Buckets (LTTB) downsampling.
 * Reduces a dataset to `threshold` points while preserving visual shape.
 * Operates on typed arrays for maximum performance.
 *
 * Returns indices into the original arrays.
 */
export function lttb(
  x: Float64Array | Float32Array | number[],
  y: Float64Array | Float32Array | number[],
  count: number,
  threshold: number,
): Int32Array {
  if (threshold >= count || threshold < 3) {
    const indices = new Int32Array(count);
    for (let i = 0; i < count; i++) indices[i] = i;
    return indices;
  }

  const sampled = new Int32Array(threshold);
  let sampledIdx = 0;

  // Always include first point
  sampled[sampledIdx++] = 0;

  const bucketSize = (count - 2) / (threshold - 2);

  let prevSelected = 0;

  for (let i = 0; i < threshold - 2; i++) {
    // Calculate bucket range
    const bucketStart = Math.floor((i + 1) * bucketSize) + 1;
    const bucketEnd = Math.min(Math.floor((i + 2) * bucketSize) + 1, count - 1);

    // Calculate average of next bucket (for triangle area calculation)
    const nextBucketStart = Math.floor((i + 2) * bucketSize) + 1;
    const nextBucketEnd = Math.min(Math.floor((i + 3) * bucketSize) + 1, count - 1);

    let avgX = 0;
    let avgY = 0;
    const avgCount = nextBucketEnd - nextBucketStart;
    if (avgCount > 0) {
      for (let j = nextBucketStart; j < nextBucketEnd; j++) {
        avgX += x[j] as number;
        avgY += y[j] as number;
      }
      avgX /= avgCount;
      avgY /= avgCount;
    } else {
      avgX = x[count - 1] as number;
      avgY = y[count - 1] as number;
    }

    // Find point in current bucket with max triangle area
    const ax = x[prevSelected] as number;
    const ay = y[prevSelected] as number;

    let maxArea = -1;
    let maxIdx = bucketStart;

    for (let j = bucketStart; j < bucketEnd; j++) {
      const area = Math.abs(
        (ax - avgX) * ((y[j] as number) - ay) -
        (ax - (x[j] as number)) * (avgY - ay),
      );
      if (area > maxArea) {
        maxArea = area;
        maxIdx = j;
      }
    }

    sampled[sampledIdx++] = maxIdx;
    prevSelected = maxIdx;
  }

  // Always include last point
  sampled[sampledIdx++] = count - 1;

  return sampled;
}

/**
 * Viewport-aware downsampling.
 * First clips to viewport range, then applies LTTB.
 * Returns downsampled Float32Arrays ready for GPU upload.
 */
export function viewportDownsample(
  x: Float64Array | number[],
  y: Float64Array | number[],
  count: number,
  xMin: number,
  xMax: number,
  maxPoints: number,
  xOffset: number = 0,
): { dsX: Float32Array; dsY: Float32Array; dsCount: number } {
  // Binary search for viewport start/end indices
  let lo = 0;
  let hi = count - 1;

  // Find first index where x[i] >= xMin (include one point before for line continuity)
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if ((x[mid] as number) < xMin) lo = mid + 1;
    else hi = mid;
  }
  const startIdx = Math.max(0, lo - 1);

  lo = startIdx;
  hi = count - 1;
  // Find last index where x[i] <= xMax (include one point after)
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if ((x[mid] as number) > xMax) hi = mid - 1;
    else lo = mid;
  }
  const endIdx = Math.min(count - 1, hi + 1);

  const visibleCount = endIdx - startIdx + 1;

  if (visibleCount <= 0) {
    return { dsX: new Float32Array(0), dsY: new Float32Array(0), dsCount: 0 };
  }

  if (visibleCount <= maxPoints) {
    // No downsampling needed
    const dsX = new Float32Array(visibleCount);
    const dsY = new Float32Array(visibleCount);
    for (let i = 0; i < visibleCount; i++) {
      dsX[i] = (x[startIdx + i] as number) - xOffset;
      dsY[i] = y[startIdx + i] as number;
    }
    return { dsX, dsY, dsCount: visibleCount };
  }

  // Create sub-views and downsample
  const subX = x instanceof Float64Array ? x.subarray(startIdx, endIdx + 1) : x.slice(startIdx, endIdx + 1);
  const subY = y instanceof Float64Array ? y.subarray(startIdx, endIdx + 1) : y.slice(startIdx, endIdx + 1);

  const indices = lttb(subX, subY, visibleCount, maxPoints);
  const dsCount = indices.length;
  const dsX = new Float32Array(dsCount);
  const dsY = new Float32Array(dsCount);

  for (let i = 0; i < dsCount; i++) {
    dsX[i] = (subX[indices[i]] as number) - xOffset;
    dsY[i] = subY[indices[i]] as number;
  }

  return { dsX, dsY, dsCount };
}
