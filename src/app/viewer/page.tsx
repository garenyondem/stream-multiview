"use client";

import { useStreams } from "@/lib/stream-context";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useCallback, useMemo } from "react";
import { extractVideoId, decodeStreamData, encodeStreamData, StreamData } from "@/lib/share-utils";
import {
  computeDraggedSizes,
  computeKeyboardResizedSizes,
  getDividerPosition,
  getDividerRange,
  getPreviewTransforms,
  isValidSizeArray,
  DragInfo,
  LayoutType,
  RectLike,
} from "@/lib/resize-utils";

function finiteAriaValue(value: number): number | undefined {
  return Number.isFinite(value) ? value : undefined;
}

function syncHandleAria(handle: HTMLElement, position: number, range: { min: number; max: number }) {
  const nowValue = finiteAriaValue(position);
  const minValue = finiteAriaValue(range.min);
  const maxValue = finiteAriaValue(range.max);
  const nextNow = nowValue === undefined ? undefined : String(nowValue);
  const nextMin = minValue === undefined ? undefined : String(minValue);
  const nextMax = maxValue === undefined ? undefined : String(maxValue);
  if (nextNow !== undefined && handle.getAttribute("aria-valuenow") !== nextNow) {
    handle.setAttribute("aria-valuenow", nextNow);
  }
  if (nextMin !== undefined && handle.getAttribute("aria-valuemin") !== nextMin) {
    handle.setAttribute("aria-valuemin", nextMin);
  }
  if (nextMax !== undefined && handle.getAttribute("aria-valuemax") !== nextMax) {
    handle.setAttribute("aria-valuemax", nextMax);
  }
}

// Parse shared data from URL on first render (avoids useSearchParams issues)
// Always returns valid StreamData with defaults
function parseSharedDataFromUrl(): StreamData {
  if (typeof window === "undefined") {
    return { videoIds: [], colSizes: [], rowSizes: [], layout: "grid", stageIndex: 0 };
  }
  const params = new URLSearchParams(window.location.search);
  const encodedData = params.get("data") || "";
  return decodeStreamData(encodedData);
}

