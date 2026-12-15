export type LayoutType = "grid" | "stage";

export interface RectLike {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface DragInfo {
  type: "col" | "row";
  index: number;
  pointerId: number;
  startSizes: number[];
  currentSizes: number[];
  baseColSizes: number[];
  baseRowSizes: number[];
  gridRect: DOMRect;
  colGap: number;
  rowGap: number;
  layout: LayoutType;
  cellRects: RectLike[];
  cells: HTMLElement[];
  lastX: number;
  lastY: number;
}

interface CellPlacement {
  col: number;
  row: number;
  colSpan: number;
}

interface TrackGeometry {
  starts: number[];
  lengths: number[];
}

// Accept a size array only when every entry is positive and the total stays finite.
export function isValidSizeArray(value: unknown): value is number[] {
  if (!Array.isArray(value)) return false;
  let total = 0;
  for (const size of value) {
    if (typeof size !== "number" || !Number.isFinite(size) || size <= 0) return false;
    total += size;
    if (!Number.isFinite(total)) return false;
  }
  return true;
}

function computeTrackGeometry(totalSize: number, sizes: number[], gap: number): TrackGeometry {
  const count = sizes.length;
  const total = sizes.reduce((a, b) => a + b, 0);
  if (
    count === 0 ||
    total <= 0 ||
    !Number.isFinite(total) ||
    totalSize <= 0 ||
    !Number.isFinite(totalSize) ||
    !Number.isFinite(gap)
  ) {
    return { starts: [], lengths: [] };
  }

  const available = Math.max(0, totalSize - gap * (count - 1));
  if (!Number.isFinite(available)) {
    return { starts: [], lengths: [] };
  }
  const lengths = sizes.map((size) => (available * size) / total);
  if (!lengths.every((length) => Number.isFinite(length))) {
    return { starts: [], lengths: [] };
  }
  const starts: number[] = [];
  let cursor = 0;

  for (let i = 0; i < count; i++) {
    if (!Number.isFinite(cursor)) {
      return { starts: [], lengths: [] };
    }
    starts.push(cursor);
    cursor += lengths[i] + gap;
    if (!Number.isFinite(cursor)) {
      return { starts: [], lengths: [] };
    }
  }

  return { starts, lengths };
}

function getCellPlacement(displayIndex: number, layout: LayoutType, cols: number): CellPlacement {
  const safeCols = Math.max(1, cols);
  if (layout === "stage") {
    if (displayIndex === 0) return { col: 0, row: 0, colSpan: safeCols };
    const order = displayIndex - 1;
    return {
      col: order % safeCols,
      row: 1 + Math.floor(order / safeCols),
      colSpan: 1,
    };
  }
  return {
    col: displayIndex % safeCols,
    row: Math.floor(displayIndex / safeCols),
    colSpan: 1,
  };
}

// Calculate divider position as a percentage of the total size.
export function getDividerPosition(sizes: number[], index: number): number {
  const safeSizes = Array.isArray(sizes) ? sizes : [1];
  const safeIndex = Math.max(0, Math.min(index, safeSizes.length - 1));

  const cumulativeFraction = safeSizes.slice(0, safeIndex + 1).reduce((a, b) => a + (b || 1), 0);
  const totalFraction = safeSizes.reduce((a, b) => a + (b || 1), 0);

  if (totalFraction <= 0 || !Number.isFinite(totalFraction) || !Number.isFinite(cumulativeFraction)) {
    return 50;
  }
  const position = (cumulativeFraction / totalFraction) * 100;
  return Number.isFinite(position) ? position : 50;
}

export interface DividerRange {
  min: number;
  max: number;
}

interface DividerDragMetrics {
  totalFraction: number;
  totalBeforeFrac: number;
  pairTotal: number;
  percentBefore: number;
  availablePercent: number;
  minFraction: number;
}

// Shared authoritative guard for whether a divider can move at all.
function getDividerDragMetrics(sizes: number[], index: number): DividerDragMetrics | null {
  if (index < 0 || index + 1 >= sizes.length) return null;
  if (sizes.some((size) => !Number.isFinite(size) || size <= 0)) return null;

  const totalFraction = sizes.reduce((a, b) => a + b, 0);
  if (totalFraction <= 0 || !Number.isFinite(totalFraction)) return null;

  const minFraction = 0.1 * totalFraction;
  const pairTotal = sizes[index] + sizes[index + 1];
  if (
    minFraction <= 0 ||
    !Number.isFinite(minFraction) ||
    !Number.isFinite(pairTotal) ||
    pairTotal <= minFraction
  ) {
    return null;
  }

  const totalBeforeFrac = sizes.slice(0, index).reduce((a, b) => a + b, 0);
  const percentBefore = (totalBeforeFrac / totalFraction) * 100;

  const totalAfterFrac = sizes.slice(index + 2).reduce((a, b) => a + b, 0);
  const percentAfter = (totalAfterFrac / totalFraction) * 100;

  const availablePercent = 100 - percentBefore - percentAfter;
  if (availablePercent <= 0 || !Number.isFinite(availablePercent)) return null;

  return {
    totalFraction,
    totalBeforeFrac,
    pairTotal,
    percentBefore,
    availablePercent,
    minFraction,
  };
}

// Calculate the reachable divider position range from the 10% track clamp.
export function getDividerRange(sizes: number[], index: number): DividerRange {
  const safeSizes = Array.isArray(sizes) && sizes.length > 0
    ? sizes.map((size) => size || 1)
    : [1];
  if (safeSizes.length < 2) return { min: 0, max: 100 };

  const safeIndex = Math.max(0, Math.min(index, safeSizes.length - 2));
  const total = safeSizes.reduce((a, b) => a + b, 0);
  if (total <= 0 || !Number.isFinite(total)) return { min: 0, max: 100 };

  const current = getDividerPosition(safeSizes, safeIndex);
  const dragMetrics = getDividerDragMetrics(safeSizes, safeIndex);
  if (!dragMetrics) {
    return Number.isFinite(current)
      ? { min: current, max: current }
      : { min: 0, max: 100 };
  }

  const before = dragMetrics.totalBeforeFrac;
  const pair = dragMetrics.pairTotal;
  const minTrack = dragMetrics.minFraction;
  if (
    !Number.isFinite(before) ||
    !Number.isFinite(pair) ||
    !Number.isFinite(minTrack)
  ) {
    return { min: 0, max: 100 };
  }
  const clampPercent = (value: number) => Math.max(0, Math.min(100, value));
  let reachableMin: number;
  let reachableMax: number;

  if (pair < minTrack * 2) {
    // When both tracks cannot reach 10%, the clamp fixes their pair at the boundary.
    const rawPosition = ((before + pair - minTrack) / dragMetrics.totalFraction) * 100;
    if (!Number.isFinite(rawPosition)) return { min: 0, max: 100 };
    const onlyPosition = clampPercent(rawPosition);
    if (!Number.isFinite(onlyPosition)) return { min: 0, max: 100 };
    reachableMin = onlyPosition;
    reachableMax = onlyPosition;
  } else {
    const rawMin = ((before + minTrack) / dragMetrics.totalFraction) * 100;
    const rawMax = ((before + pair - minTrack) / dragMetrics.totalFraction) * 100;
    if (!Number.isFinite(rawMin) || !Number.isFinite(rawMax)) {
      return { min: 0, max: 100 };
    }
    reachableMin = clampPercent(rawMin);
    reachableMax = clampPercent(rawMax);
    if (!Number.isFinite(reachableMin) || !Number.isFinite(reachableMax)) {
      return { min: 0, max: 100 };
    }
  }

  if (!Number.isFinite(current)) {
    return { min: reachableMin, max: reachableMax };
  }
  return {
    min: Math.min(reachableMin, current),
    max: Math.max(reachableMax, current),
  };
}

// Compute new sizes for the two cells around a dragged divider.
export function computeDraggedSizes(
  startSizes: number[],
  index: number,
  clientPos: number,
  gridStart: number,
  gridSize: number
): number[] {
  if (
    index < 0 ||
    index + 1 >= startSizes.length ||
    gridSize <= 0 ||
    !Number.isFinite(gridSize)
  ) {
    return [...startSizes];
  }

  const dragMetrics = getDividerDragMetrics(startSizes, index);
  if (!dragMetrics) return [...startSizes];

  const relativePos = clientPos - gridStart;
  const percentPos = Math.max(0, Math.min(100, (relativePos / gridSize) * 100));

  const currentPercent = percentPos - dragMetrics.percentBefore;
  const nextPercent = dragMetrics.availablePercent - currentPercent;

  const pairTotal = dragMetrics.pairTotal;
  const newCurrent = (currentPercent / dragMetrics.availablePercent) * pairTotal;
  const newNext = (nextPercent / dragMetrics.availablePercent) * pairTotal;

  const minFraction = dragMetrics.minFraction;
  let finalCurrent = newCurrent;
  let finalNext = newNext;

  if (finalCurrent < minFraction) {
    finalCurrent = minFraction;
    finalNext = pairTotal - minFraction;
  }
  if (finalNext < minFraction) {
    finalNext = minFraction;
    finalCurrent = pairTotal - minFraction;
  }
  if (
    !Number.isFinite(finalCurrent) ||
    !Number.isFinite(finalNext) ||
    !Number.isFinite(minFraction) ||
    finalCurrent <= 0 ||
    finalNext <= 0
  ) {
    return [...startSizes];
  }

  const newSizes = [...startSizes];
  newSizes[index] = finalCurrent;
  newSizes[index + 1] = finalNext;
  return newSizes;
}

// Resize with the same guarded sizing path as pointer drag for one 5% key step.
export function computeKeyboardResizedSizes(
  startSizes: number[],
  index: number,
  direction: -1 | 1
): number[] {
  if (!Array.isArray(startSizes) || index < 0 || index + 1 >= startSizes.length) {
    return Array.isArray(startSizes) ? [...startSizes] : [];
  }
  const current = getDividerPosition(startSizes, index);
  if (!Number.isFinite(current)) return [...startSizes];
  return computeDraggedSizes(startSizes, index, current + direction * 5, 0, 100);
}

// Compute compositor-only transforms that preview new track sizes without resizing iframes.
export function getPreviewTransforms(
  startRects: RectLike[],
  gridWidth: number,
  gridHeight: number,
  colSizes: number[],
  rowSizes: number[],
  colGap: number,
  rowGap: number,
  layout: LayoutType
): string[] {
  const cols = computeTrackGeometry(gridWidth, colSizes, colGap);
  const rows = computeTrackGeometry(gridHeight, rowSizes, rowGap);

  return startRects.map((start, displayIndex) => {
    const placement = getCellPlacement(displayIndex, layout, colSizes.length);
    const endCol = placement.col + placement.colSpan;

    if (
      placement.col < 0 ||
      endCol > cols.starts.length ||
      placement.row < 0 ||
      placement.row >= rows.starts.length ||
      !Number.isFinite(start.left) ||
      !Number.isFinite(start.top) ||
      !Number.isFinite(start.width) ||
      !Number.isFinite(start.height) ||
      start.width <= 0 ||
      start.height <= 0
    ) {
      return "";
    }

    const colStart = cols.starts[placement.col];
    const colEndStart = cols.starts[endCol - 1];
    const colEndLength = cols.lengths[endCol - 1];
    const rowStart = rows.starts[placement.row];
    const rowLength = rows.lengths[placement.row];
    if (
      !Number.isFinite(colStart) ||
      !Number.isFinite(colEndStart) ||
      !Number.isFinite(colEndLength) ||
      !Number.isFinite(rowStart) ||
      !Number.isFinite(rowLength)
    ) {
      return "";
    }

    const colEnd = colEndStart + colEndLength;
    const rowEnd = rowStart + rowLength;
    if (!Number.isFinite(colEnd) || !Number.isFinite(rowEnd)) return "";

    const targetWidth = colEnd - colStart;
    const targetHeight = rowEnd - rowStart;

    if (
      !Number.isFinite(targetWidth) ||
      !Number.isFinite(targetHeight) ||
      targetWidth < 0 ||
      targetHeight < 0
    ) {
      return "";
    }

    const dx = colStart - start.left;
    const dy = rowStart - start.top;
    const sx = targetWidth / start.width;
    const sy = targetHeight / start.height;

    if (
      !Number.isFinite(dx) ||
      !Number.isFinite(dy) ||
      !Number.isFinite(sx) ||
      !Number.isFinite(sy)
    ) {
      return "";
    }

    if (
      Math.abs(dx) < 0.01 &&
      Math.abs(dy) < 0.01 &&
      Math.abs(sx - 1) < 0.0001 &&
      Math.abs(sy - 1) < 0.0001
    ) {
      return "";
    }

    return `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`;
  });
}
