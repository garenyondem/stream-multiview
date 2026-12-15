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

function computeTrackGeometry(totalSize: number, sizes: number[], gap: number): TrackGeometry {
  const count = sizes.length;
  const total = sizes.reduce((a, b) => a + b, 0);
  if (count === 0 || total <= 0 || totalSize <= 0) {
    return { starts: [], lengths: [] };
  }

  const available = Math.max(0, totalSize - gap * (count - 1));
  const lengths = sizes.map((size) => (available * size) / total);
  const starts: number[] = [];
  let cursor = 0;

  for (let i = 0; i < count; i++) {
    starts.push(cursor);
    cursor += lengths[i] + gap;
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

  if (totalFraction <= 0) return 50;
  return (cumulativeFraction / totalFraction) * 100;
}

// Compute new sizes for the two cells around a dragged divider.
export function computeDraggedSizes(
  startSizes: number[],
  index: number,
  clientPos: number,
  gridStart: number,
  gridSize: number
): number[] {
  if (index < 0 || index + 1 >= startSizes.length || gridSize <= 0) {
    return [...startSizes];
  }

  const totalFraction = startSizes.reduce((a, b) => a + b, 0);
  if (totalFraction <= 0) return [...startSizes];

  const relativePos = clientPos - gridStart;
  const percentPos = Math.max(0, Math.min(100, (relativePos / gridSize) * 100));

  const totalBeforeFrac = startSizes.slice(0, index).reduce((a, b) => a + b, 0);
  const percentBefore = (totalBeforeFrac / totalFraction) * 100;

  const totalAfterFrac = startSizes.slice(index + 2).reduce((a, b) => a + b, 0);
  const percentAfter = (totalAfterFrac / totalFraction) * 100;

  const availablePercent = 100 - percentBefore - percentAfter;
  if (availablePercent <= 0) return [...startSizes];

  const currentPercent = percentPos - percentBefore;
  const nextPercent = availablePercent - currentPercent;

  const newCurrent = (currentPercent / availablePercent) * (startSizes[index] + startSizes[index + 1]);
  const newNext = (nextPercent / availablePercent) * (startSizes[index] + startSizes[index + 1]);

  const minFraction = 0.1 * totalFraction;
  let finalCurrent = newCurrent;
  let finalNext = newNext;

  if (finalCurrent < minFraction) {
    finalCurrent = minFraction;
    finalNext = (startSizes[index] + startSizes[index + 1]) - minFraction;
  }
  if (finalNext < minFraction) {
    finalNext = minFraction;
    finalCurrent = (startSizes[index] + startSizes[index + 1]) - minFraction;
  }

  const newSizes = [...startSizes];
  newSizes[index] = finalCurrent;
  newSizes[index + 1] = finalNext;
  return newSizes;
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
      start.width <= 0 ||
      start.height <= 0
    ) {
      return "";
    }

    const colStart = cols.starts[placement.col];
    const colEnd = cols.starts[endCol - 1] + cols.lengths[endCol - 1];
    const rowStart = rows.starts[placement.row];
    const rowEnd = rows.starts[placement.row] + rows.lengths[placement.row];
    const targetWidth = colEnd - colStart;
    const targetHeight = rowEnd - rowStart;

    if (targetWidth < 0 || targetHeight < 0) return "";

    const dx = colStart - start.left;
    const dy = rowStart - start.top;
    const sx = targetWidth / start.width;
    const sy = targetHeight / start.height;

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