export default function Viewer() {
  const { streamCount, streamUrls, setStreamUrls, setStreamCount } = useStreams();
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const gridRef = useRef<HTMLDivElement>(null);
  const iframeRefs = useRef<(HTMLIFrameElement | null)[]>([]);
  const hasRestored = useRef(false);
  const rafId = useRef<number | null>(null);
  const pendingPointerEvent = useRef<{ clientX: number; clientY: number } | null>(null);

  const sharedData = useMemo(() => parseSharedDataFromUrl(), []);

  const [colSizes, setColSizes] = useState<number[]>(() =>
    isValidSizeArray(sharedData.colSizes) ? [...sharedData.colSizes] : []
  );
  const [rowSizes, setRowSizes] = useState<number[]>(() =>
    isValidSizeArray(sharedData.rowSizes) ? [...sharedData.rowSizes] : []
  );
  const [layout, setLayout] = useState<LayoutType>(() =>
    sharedData.layout === "stage" ? "stage" : "grid"
  );
  const [stageIndex, setStageIndex] = useState<number>(() =>
    typeof sharedData.stageIndex === "number" && !isNaN(sharedData.stageIndex)
      ? Math.max(0, sharedData.stageIndex)
      : 0
  );
  const [showShareDialog, setShowShareDialog] = useState(false);
  const [showLayoutMenu, setShowLayoutMenu] = useState(false);
  const [copied, setCopied] = useState(false);

  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    setMounted(true);
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  // Restore streams from shared data once on mount
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (hasRestored.current) return;

    const hasSharedData = sharedData.videoIds.length > 0;

    if (hasSharedData) {
      const restoredUrls = sharedData.videoIds.map(
        (id: string) => `https://youtube.com/embed/${id}`
      );
      setStreamUrls(restoredUrls);
      setStreamCount(restoredUrls.length);
      setLayout(sharedData.layout);
      setStageIndex(sharedData.stageIndex);
      if (isValidSizeArray(sharedData.colSizes) && sharedData.colSizes.length > 0) {
        setColSizes([...sharedData.colSizes]);
      }
      if (isValidSizeArray(sharedData.rowSizes) && sharedData.rowSizes.length > 0) {
        setRowSizes([...sharedData.rowSizes]);
      }
    }

    hasRestored.current = true;
  }, [sharedData, setStreamUrls, setStreamCount, setColSizes, setRowSizes]);
  /* eslint-enable react-hooks/set-state-in-effect */

  // Redirect if no streams configured and no shared data
  useEffect(() => {
    const hasSharedData = typeof window !== "undefined" && 
      new URLSearchParams(window.location.search).has("data");
    if (mounted && streamUrls.every((url) => url === "") && !hasSharedData) {
      router.push("/");
    }
  }, [mounted, streamUrls, router]);

  // Calculate number of active streams
  const activeUrls = streamUrls.filter((url) => typeof url === "string" && url.trim() !== "");
  const activeCount = Math.max(activeUrls.length, streamCount || 0);

  // Calculate optimal grid dimensions based on count (for bottom row in stage mode)
  const getBottomGridDimensions = (count: number): { cols: number; rows: number } => {
    if (count <= 1) return { cols: 1, rows: 1 };
    if (count === 2) return { cols: 2, rows: 1 };
    if (count <= 4) return { cols: 2, rows: 2 };
    if (count <= 6) return { cols: 3, rows: 2 };
    if (count <= 9) return { cols: 3, rows: 3 };
    return { cols: 4, rows: 3 };
  };

  const getGridDimensions = (count: number): { cols: number; rows: number } => {
    if (count <= 1) return { cols: 1, rows: 1 };
    if (count === 2) return { cols: 2, rows: 1 };
    if (count <= 4) return { cols: 2, rows: 2 };
    if (count <= 6) return { cols: 3, rows: 2 };
    if (count <= 9) return { cols: 3, rows: 3 };
    return { cols: 4, rows: 3 };
  };

  const { cols: gridCols, rows: gridRows } = useMemo(() => {
    if (layout === "stage") {
      const bottomCount = activeCount - 1;
      if (bottomCount <= 0) return { cols: 1, rows: 1 };
      const dims = getBottomGridDimensions(bottomCount);
      return { cols: dims.cols, rows: 1 + dims.rows }; // +1 for stage row
    }
    return getGridDimensions(activeCount);
  }, [activeCount, layout]);

  // Get effective sizes (padded with 1s if needed)
  // Always returns valid arrays with positive numbers
  const effectiveColSizes = useMemo(() => {
    const safeGridCols = Math.max(1, gridCols || 1);
    const validSizes = isValidSizeArray(colSizes) ? colSizes : [];

    if (validSizes.length >= safeGridCols) {
      return validSizes.slice(0, safeGridCols);
    }
    return [...validSizes, ...Array(safeGridCols - validSizes.length).fill(1)];
  }, [colSizes, gridCols]);

  const effectiveRowSizes = useMemo(() => {
    const safeGridRows = Math.max(1, gridRows || 1);
    const validSizes = isValidSizeArray(rowSizes) ? rowSizes : [];

    if (layout === "stage") {
      // For stage layout: first row is stage (2x), bottom rows are equal
      const bottomRowCount = safeGridRows - 1;
      if (bottomRowCount <= 0) return [3];
      const bottomSize = validSizes.length > 1 ? validSizes.slice(1) : Array(bottomRowCount).fill(1);
      const stageSize = validSizes.length > 0 ? validSizes[0] : 2;
      return [stageSize, ...bottomSize].slice(0, safeGridRows);
    }

    if (validSizes.length >= safeGridRows) {
      return validSizes.slice(0, safeGridRows);
    }
    return [...validSizes, ...Array(safeGridRows - validSizes.length).fill(1)];
  }, [rowSizes, gridRows, layout]);

  // Drag state - minimal React state, mostly refs for performance
  const [draggingHandle, setDraggingHandle] = useState<{ type: "col" | "row"; index: number } | null>(null);
  const isDragging = draggingHandle !== null;
  const dragInfo = useRef<DragInfo | null>(null);

  // Refs to DOM elements for direct manipulation
  const colHandleRefs = useRef<(HTMLDivElement | null)[]>([]);
  const rowHandleRefs = useRef<(HTMLDivElement | null)[]>([]);

  const getEmbedUrl = (videoId: string): string => {
    return `https://www.youtube.com/embed/${videoId}?autoplay=1&mute=1&enablejsapi=1&rel=0`;
  };

  const handleBack = () => {
    router.push("/");
  };

  const handleClear = () => {
    setStreamUrls(Array(streamCount).fill(""));
    router.push("/");
  };

  const handleRefresh = () => {
    // Reload all iframes by resetting their src
    iframeRefs.current.forEach((iframe, index) => {
      const url = streamUrls[index];
      if (iframe && typeof url === "string" && url.trim()) {
        const videoId = extractVideoId(url);
        if (videoId) {
          iframe.src = getEmbedUrl(videoId);
        }
      }
    });
  };

  const switchLayout = (newLayout: LayoutType) => {
    setLayout(newLayout);
    setShowLayoutMenu(false);

    const newGridDims = newLayout === "stage"
      ? (() => {
          const bottomCount = activeCount - 1;
          if (bottomCount <= 0) return { cols: 1, rows: 1 };
          const dims = getBottomGridDimensions(bottomCount);
          return { cols: dims.cols, rows: 1 + dims.rows };
        })()
      : getGridDimensions(activeCount);

    setColSizes(Array(newGridDims.cols).fill(1));
    setRowSizes(
      newLayout === "stage" && newGridDims.rows > 1
        ? [2, ...Array(newGridDims.rows - 1).fill(1)]
        : Array(newGridDims.rows).fill(1)
    );
  };

  const moveToStage = (index: number) => {
    setStageIndex(index);
  };

  const syncUrlToState = useCallback(() => {
    const safeStreamUrls = Array.isArray(streamUrls) ? streamUrls : [];
    const videoIds = safeStreamUrls
      .map(url => extractVideoId(url))
      .filter(id => id.length > 0);

    if (videoIds.length === 0) return;

    const streamData: StreamData = {
      videoIds,
      colSizes: isValidSizeArray(colSizes) ? [...colSizes] : [],
      rowSizes: isValidSizeArray(rowSizes) ? [...rowSizes] : [],
      layout,
      stageIndex,
    };

    window.history.replaceState(null, "", `/viewer?data=${encodeStreamData(streamData)}`);
  }, [streamUrls, colSizes, rowSizes, layout, stageIndex]);

  // Sync URL to state whenever layout, sizes, or streams change
  useEffect(() => {
    if (!mounted || !hasRestored.current) return;
    syncUrlToState();
  }, [mounted, syncUrlToState]);

  // Update divider positions directly via DOM during column or row drags
  const applyHandlePositions = useCallback((nextColSizes: number[], nextRowSizes: number[], dragLayout: LayoutType) => {
    const rowTotal = nextRowSizes.reduce((a, b) => a + b, 0);
    const stageTopPercent = dragLayout === "stage" && rowTotal > 0
      ? (nextRowSizes[0] / rowTotal) * 100
      : 0;

    for (let i = 0; i < nextColSizes.length - 1; i++) {
      const handle = colHandleRefs.current[i];
      if (!handle) continue;
      handle.style.left = `${getDividerPosition(nextColSizes, i)}%`;
      if (dragLayout === "stage") {
        handle.style.top = `${stageTopPercent}%`;
      }
    }

    for (let i = 0; i < nextRowSizes.length - 1; i++) {
      const handle = rowHandleRefs.current[i];
      if (handle) {
        handle.style.top = `${getDividerPosition(nextRowSizes, i)}%`;
      }
    }
  }, []);

  // Move handles with transforms during drag so no layout is needed per frame
  const applyHandlePreview = useCallback((
    info: DragInfo,
    nextColSizes: number[],
    nextRowSizes: number[]
  ) => {
    const { gridRect, baseColSizes, baseRowSizes, layout: dragLayout } = info;
    const baseRowTotal = baseRowSizes.reduce((a, b) => a + b, 0);
    const nextRowTotal = nextRowSizes.reduce((a, b) => a + b, 0);
    const baseStageTop = dragLayout === "stage" && baseRowTotal > 0
      ? (baseRowSizes[0] / baseRowTotal) * 100
      : 0;
    const nextStageTop = dragLayout === "stage" && nextRowTotal > 0
      ? (nextRowSizes[0] / nextRowTotal) * 100
      : 0;
    const stageDy = ((nextStageTop - baseStageTop) / 100) * gridRect.height;

    for (let i = 0; i < nextColSizes.length - 1; i++) {
      const handle = colHandleRefs.current[i];
      if (!handle) continue;
      const targetLeft = getDividerPosition(nextColSizes, i);
      const baseLeft = getDividerPosition(baseColSizes, i);
      const dx = ((targetLeft - baseLeft) / 100) * gridRect.width;
      const dy = dragLayout === "stage" ? stageDy : 0;
      const nextTransform = Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01
        ? ""
        : `translate3d(${dx}px, ${dy}px, 0)`;
      if (handle.style.transform !== nextTransform) {
        handle.style.transform = nextTransform;
      }
      syncHandleAria(handle, targetLeft, getDividerRange(nextColSizes, i));
    }

    for (let i = 0; i < nextRowSizes.length - 1; i++) {
      const handle = rowHandleRefs.current[i];
      if (!handle) continue;
      const targetTop = getDividerPosition(nextRowSizes, i);
      const baseTop = getDividerPosition(baseRowSizes, i);
      const dy = ((targetTop - baseTop) / 100) * gridRect.height;
      const nextTransform = Math.abs(dy) < 0.01 ? "" : `translate3d(0px, ${dy}px, 0)`;
      if (handle.style.transform !== nextTransform) {
        handle.style.transform = nextTransform;
      }
      syncHandleAria(handle, targetTop, getDividerRange(nextRowSizes, i));
    }
  }, []);

  // Preview new track sizes using transforms so iframe layout sizes stay fixed
  const applyPreview = useCallback((info: DragInfo, clientX: number, clientY: number) => {
    const {
      type,
      index,
      startSizes,
      gridRect,
      baseColSizes,
      baseRowSizes,
      colGap,
      rowGap,
      layout: dragLayout,
      cellRects,
      cells,
    } = info;

    const newSizes = computeDraggedSizes(
      startSizes,
      index,
      type === "col" ? clientX : clientY,
      type === "col" ? gridRect.left : gridRect.top,
      type === "col" ? gridRect.width : gridRect.height
    );

    info.currentSizes = newSizes;
    info.lastX = clientX;
    info.lastY = clientY;

    const nextColSizes = type === "col" ? newSizes : baseColSizes;
    const nextRowSizes = type === "row" ? newSizes : baseRowSizes;

    const transforms = getPreviewTransforms(
      cellRects,
      gridRect.width,
      gridRect.height,
      nextColSizes,
      nextRowSizes,
      colGap,
      rowGap,
      dragLayout
    );

    for (let i = 0; i < cells.length; i++) {
      const nextTransform = transforms[i] || "";
      if (cells[i].style.transform !== nextTransform) {
        cells[i].style.transform = nextTransform;
      }
    }

    applyHandlePreview(info, nextColSizes, nextRowSizes);
  }, [applyHandlePreview]);

  // Pointer move handler - uses RAF for smooth updates
  const processPointerMove = useCallback(() => {
    rafId.current = null;
    const pending = pendingPointerEvent.current;
    pendingPointerEvent.current = null;
    if (!pending || !dragInfo.current) return;
    applyPreview(dragInfo.current, pending.clientX, pending.clientY);
  }, [applyPreview]);

  const handlePointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const info = dragInfo.current;
    if (!info || e.pointerId !== info.pointerId) return;
    pendingPointerEvent.current = { clientX: e.clientX, clientY: e.clientY };
    if (rafId.current === null) {
      rafId.current = requestAnimationFrame(processPointerMove);
    }
  }, [processPointerMove]);

  // Handle resize start (mouse, pen, and touch via Pointer Events)
  const handleResizeStart = useCallback((type: "col" | "row", index: number, e: React.PointerEvent<HTMLDivElement>) => {
    if (dragInfo.current) return;
    if (!e.isPrimary) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    if (!gridRef.current) return;

    const gridEl = gridRef.current;
    const rect = gridEl.getBoundingClientRect();
    const sizes = type === "col" ? effectiveColSizes : effectiveRowSizes;
    const computedStyle = window.getComputedStyle(gridEl);
    const colGap = parseFloat(computedStyle.columnGap) || 0;
    const rowGap = parseFloat(computedStyle.rowGap) || 0;
    const cells = Array.from(gridEl.children).filter(
      (child): child is HTMLElement => child instanceof HTMLElement
    );
    const cellRects: RectLike[] = cells.map((cell) => {
      const cellRect = cell.getBoundingClientRect();
      return {
        left: cellRect.left - rect.left,
        top: cellRect.top - rect.top,
        width: cellRect.width,
        height: cellRect.height,
      };
    });

    for (const cell of cells) {
      cell.style.transformOrigin = "top left";
    }

    dragInfo.current = {
      type,
      index,
      pointerId: e.pointerId,
      startSizes: [...sizes],
      currentSizes: [...sizes],
      baseColSizes: [...effectiveColSizes],
      baseRowSizes: [...effectiveRowSizes],
      gridRect: rect,
      colGap,
      rowGap,
      layout,
      cellRects,
      cells,
      lastX: e.clientX,
      lastY: e.clientY,
    };

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Pointer capture is optional; dragging still works inside the handle.
    }

    setDraggingHandle({ type, index });
  }, [effectiveColSizes, effectiveRowSizes, layout]);

  const handleResizeKeyDown = useCallback((type: "col" | "row", index: number, e: React.KeyboardEvent) => {
    if (!(e.key === "ArrowLeft" || e.key === "ArrowRight" || e.key === "ArrowUp" || e.key === "ArrowDown")) return;
    e.preventDefault();
    e.stopPropagation();

    const sizes = type === "col" ? effectiveColSizes : effectiveRowSizes;
    const direction: -1 | 1 = (e.key === "ArrowLeft" || e.key === "ArrowUp") ? -1 : 1;
    const newSizes = computeKeyboardResizedSizes(sizes, index, direction);
    if (newSizes.every((size, i) => size === sizes[i])) return;

    if (type === "col") setColSizes(newSizes);
    else setRowSizes(newSizes);
  }, [effectiveColSizes, effectiveRowSizes, setColSizes, setRowSizes]);


  const finishDrag = useCallback((clientX?: number, clientY?: number) => {
    const info = dragInfo.current;
    if (!info) return;
    dragInfo.current = null;

    if (rafId.current !== null) {
      cancelAnimationFrame(rafId.current);
      rafId.current = null;
    }

    const pending = pendingPointerEvent.current;
    pendingPointerEvent.current = null;

    if (typeof clientX === "number" && typeof clientY === "number") {
      if (clientX !== info.lastX || clientY !== info.lastY) {
        applyPreview(info, clientX, clientY);
      }
    } else if (pending && (pending.clientX !== info.lastX || pending.clientY !== info.lastY)) {
      applyPreview(info, pending.clientX, pending.clientY);
    }

    const {
      type,
      index,
      currentSizes,
      baseColSizes,
      baseRowSizes,
      pointerId,
      layout: dragLayout,
    } = info;
    const nextColSizes = type === "col" ? currentSizes : baseColSizes;
    const nextRowSizes = type === "row" ? currentSizes : baseRowSizes;

    // Commit final track sizes to the DOM before the React render.
    const gridEl = gridRef.current;
    if (gridEl) {
      gridEl.style.gridTemplateColumns = nextColSizes.map(s => `${s}fr`).join(" ");
      gridEl.style.gridTemplateRows = nextRowSizes.map(s => `${s}fr`).join(" ");
      for (const cell of Array.from(gridEl.children)) {
        if (cell instanceof HTMLElement) {
          cell.style.transform = "";
          cell.style.transformOrigin = "";
        }
      }
    }

    for (const handle of [...colHandleRefs.current, ...rowHandleRefs.current]) {
      if (handle) handle.style.transform = "";
    }
    applyHandlePositions(nextColSizes, nextRowSizes, dragLayout);

    const refs = type === "col" ? colHandleRefs : rowHandleRefs;
    const handle = refs.current[index];
    if (handle) {
      try {
        if (handle.hasPointerCapture(pointerId)) {
          handle.releasePointerCapture(pointerId);
        }
      } catch {
        // Ignore if the browser already released the pointer.
      }
    }

    if (type === "col") {
      setColSizes([...currentSizes]);
    } else {
      setRowSizes([...currentSizes]);
    }

    setDraggingHandle(null);
  }, [applyHandlePositions, applyPreview, setColSizes, setRowSizes]);

  const handlePointerUp = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const info = dragInfo.current;
    if (!info || e.pointerId !== info.pointerId) return;
    finishDrag(e.clientX, e.clientY);
  }, [finishDrag]);

  const handlePointerCancel = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const info = dragInfo.current;
    if (!info || e.pointerId !== info.pointerId) return;
    finishDrag();
  }, [finishDrag]);

  const handleLostPointerCapture = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const info = dragInfo.current;
    if (!info || e.pointerId !== info.pointerId) return;
    finishDrag();
  }, [finishDrag]);

  const resetSizes = () => {
    if (layout === "stage") {
      const bottomRowCount = gridRows - 1;
      setColSizes(Array(gridCols).fill(1));
      setRowSizes(bottomRowCount > 0 ? [2, ...Array(bottomRowCount).fill(1)] : [3]);
    } else {
      setColSizes(Array(gridCols).fill(1));
      setRowSizes(Array(gridRows).fill(1));
    }
  };

  // Generate grid template strings
  const gridTemplateColumns = effectiveColSizes.map(s => `${s}fr`).join(" ");
  const gridTemplateRows = effectiveRowSizes.map(s => `${s}fr`).join(" ");

  // Get displayed streams based on layout
  // Always returns array with valid stream items
  const getDisplayedStreams = (): Array<{ url: string; index: number }> => {
    const safeStreamUrls = Array.isArray(streamUrls) ? streamUrls : [];
    const safeActiveCount = Math.max(0, activeCount || 0);
    const safeStageIndex = Math.max(0, Math.min(stageIndex, safeActiveCount - 1));
    
    if (layout === "grid") {
      return safeStreamUrls
        .slice(0, safeActiveCount)
        .map((url, index) => ({ url: url || "", index }));
    }
    
    // Stage layout: stage stream first, then remaining streams
    const allStreams = safeStreamUrls
      .slice(0, safeActiveCount)
      .map((url, index) => ({ url: url || "", index }));
    
    if (allStreams.length === 0) return [];
    
    const stageStream = allStreams[safeStageIndex] || allStreams[0];
    const otherStreams = allStreams.filter((_, i) => i !== safeStageIndex);
    return [stageStream, ...otherStreams];
  };

  // Check if an index is the stage position
  const isStagePosition = (displayIndex: number) => {
    return layout === "stage" && displayIndex === 0;
  };

  // Get original index from display position
  const getOriginalIndex = (displayIndex: number): number => {
    const safeDisplayIndex = Math.max(0, displayIndex);
    const safeActiveCount = Math.max(0, activeCount || 0);
    const safeStageIndex = Math.max(0, Math.min(stageIndex, safeActiveCount - 1));
    
    if (layout === "grid") return safeDisplayIndex;
    if (safeDisplayIndex === 0) return safeStageIndex;
    
    // Map display index back to original index
    const allIndices = Array.from({ length: safeActiveCount }, (_, i) => i);
    const otherIndices = allIndices.filter(i => i !== safeStageIndex);
    const resultIndex = otherIndices[safeDisplayIndex - 1];
    
    return typeof resultIndex === "number" ? resultIndex : safeDisplayIndex;
  };

  if (!mounted) {
    return (
      <main className="h-screen w-screen bg-black flex items-center justify-center">
        <div className="text-neutral-400">Loading...</div>
      </main>
    );
  }

  const displayedStreams = getDisplayedStreams();

  return (
    <main className="h-screen w-screen bg-black flex flex-col overflow-hidden">
      {/* Minimal Header */}
      <header className="bg-neutral-900/90 border-b border-neutral-800 px-4 py-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 shrink-0 z-10">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
          <h1 className="text-sm font-semibold text-white">Stream MultiView</h1>
          <span className="text-xs text-neutral-500">
            {activeCount} stream{activeCount !== 1 ? "s" : ""}
          </span>
          {layout === "stage" && (
            <span className="text-xs px-2 py-0.5 bg-purple-600/30 text-purple-400 rounded">
              Stage Mode
            </span>
          )}
        </div>
        <div className="flex w-full min-w-0 flex-wrap items-center gap-2 sm:w-auto">
          {/* Layout Selector */}
          <div className="relative">
            <button
              onClick={() => setShowLayoutMenu(!showLayoutMenu)}
              className="px-3 py-1.5 bg-neutral-800 hover:bg-neutral-700 text-white text-xs font-medium rounded transition-colors flex items-center gap-1.5"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
                <line x1="3" y1="9" x2="21" y2="9"></line>
                <line x1="9" y1="21" x2="9" y2="9"></line>
              </svg>
              Layout
            </button>
            {showLayoutMenu && (
              <div className="absolute left-0 top-full mt-2 w-48 bg-neutral-800 border border-neutral-700 rounded-lg shadow-xl z-50 p-2 md:left-auto md:right-0">
                <button
                  onClick={() => switchLayout("grid")}
                  className={`w-full px-3 py-2 text-left text-xs rounded transition-colors flex items-center gap-2 ${
                    layout === "grid" ? "bg-neutral-700 text-white" : "text-neutral-300 hover:bg-neutral-700"
                  }`}
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="3" width="7" height="7"></rect>
                    <rect x="14" y="3" width="7" height="7"></rect>
                    <rect x="14" y="14" width="7" height="7"></rect>
                    <rect x="3" y="14" width="7" height="7"></rect>
                  </svg>
                  Grid (Equal)
                </button>
                <button
                  onClick={() => switchLayout("stage")}
                  className={`w-full px-3 py-2 text-left text-xs rounded transition-colors flex items-center gap-2 mt-1 ${
                    layout === "stage" ? "bg-purple-600/30 text-purple-400" : "text-neutral-300 hover:bg-neutral-700"
                  }`}
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="3" width="18" height="10"></rect>
                    <rect x="3" y="16" width="5" height="5"></rect>
                    <rect x="9.5" y="16" width="5" height="5"></rect>
                    <rect x="16" y="16" width="5" height="5"></rect>
                  </svg>
                  Stage + Grid
                </button>
              </div>
            )}
          </div>

          {(colSizes.length > 0 || rowSizes.length > 0) && (
            <button
              onClick={resetSizes}
              className="px-3 py-1.5 bg-neutral-800 hover:bg-neutral-700 text-white text-xs font-medium rounded transition-colors"
            >
              Reset Layout
            </button>
          )}
          <button
            onClick={handleRefresh}
            className="px-3 py-1.5 bg-blue-600/20 hover:bg-blue-600/30 text-blue-400 text-xs font-medium rounded transition-colors border border-blue-600/30 flex items-center gap-1.5"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="23 4 23 10 17 10"></polyline>
              <polyline points="1 20 1 14 7 14"></polyline>
              <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"></path>
            </svg>
            Refresh
          </button>
          <div className="relative">
            <button
              onClick={() => setShowShareDialog(!showShareDialog)}
              className="px-3 py-1.5 bg-green-600/20 hover:bg-green-600/30 text-green-400 text-xs font-medium rounded transition-colors border border-green-600/30 flex items-center gap-1.5"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="18" cy="5" r="3"></circle>
                <circle cx="6" cy="12" r="3"></circle>
                <circle cx="18" cy="19" r="3"></circle>
                <line x1="8.59" y1="13.51" x2="15.42" y2="17.49"></line>
                <line x1="15.41" y1="6.51" x2="8.59" y2="10.49"></line>
              </svg>
              Share
            </button>
            {showShareDialog && (
              <div className="fixed left-4 right-4 top-28 w-auto bg-neutral-800 border border-neutral-700 rounded-lg shadow-xl z-50 p-3 sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-2 sm:w-80">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-medium text-white">Share this layout</span>
                  <button
                    onClick={() => setShowShareDialog(false)}
                    className="text-neutral-400 hover:text-white"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="18" y1="6" x2="6" y2="18"></line>
                      <line x1="6" y1="6" x2="18" y2="18"></line>
                    </svg>
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={typeof window !== "undefined" ? window.location.href : ""}
                    readOnly
                    className="flex-1 bg-neutral-900 border border-neutral-700 rounded px-2 py-1.5 text-xs text-neutral-300 truncate"
                  />
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(window.location.href);
                      setCopied(true);
                      setTimeout(() => setCopied(false), 2000);
                    }}
                    className="px-2 py-1.5 bg-green-600/20 hover:bg-green-600/30 text-green-400 rounded transition-colors"
                    title="Copy to clipboard"
                  >
                    {copied ? (
                      <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="20 6 9 17 4 12"></polyline>
                      </svg>
                    ) : (
                      <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                        <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
                      </svg>
                    )}
                  </button>
                </div>
                <p className="text-[10px] text-neutral-500 mt-2">
                  Anyone with this link can view these streams with your exact layout.
                </p>
              </div>
            )}
          </div>
          <button
            onClick={handleBack}
            className="px-3 py-1.5 bg-neutral-800 hover:bg-neutral-700 text-white text-xs font-medium rounded transition-colors"
          >
            Edit
          </button>
          <button
            onClick={handleClear}
            className="px-3 py-1.5 bg-red-600/20 hover:bg-red-600/30 text-red-400 text-xs font-medium rounded transition-colors border border-red-600/30"
          >
            Clear
          </button>
        </div>
      </header>

      {/* Stream Grid Container */}
      <div className="flex-1 relative">
        {/* Vertical Resize Handles */}
        {gridCols > 1 && (
          <div className="absolute inset-0 pointer-events-none z-20">
            {Array.from({ length: gridCols - 1 }, (_, i) => {
              const leftPercent = getDividerPosition(effectiveColSizes, i);
              const colRange = getDividerRange(effectiveColSizes, i);
              
              // In stage mode, vertical dividers should only span the bottom grid area
              const isStageMode = layout === "stage";
              const firstRowHeightPercent = isStageMode && effectiveRowSizes.length > 0
                ? (effectiveRowSizes[0] / effectiveRowSizes.reduce((a, b) => a + b, 0)) * 100
                : 0;
              
              return (
                <div
                  key={`v-${i}`}
                  ref={el => { colHandleRefs.current[i] = el; }}
                  data-dragging={draggingHandle?.type === "col" && draggingHandle.index === i ? "true" : undefined}
                  className="divider-handle absolute bottom-0 w-6 -ml-3 cursor-col-resize pointer-events-auto z-30 transition-none touch-none"
                  style={{ 
                    left: `${leftPercent}%`,
                    top: isStageMode ? `${firstRowHeightPercent}%` : '0%',
                  }}
                  onPointerDown={(e) => handleResizeStart("col", i, e)}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerCancel}
                  onLostPointerCapture={handleLostPointerCapture}
                  onKeyDown={(e) => handleResizeKeyDown("col", i, e)}
                  tabIndex={0}
                  role="separator"
                  aria-orientation="vertical"
                  aria-valuenow={finiteAriaValue(leftPercent)}
                  aria-valuemin={finiteAriaValue(colRange.min)}
                  aria-valuemax={finiteAriaValue(colRange.max)}
                  title="Drag to resize. Use arrow keys to adjust."
                >
                  <div aria-hidden="true" className="divider-rail divider-rail--vertical" />
                  <div aria-hidden="true" className="divider-grip divider-grip--vertical">
                    <span className="divider-grip-dot" />
                    <span className="divider-grip-dot" />
                    <span className="divider-grip-dot" />
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Horizontal Resize Handles */}
        {gridRows > 1 && (
          <div className="absolute inset-0 pointer-events-none z-20">
            {Array.from({ length: gridRows - 1 }, (_, i) => {
              const topPercent = getDividerPosition(effectiveRowSizes, i);
              const rowRange = getDividerRange(effectiveRowSizes, i);
              
              return (
                <div
                  key={`h-${i}`}
                  ref={el => { rowHandleRefs.current[i] = el; }}
                  data-dragging={draggingHandle?.type === "row" && draggingHandle.index === i ? "true" : undefined}
                  className="divider-handle absolute left-0 right-0 h-6 -mt-3 cursor-row-resize pointer-events-auto z-30 transition-none touch-none"
                  style={{ top: `${topPercent}%` }}
                  onPointerDown={(e) => handleResizeStart("row", i, e)}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerCancel}
                  onLostPointerCapture={handleLostPointerCapture}
                  onKeyDown={(e) => handleResizeKeyDown("row", i, e)}
                  tabIndex={0}
                  role="separator"
                  aria-orientation="horizontal"
                  aria-valuenow={finiteAriaValue(topPercent)}
                  aria-valuemin={finiteAriaValue(rowRange.min)}
                  aria-valuemax={finiteAriaValue(rowRange.max)}
                  title="Drag to resize. Use arrow keys to adjust."
                >
                  <div aria-hidden="true" className="divider-rail divider-rail--horizontal" />
                  <div aria-hidden="true" className="divider-grip divider-grip--horizontal">
                    <span className="divider-grip-dot" />
                    <span className="divider-grip-dot" />
                    <span className="divider-grip-dot" />
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Stream Grid */}
        <div 
          ref={gridRef}
          className="w-full h-full grid gap-1"
          style={{
            gridTemplateColumns,
            gridTemplateRows,
          }}
        >
          {displayedStreams.map((streamItem, displayIndex) => {
            const originalIndex = getOriginalIndex(displayIndex);
            const url = streamItem?.url || "";
            const videoId = extractVideoId(url);
            const isActive = url.trim() !== "" && videoId.length > 0;
            const isStage = isStagePosition(displayIndex);

            return (
              <div
                key={originalIndex}
                className={`relative bg-neutral-900 overflow-hidden ${
                  isStage ? "col-span-full" : ""
                }`}
                style={{
                  gridColumn: isStage ? `1 / -1` : undefined,
                }}
              >
                {isActive ? (
                  <iframe
                    ref={el => {
                      if (originalIndex >= 0) {
                        iframeRefs.current[originalIndex] = el;
                      }
                    }}
                    src={getEmbedUrl(videoId)}
                    title={`Stream ${originalIndex + 1}`}
                    className="w-full h-full"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    style={{ border: "none" }}
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center text-neutral-600">
                    <div className="w-12 h-12 rounded-full bg-neutral-800 flex items-center justify-center mb-2">
                      <span className="text-lg font-bold text-neutral-500">
                        {originalIndex + 1}
                      </span>
                    </div>
                    <span className="text-xs">No stream</span>
                  </div>
                )}

                {/* Stream Label */}
                <div className="absolute top-2 left-2 px-2 py-1 flex items-center gap-2">
                  <span className="text-xs font-medium text-white drop-shadow-lg">
                    {originalIndex + 1}
                    {isActive && (
                      <span className="ml-1.5 w-1.5 h-1.5 bg-red-500 rounded-full inline-block animate-pulse" />
                    )}
                  </span>
                  {layout === "stage" && !isStage && isActive && (
                    <button
                      onClick={() => moveToStage(originalIndex)}
                      className="text-[10px] px-1.5 py-0.5 text-purple-300 hover:text-white transition-all opacity-[0.625] hover:opacity-100 drop-shadow-lg"
                      title="Move to stage"
                    >
                      → Stage
                    </button>
                  )}
                  {layout === "stage" && isStage && (
                    <span className="text-[10px] px-1.5 py-0.5 text-purple-400 drop-shadow-lg">
                      Stage
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Pointer overlay keeps drag events off iframes even if pointer capture fails */}
      {isDragging && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-40 touch-none"
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerCancel}
          onLostPointerCapture={handleLostPointerCapture}
        />
      )}

      {/* Global cursor style during drag */}
      {draggingHandle && (
        <style jsx global>{`
          body {
            cursor: ${draggingHandle.type === "row" ? "row-resize" : "col-resize"} !important;
            user-select: none !important;
          }
        `}</style>
      )}

    </main>
  );
}
