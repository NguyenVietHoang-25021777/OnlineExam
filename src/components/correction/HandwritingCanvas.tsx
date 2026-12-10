import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Trash2, Type } from 'lucide-react';
import type {
  CorrectionToolSettings,
  InkStroke,
  PaperBackgroundStyle,
} from '../../types/correction';
import { CORRECTION_LOGICAL_SHEET_WIDTH } from '../../utils/correctionWorkspace';
import {
  computeAutoExpandedHeight,
  computeStrokeRenderedBottomY,
} from '../../utils/correctionResizing';
import {
  appendSampledPoint,
  clientToLogicalPoint,
  computeCombinedBBox,
  computeHiDpiCanvasMetrics,
  constrainShapeEndPoint,
  createFreehandStroke,
  createShapeStroke,
  createTextAnnotationStroke,
  findStrokesHitByEraser,
  findStrokesInLasso,
  findTopmostStrokeAtPoint,
  isShapeTool,
  normalizePointerPressure,
  renderInkScene,
  renderInkStroke,
  shouldRejectPalmPointer,
  translateSelectedStrokes,
} from '../../utils/inkEngine';

export interface HandwritingCanvasProps {
  questionKey: string;
  strokes: InkStroke[];
  areaHeightPx: number;
  paperStyle: PaperBackgroundStyle;
  toolSettings: CorrectionToolSettings;
  palmRejectionEnabled: boolean;
  /** Shared session ref tracking last stylus timestamp across all question canvases */
  lastStylusTimeRef: React.MutableRefObject<number | null>;
  /** True when user holds Spacebar to temporarily pan without switching tools */
  spacePanActive?: boolean;
  /** Current workspace zoom scale (used to keep HiDPI canvas crisp when zoomed in) */
  zoomLevel?: number;
  /** Whether handwriting near the bottom boundary automatically expands the writing area */
  autoExpandEnabled?: boolean;
  /** Called when active handwriting approaches the bottom safety margin and needs more height */
  onAutoExpandHeight?: (questionKey: string, nextHeightPx: number) => void;
  /** Called ONLY when a discrete editing gesture commits (stroke end, erase end, move end, delete, text commit) */
  onCommitStrokes: (questionKey: string, nextStrokes: InkStroke[]) => void;
  /** Notifies workspace which question is actively being edited (for per-question undo/redo focus) */
  onActivateQuestion?: (questionKey: string) => void;
  /** Height (in logical px) extending above y=0 over the question prompt for underlining/highlighting */
  topOffsetPx?: number;
  /** When true, renders strictly transparent overlay without paper background (paper sits beneath) */
  overlayMode?: boolean;
  /** Strictly read-only mode (e.g. student viewer): renders ink only, disables all editing interaction */
  readOnly?: boolean;
}

interface ActiveTextEditorState {
  existingStrokeId: string | null;
  x: number;
  y: number;
  value: string;
  color: string;
  fontSize: number;
  createdAtMs: number;
}

type InteractionMode =
  | { kind: 'idle' }
  | {
      kind: 'freehand';
      pointerId: number;
      tool: 'pen' | 'highlighter';
      color: string;
      width: number;
      opacity: number;
      points: number[];
      lastLogicalX: number;
      lastLogicalY: number;
      maxLogicalY: number;
      lastTimestampMs: number;
    }
  | {
      kind: 'shape';
      pointerId: number;
      tool: 'line' | 'arrow' | 'rect' | 'ellipse';
      color: string;
      width: number;
      x0: number;
      y0: number;
      x1: number;
      y1: number;
      shiftKey: boolean;
    }
  | {
      kind: 'eraser';
      pointerId: number;
      lastX: number;
      lastY: number;
      erasedIds: Set<string>;
      trail: number[];
    }
  | {
      kind: 'lasso';
      pointerId: number;
      startX: number;
      startY: number;
      polygon: number[];
      moved: boolean;
    }
  | {
      kind: 'move_selection';
      pointerId: number;
      startX: number;
      startY: number;
      dx: number;
      dy: number;
    };

export function buildPaperPatternStyle(paperStyle: PaperBackgroundStyle): React.CSSProperties {
  if (paperStyle === 'lined') {
    return {
      backgroundImage:
        'linear-gradient(to right, transparent 43px, rgba(244, 63, 94, 0.14) 43px, rgba(244, 63, 94, 0.14) 44px, transparent 44px), repeating-linear-gradient(to bottom, transparent 0px, transparent 31px, rgba(148, 163, 184, 0.28) 31px, rgba(148, 163, 184, 0.28) 32px)',
      backgroundPosition: '0 0, 0 12px',
    };
  }
  if (paperStyle === 'grid') {
    return {
      backgroundImage:
        'linear-gradient(to right, rgba(148, 163, 184, 0.2) 1px, transparent 1px), linear-gradient(to bottom, rgba(148, 163, 184, 0.2) 1px, transparent 1px)',
      backgroundSize: '28px 28px',
    };
  }
  if (paperStyle === 'dot') {
    return {
      backgroundImage: 'radial-gradient(rgba(148, 163, 184, 0.42) 1px, transparent 1px)',
      backgroundSize: '24px 24px',
      backgroundPosition: '12px 12px',
    };
  }
  return {};
}

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

export const HandwritingCanvas: React.FC<HandwritingCanvasProps> = React.memo(
  ({
    questionKey,
    strokes,
    areaHeightPx,
    paperStyle,
    toolSettings,
    palmRejectionEnabled,
    lastStylusTimeRef,
    spacePanActive = false,
    zoomLevel = 1,
    autoExpandEnabled = true,
    onAutoExpandHeight,
    onCommitStrokes,
    onActivateQuestion,
    topOffsetPx = 0,
    overlayMode = false,
    readOnly = false,
  }) => {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const committedCanvasRef = useRef<HTMLCanvasElement | null>(null);
    const liveCanvasRef = useRef<HTMLCanvasElement | null>(null);
    const textareaRef = useRef<HTMLTextAreaElement | null>(null);

    // Keep latest props in refs so pointer handlers stay zero-churn and never see stale closures
    const strokesRef = useRef<InkStroke[]>(strokes);
    strokesRef.current = strokes;
    const safeTopOffsetPx = Math.max(0, Math.min(1950, Math.round(topOffsetPx)));
    const topOffsetRef = useRef<number>(safeTopOffsetPx);
    topOffsetRef.current = safeTopOffsetPx;
    const areaHeightRef = useRef<number>(areaHeightPx);
    areaHeightRef.current = areaHeightPx;
    const toolSettingsRef = useRef<CorrectionToolSettings>(toolSettings);
    toolSettingsRef.current = toolSettings;
    const autoExpandEnabledRef = useRef<boolean>(autoExpandEnabled && !readOnly);
    autoExpandEnabledRef.current = autoExpandEnabled && !readOnly;
    const onAutoExpandHeightRef = useRef<HandwritingCanvasProps['onAutoExpandHeight']>(
      onAutoExpandHeight
    );
    onAutoExpandHeightRef.current = onAutoExpandHeight;
    // Tracks pending auto-expanded height between trigger and React DOM commit to prevent duplicate triggers
    const effectiveAutoExpandHeightRef = useRef<number>(areaHeightPx);

    useEffect(() => {
      effectiveAutoExpandHeightRef.current = areaHeightPx;
    }, [areaHeightPx, questionKey]);

    const interactionRef = useRef<InteractionMode>({ kind: 'idle' });
    const rafIdRef = useRef<number | null>(null);
    const canvasMetricsRef = useRef({
      pixelWidth: CORRECTION_LOGICAL_SHEET_WIDTH,
      pixelHeight: areaHeightPx,
      scaleX: 1,
      scaleY: 1,
      dpr: 1,
    });

    const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
    const selectedIdsRef = useRef<Set<string>>(selectedIds);
    selectedIdsRef.current = selectedIds;

    const [textEditor, setTextEditor] = useState<ActiveTextEditorState | null>(null);
    const textEditorRef = useRef<ActiveTextEditorState | null>(textEditor);
    textEditorRef.current = textEditor;

    // Clear selection when switching away from select tool or when strokes disappear
    useEffect(() => {
      if (toolSettings.activeTool !== 'select' && selectedIds.size > 0) {
        setSelectedIds(new Set());
      }
    }, [toolSettings.activeTool, selectedIds.size]);

    useEffect(() => {
      if (selectedIds.size === 0) return;
      const existingSet = new Set(strokes.map((s) => s.id));
      let changed = false;
      const filtered = new Set<string>();
      for (const id of selectedIds) {
        if (existingSet.has(id)) {
          filtered.add(id);
        } else {
          changed = true;
        }
      }
      if (changed) setSelectedIds(filtered);
    }, [strokes, selectedIds]);

    // Auto-focus inline text box when opened
    useEffect(() => {
      if (textEditor && textareaRef.current) {
        textareaRef.current.focus();
        const len = textareaRef.current.value.length;
        textareaRef.current.setSelectionRange(len, len);
      }
    }, [textEditor?.existingStrokeId, textEditor?.x, textEditor?.y]);

    const redrawCommitted = useCallback(() => {
      const canvas = committedCanvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const { pixelWidth, pixelHeight, scaleX, scaleY } = canvasMetricsRef.current;
      if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
        canvas.width = pixelWidth;
        canvas.height = pixelHeight;
      }

      const topOffset = topOffsetRef.current;
      ctx.setTransform(scaleX, 0, 0, scaleY, 0, topOffset * scaleY);

      const mode = interactionRef.current;
      const erasedPreviewIds = mode.kind === 'eraser' ? mode.erasedIds : undefined;
      const selectionDragOffset =
        mode.kind === 'move_selection' ? { dx: mode.dx, dy: mode.dy } : null;

      renderInkScene(ctx, strokesRef.current, CORRECTION_LOGICAL_SHEET_WIDTH, areaHeightRef.current, {
        erasedPreviewIds,
        selectedIds: selectedIdsRef.current,
        selectionDragOffset,
        editingTextId: textEditorRef.current?.existingStrokeId ?? null,
        yMin: -topOffset,
      });
    }, []);

    const redrawLive = useCallback(() => {
      const canvas = liveCanvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const { pixelWidth, pixelHeight, scaleX, scaleY } = canvasMetricsRef.current;
      if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
        canvas.width = pixelWidth;
        canvas.height = pixelHeight;
      }

      const topOffset = topOffsetRef.current;
      ctx.setTransform(scaleX, 0, 0, scaleY, 0, topOffset * scaleY);
      ctx.clearRect(
        0,
        -topOffset,
        CORRECTION_LOGICAL_SHEET_WIDTH,
        topOffset + areaHeightRef.current
      );

      const mode = interactionRef.current;
      if (mode.kind === 'freehand' && mode.points.length >= 3) {
        const preview = createFreehandStroke({
          id: 'live_preview',
          tool: mode.tool,
          color: mode.color,
          width: mode.width,
          opacity: mode.opacity,
          points: mode.points,
          createdAtMs: 0,
        });
        renderInkStroke(ctx, preview);
      } else if (mode.kind === 'shape') {
        const constrained = constrainShapeEndPoint(
          mode.tool,
          mode.x0,
          mode.y0,
          mode.x1,
          mode.y1,
          mode.shiftKey
        );
        const preview = createShapeStroke({
          id: 'live_shape',
          tool: mode.tool,
          color: mode.color,
          width: mode.width,
          x0: mode.x0,
          y0: mode.y0,
          x1: constrained.x1,
          y1: constrained.y1,
          createdAtMs: 0,
        });
        renderInkStroke(ctx, preview);
      } else if (mode.kind === 'eraser' && mode.trail.length >= 2) {
        const r = toolSettingsRef.current.eraserRadius;
        const lx = mode.trail[mode.trail.length - 2];
        const ly = mode.trail[mode.trail.length - 1];
        ctx.save();
        ctx.strokeStyle = 'rgba(220, 38, 38, 0.55)';
        ctx.fillStyle = 'rgba(220, 38, 38, 0.08)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(lx, ly, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else if (mode.kind === 'lasso' && mode.polygon.length >= 4) {
        ctx.save();
        ctx.strokeStyle = '#2563EB';
        ctx.fillStyle = 'rgba(37, 99, 235, 0.07)';
        ctx.lineWidth = 1.4;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(mode.polygon[0], mode.polygon[1]);
        for (let i = 2; i + 1 < mode.polygon.length; i += 2) {
          ctx.lineTo(mode.polygon[i], mode.polygon[i + 1]);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }, []);

    const scheduleFrame = useCallback(
      (includeCommitted: boolean = false) => {
        if (rafIdRef.current !== null) return;
        rafIdRef.current = requestAnimationFrame(() => {
          rafIdRef.current = null;
          if (includeCommitted) redrawCommitted();
          redrawLive();
        });
      },
      [redrawCommitted, redrawLive]
    );

    // Sync HiDPI backing store synchronously before paint whenever container size or logical height changes
    useIsomorphicLayoutEffect(() => {
      const el = containerRef.current;
      if (!el) return;

      const updateMetrics = () => {
        const totalLogicalHeight = topOffsetRef.current + areaHeightRef.current;
        const cssWidth = el.clientWidth || CORRECTION_LOGICAL_SHEET_WIDTH;
        const cssHeight = el.clientHeight || totalLogicalHeight;
        const baseDpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
        const effectiveDpr = Math.min(3, Math.max(1, baseDpr * Math.max(1, zoomLevel)));
        canvasMetricsRef.current = computeHiDpiCanvasMetrics(
          cssWidth,
          cssHeight,
          CORRECTION_LOGICAL_SHEET_WIDTH,
          totalLogicalHeight,
          effectiveDpr
        );
        redrawCommitted();
        redrawLive();
      };

      updateMetrics();

      if (typeof ResizeObserver !== 'undefined') {
        const observer = new ResizeObserver(updateMetrics);
        observer.observe(el);
        return () => observer.disconnect();
      }
      window.addEventListener('resize', updateMetrics);
      return () => window.removeEventListener('resize', updateMetrics);
    }, [areaHeightPx, safeTopOffsetPx, zoomLevel, redrawCommitted, redrawLive]);

    const maybeTriggerAutoExpand = useCallback(
      (contentBottomY: number) => {
        if (!autoExpandEnabledRef.current || !onAutoExpandHeightRef.current) return;
        const currentEffectiveHeight = Math.max(
          areaHeightRef.current,
          effectiveAutoExpandHeightRef.current
        );
        const calc = computeAutoExpandedHeight({
          autoExpandEnabled: autoExpandEnabledRef.current,
          currentHeightPx: currentEffectiveHeight,
          contentBottomY,
        });
        if (calc.shouldExpand && calc.nextHeightPx > currentEffectiveHeight) {
          effectiveAutoExpandHeightRef.current = calc.nextHeightPx;
          onAutoExpandHeightRef.current(questionKey, calc.nextHeightPx);
        }
      },
      [questionKey]
    );

    // Redraw committed canvas whenever strokes, selection, or text edit target changes
    useEffect(() => {
      redrawCommitted();
    }, [strokes, selectedIds, textEditor?.existingStrokeId, redrawCommitted]);

    // Cleanup any pending rAF on unmount
    useEffect(() => {
      return () => {
        if (rafIdRef.current !== null) {
          cancelAnimationFrame(rafIdRef.current);
          rafIdRef.current = null;
        }
      };
    }, []);

    const commitTextEditor = useCallback(
      (cancel: boolean = false) => {
        const current = textEditorRef.current;
        if (!current) return;
        setTextEditor(null);
        textEditorRef.current = null;

        if (cancel) return;
        const trimmed = current.value.trim();

        if (current.existingStrokeId) {
          if (!trimmed) {
            // Deleting all characters removes the text annotation
            const next = strokesRef.current.filter((s) => s.id !== current.existingStrokeId);
            onCommitStrokes(questionKey, next);
            return;
          }
          const updatedStroke = createTextAnnotationStroke({
            id: current.existingStrokeId,
            x: current.x,
            y: current.y,
            text: current.value.trimEnd(),
            color: current.color,
            fontSize: current.fontSize,
            createdAtMs: current.createdAtMs,
            updatedAtMs: Date.now(),
          });
          const next = strokesRef.current.map((s) =>
            s.id === current.existingStrokeId ? updatedStroke : s
          );
          maybeTriggerAutoExpand(computeStrokeRenderedBottomY(updatedStroke));
          onCommitStrokes(questionKey, next);
          return;
        }

        if (!trimmed) return;
        const newStroke = createTextAnnotationStroke({
          x: current.x,
          y: current.y,
          text: current.value.trimEnd(),
          color: current.color,
          fontSize: current.fontSize,
          createdAtMs: Date.now(),
        });
        maybeTriggerAutoExpand(computeStrokeRenderedBottomY(newStroke));
        onCommitStrokes(questionKey, [...strokesRef.current, newStroke]);
      },
      [maybeTriggerAutoExpand, onCommitStrokes, questionKey]
    );

    const handleDeleteSelected = useCallback(() => {
      const ids = selectedIdsRef.current;
      if (ids.size === 0) return;
      const next = strokesRef.current.filter((s) => !ids.has(s.id));
      setSelectedIds(new Set());
      onCommitStrokes(questionKey, next);
    }, [onCommitStrokes, questionKey]);

    // Keyboard delete / escape for active selection on this canvas
    useEffect(() => {
      if (readOnly || selectedIds.size === 0) return;
      const onKeyDown = (e: KeyboardEvent) => {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || (e.target as HTMLElement | null)?.isContentEditable) {
          return;
        }
        if (e.key === 'Delete' || e.key === 'Backspace') {
          e.preventDefault();
          handleDeleteSelected();
        } else if (e.key === 'Escape') {
          setSelectedIds(new Set());
        }
      };
      window.addEventListener('keydown', onKeyDown);
      return () => window.removeEventListener('keydown', onKeyDown);
    }, [readOnly, selectedIds.size, handleDeleteSelected]);

    const activeTool = readOnly ? 'pan' : spacePanActive ? 'pan' : toolSettings.activeTool;

    const getLogicalFromPointerEvent = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
      const canvas = liveCanvasRef.current;
      if (!canvas) return { x: 0, y: 0, pressure: 0.5 };
      const rect = canvas.getBoundingClientRect();
      const topOffset = topOffsetRef.current;
      const laidOutSolutionHeight =
        canvas.clientHeight > topOffset ? canvas.clientHeight - topOffset : areaHeightRef.current;
      return clientToLogicalPoint(
        e.clientX,
        e.clientY,
        rect,
        CORRECTION_LOGICAL_SHEET_WIDTH,
        laidOutSolutionHeight,
        e.pressure,
        topOffset
      );
    }, []);

    const handlePointerDown = useCallback(
      (e: React.PointerEvent<HTMLCanvasElement>) => {
        if (readOnly) return;
        // Ignore right/middle click (allow middle-click pan in parent container)
        if (e.pointerType === 'mouse' && e.button !== 0) return;

        // Track stylus usage for palm rejection heuristic
        if (e.pointerType === 'pen') {
          lastStylusTimeRef.current = Date.now();
        }

        // Let Pan tool or Spacebar-pan propagate cleanly to the scrollable desk container
        if (activeTool === 'pan') return;

        // Palm rejection check (never blocks mouse/stylus; never locks out touch-only devices)
        if (
          shouldRejectPalmPointer({
            palmRejectionEnabled,
            pointerType: e.pointerType,
            pointerWidth: e.width,
            pointerHeight: e.height,
            lastStylusTimestampMs: lastStylusTimeRef.current,
            nowMs: Date.now(),
          })
        ) {
          return;
        }

        onActivateQuestion?.(questionKey);

        // If a text editor is currently open and user clicks on canvas, commit it first
        if (textEditorRef.current) {
          commitTextEditor(false);
        }

        const pt = getLogicalFromPointerEvent(e);

        // Text annotation placement / existing text edit
        if (activeTool === 'text') {
          e.preventDefault();
          const hit = findTopmostStrokeAtPoint(strokesRef.current, pt.x, pt.y, 8);
          if (hit && hit.tool === 'text') {
            setTextEditor({
              existingStrokeId: hit.id,
              x: hit.points[0],
              y: hit.points[1],
              value: hit.text || '',
              color: hit.color,
              fontSize: hit.fontSize ?? toolSettings.textFontSize,
              createdAtMs: hit.createdAtMs,
            });
          } else {
            const clampedX = Math.max(12, Math.min(CORRECTION_LOGICAL_SHEET_WIDTH - 140, pt.x));
            const clampedY = Math.max(
              -topOffsetRef.current + 8,
              Math.min(areaHeightRef.current - 36, pt.y - 8)
            );
            setTextEditor({
              existingStrokeId: null,
              x: clampedX,
              y: clampedY,
              value: '',
              color: toolSettings.textColor,
              fontSize: toolSettings.textFontSize,
              createdAtMs: Date.now(),
            });
          }
          return;
        }

        e.preventDefault();
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Ignore pointer capture errors on synthetic test events
        }

        // Freehand Pen / Highlighter
        if (activeTool === 'pen' || activeTool === 'highlighter') {
          const pressure = normalizePointerPressure({
            pressure: e.pressure,
            pointerType: e.pointerType,
          });
          const color =
            activeTool === 'highlighter' ? toolSettings.highlighterColor : toolSettings.penColor;
          const width =
            activeTool === 'highlighter' ? toolSettings.highlighterWidth : toolSettings.penWidth;
          const opacity = activeTool === 'highlighter' ? 0.34 : 1;

          interactionRef.current = {
            kind: 'freehand',
            pointerId: e.pointerId,
            tool: activeTool,
            color,
            width,
            opacity,
            points: [pt.x, pt.y, pressure],
            lastLogicalX: pt.x,
            lastLogicalY: pt.y,
            maxLogicalY: pt.y,
            lastTimestampMs: e.timeStamp || Date.now(),
          };
          maybeTriggerAutoExpand(pt.y + width / 2);
          scheduleFrame(false);
          return;
        }

        // Geometric shapes
        if (isShapeTool(activeTool)) {
          interactionRef.current = {
            kind: 'shape',
            pointerId: e.pointerId,
            tool: activeTool as 'line' | 'arrow' | 'rect' | 'ellipse',
            color: toolSettings.shapeColor,
            width: toolSettings.shapeWidth,
            x0: pt.x,
            y0: pt.y,
            x1: pt.x,
            y1: pt.y,
            shiftKey: e.shiftKey,
          };
          scheduleFrame(false);
          return;
        }

        // Stroke Eraser
        if (activeTool === 'eraser') {
          const hit = findStrokesHitByEraser(
            strokesRef.current,
            pt.x,
            pt.y,
            pt.x,
            pt.y,
            toolSettings.eraserRadius
          );
          const erasedIds = new Set<string>(hit);
          interactionRef.current = {
            kind: 'eraser',
            pointerId: e.pointerId,
            lastX: pt.x,
            lastY: pt.y,
            erasedIds,
            trail: [pt.x, pt.y],
          };
          scheduleFrame(erasedIds.size > 0);
          return;
        }

        // Selection / Lasso Tool
        if (activeTool === 'select') {
          // If user clicks inside current selection bounding box, start moving selection
          if (selectedIdsRef.current.size > 0) {
            const selectedStrokes = strokesRef.current.filter((s) =>
              selectedIdsRef.current.has(s.id)
            );
            const box = computeCombinedBBox(selectedStrokes);
            if (
              box &&
              pt.x >= box.minX - 8 &&
              pt.x <= box.maxX + 8 &&
              pt.y >= box.minY - 8 &&
              pt.y <= box.maxY + 8
            ) {
              interactionRef.current = {
                kind: 'move_selection',
                pointerId: e.pointerId,
                startX: pt.x,
                startY: pt.y,
                dx: 0,
                dy: 0,
              };
              return;
            }
          }

          // Start lasso (if user simply clicks without dragging, pointerup performs single-stroke select)
          interactionRef.current = {
            kind: 'lasso',
            pointerId: e.pointerId,
            startX: pt.x,
            startY: pt.y,
            polygon: [pt.x, pt.y],
            moved: false,
          };
          scheduleFrame(false);
        }
      },
      [
        activeTool,
        commitTextEditor,
        getLogicalFromPointerEvent,
        lastStylusTimeRef,
        maybeTriggerAutoExpand,
        onActivateQuestion,
        palmRejectionEnabled,
        questionKey,
        readOnly,
        scheduleFrame,
        toolSettings,
      ]
    );

    const handlePointerMove = useCallback(
      (e: React.PointerEvent<HTMLCanvasElement>) => {
        const mode = interactionRef.current;
        if (mode.kind === 'idle' || mode.pointerId !== e.pointerId) return;

        if (e.pointerType === 'pen') {
          lastStylusTimeRef.current = Date.now();
        }

        const nativeEvt = e.nativeEvent as PointerEvent;
        const coalesced =
          typeof nativeEvt.getCoalescedEvents === 'function'
            ? nativeEvt.getCoalescedEvents()
            : null;

        const canvas = liveCanvasRef.current;
        if (!canvas) return;
        const rect = canvas.getBoundingClientRect();
        const topOffset = topOffsetRef.current;
        // Pair rect.height with the exact laid-out solution height so logical Y stays seamless
        // across both the prompt overlay (y < 0) and automatic expansion frames.
        const laidOutSolutionHeight =
          canvas.clientHeight > topOffset ? canvas.clientHeight - topOffset : areaHeightRef.current;

        if (mode.kind === 'freehand') {
          const samples = coalesced && coalesced.length > 0 ? coalesced : [nativeEvt];
          let appended = false;

          for (const sample of samples) {
            const pt = clientToLogicalPoint(
              sample.clientX,
              sample.clientY,
              rect,
              CORRECTION_LOGICAL_SHEET_WIDTH,
              laidOutSolutionHeight,
              sample.pressure,
              topOffset
            );
            const nowTs = sample.timeStamp || Date.now();
            const dt = Math.max(1, nowTs - mode.lastTimestampMs);
            const dist = Math.hypot(pt.x - mode.lastLogicalX, pt.y - mode.lastLogicalY);
            const speed = dist / dt;
            const pressure = normalizePointerPressure({
              pressure: sample.pressure,
              pointerType: sample.pointerType || e.pointerType,
              speedPxPerMs: speed,
            });
            const minDist = mode.tool === 'highlighter' ? 2.0 : 1.15;
            if (appendSampledPoint(mode.points, pt.x, pt.y, pressure, minDist)) {
              mode.lastLogicalX = pt.x;
              mode.lastLogicalY = pt.y;
              if (pt.y > mode.maxLogicalY) {
                mode.maxLogicalY = pt.y;
              }
              mode.lastTimestampMs = nowTs;
              appended = true;
            }
          }
          if (appended) {
            maybeTriggerAutoExpand(mode.maxLogicalY + mode.width / 2);
            scheduleFrame(false);
          }
          return;
        }

        const pt = clientToLogicalPoint(
          e.clientX,
          e.clientY,
          rect,
          CORRECTION_LOGICAL_SHEET_WIDTH,
          laidOutSolutionHeight,
          e.pressure,
          topOffset
        );

        if (mode.kind === 'shape') {
          mode.x1 = pt.x;
          mode.y1 = pt.y;
          mode.shiftKey = e.shiftKey;
          const constrained = constrainShapeEndPoint(
            mode.tool,
            mode.x0,
            mode.y0,
            mode.x1,
            mode.y1,
            mode.shiftKey
          );
          if (Math.hypot(constrained.x1 - mode.x0, constrained.y1 - mode.y0) >= 3) {
            maybeTriggerAutoExpand(Math.max(mode.y0, constrained.y1) + mode.width / 2);
          }
          scheduleFrame(false);
          return;
        }

        if (mode.kind === 'eraser') {
          const hits = findStrokesHitByEraser(
            strokesRef.current,
            mode.lastX,
            mode.lastY,
            pt.x,
            pt.y,
            toolSettingsRef.current.eraserRadius
          );
          let newlyErased = false;
          for (const id of hits) {
            if (!mode.erasedIds.has(id)) {
              mode.erasedIds.add(id);
              newlyErased = true;
            }
          }
          mode.lastX = pt.x;
          mode.lastY = pt.y;
          mode.trail.push(pt.x, pt.y);
          if (mode.trail.length > 40) mode.trail.splice(0, mode.trail.length - 40);
          scheduleFrame(newlyErased);
          return;
        }

        if (mode.kind === 'lasso') {
          const dist = Math.hypot(pt.x - mode.startX, pt.y - mode.startY);
          if (dist > 6) mode.moved = true;
          const prevX = mode.polygon[mode.polygon.length - 2];
          const prevY = mode.polygon[mode.polygon.length - 1];
          if (Math.hypot(pt.x - prevX, pt.y - prevY) >= 4) {
            mode.polygon.push(pt.x, pt.y);
            scheduleFrame(false);
          }
          return;
        }

        if (mode.kind === 'move_selection') {
          mode.dx = pt.x - mode.startX;
          mode.dy = pt.y - mode.startY;
          scheduleFrame(true);
        }
      },
      [lastStylusTimeRef, maybeTriggerAutoExpand, scheduleFrame]
    );

    const finishInteraction = useCallback(
      (e: React.PointerEvent<HTMLCanvasElement>, cancelled: boolean) => {
        const mode = interactionRef.current;
        if (mode.kind === 'idle' || mode.pointerId !== e.pointerId) return;

        try {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
          }
        } catch {
          // Ignore release capture errors
        }

        interactionRef.current = { kind: 'idle' };

        if (cancelled) {
          redrawLive();
          redrawCommitted();
          return;
        }

        if (mode.kind === 'freehand') {
          if (mode.points.length >= 3) {
            const created = createFreehandStroke({
              tool: mode.tool,
              color: mode.color,
              width: mode.width,
              opacity: mode.opacity,
              points: mode.points,
            });
            onCommitStrokes(questionKey, [...strokesRef.current, created]);
          }
          redrawLive();
          return;
        }

        if (mode.kind === 'shape') {
          const constrained = constrainShapeEndPoint(
            mode.tool,
            mode.x0,
            mode.y0,
            mode.x1,
            mode.y1,
            mode.shiftKey
          );
          const dist = Math.hypot(constrained.x1 - mode.x0, constrained.y1 - mode.y0);
          if (dist >= 3) {
            const created = createShapeStroke({
              tool: mode.tool,
              color: mode.color,
              width: mode.width,
              x0: mode.x0,
              y0: mode.y0,
              x1: constrained.x1,
              y1: constrained.y1,
            });
            onCommitStrokes(questionKey, [...strokesRef.current, created]);
          }
          redrawLive();
          return;
        }

        if (mode.kind === 'eraser') {
          if (mode.erasedIds.size > 0) {
            const next = strokesRef.current.filter((s) => !mode.erasedIds.has(s.id));
            onCommitStrokes(questionKey, next);
          }
          redrawLive();
          redrawCommitted();
          return;
        }

        if (mode.kind === 'lasso') {
          if (!mode.moved) {
            // Single click: select topmost stroke under pointer
            const hit = findTopmostStrokeAtPoint(strokesRef.current, mode.startX, mode.startY, 10);
            if (hit) {
              setSelectedIds(new Set([hit.id]));
            } else {
              setSelectedIds(new Set());
            }
          } else {
            const foundIds = findStrokesInLasso(strokesRef.current, mode.polygon);
            setSelectedIds(new Set(foundIds));
          }
          redrawLive();
          return;
        }

        if (mode.kind === 'move_selection') {
          if (Math.hypot(mode.dx, mode.dy) >= 1) {
            const moved = translateSelectedStrokes(
              strokesRef.current,
              selectedIdsRef.current,
              mode.dx,
              mode.dy
            );
            const movedSelected = moved.filter((s) => selectedIdsRef.current.has(s.id));
            const movedBox = computeCombinedBBox(movedSelected);
            if (movedBox) {
              maybeTriggerAutoExpand(movedBox.maxY);
            }
            onCommitStrokes(questionKey, moved);
          }
          redrawCommitted();
        }
      },
      [maybeTriggerAutoExpand, onCommitStrokes, questionKey, redrawCommitted, redrawLive]
    );

    const handleDoubleClick = useCallback(
      (e: React.MouseEvent<HTMLCanvasElement>) => {
        if (readOnly || (activeTool !== 'select' && activeTool !== 'text')) return;
        const canvas = liveCanvasRef.current;
        if (!canvas) return;
        const rect = canvas.getBoundingClientRect();
        const topOffset = topOffsetRef.current;
        const laidOutSolutionHeight =
          canvas.clientHeight > topOffset ? canvas.clientHeight - topOffset : areaHeightRef.current;
        const pt = clientToLogicalPoint(
          e.clientX,
          e.clientY,
          rect,
          CORRECTION_LOGICAL_SHEET_WIDTH,
          laidOutSolutionHeight,
          0.5,
          topOffset
        );
        const hit = findTopmostStrokeAtPoint(strokesRef.current, pt.x, pt.y, 10);
        if (hit && hit.tool === 'text') {
          setSelectedIds(new Set());
          setTextEditor({
            existingStrokeId: hit.id,
            x: hit.points[0],
            y: hit.points[1],
            value: hit.text || '',
            color: hit.color,
            fontSize: hit.fontSize ?? toolSettings.textFontSize,
            createdAtMs: hit.createdAtMs,
          });
        }
      },
      [activeTool, readOnly, toolSettings.textFontSize]
    );

    const selectionBox = useMemo(() => {
      if (selectedIds.size === 0) return null;
      const selectedStrokes = strokes.filter((s) => selectedIds.has(s.id));
      return computeCombinedBBox(selectedStrokes);
    }, [strokes, selectedIds]);

    const selectedSingleText = useMemo(() => {
      if (selectedIds.size !== 1) return null;
      const id = Array.from(selectedIds)[0];
      const found = strokes.find((s) => s.id === id);
      return found && found.tool === 'text' ? found : null;
    }, [strokes, selectedIds]);

    const paperPatternStyle = useMemo(() => buildPaperPatternStyle(paperStyle), [paperStyle]);

    const cursorClass =
      activeTool === 'pan'
        ? 'cursor-grab active:cursor-grabbing'
        : activeTool === 'text'
        ? 'cursor-text'
        : activeTool === 'select'
        ? 'cursor-default'
        : 'cursor-crosshair';

    const totalHeightPx = safeTopOffsetPx + areaHeightPx;

    return (
      <div
        ref={containerRef}
        data-ink-canvas-for={questionKey}
        style={{
          height: `${totalHeightPx}px`,
          ...(overlayMode ? {} : paperPatternStyle),
        }}
        className={`relative w-full overflow-hidden bg-transparent select-none ${
          readOnly || activeTool === 'pan' ? 'pointer-events-none' : ''
        }`}
      >
        {/* Layer 1: Committed vector ink canvas (multiply keeps underlying printed question text razor-sharp) */}
        <canvas
          ref={committedCanvasRef}
          aria-hidden="true"
          className="absolute inset-0 w-full h-full pointer-events-none mix-blend-multiply"
        />

        {/* Layer 2: Active live stroke & interaction canvas (omitted in read-only mode) */}
        {!readOnly && (
          <canvas
            ref={liveCanvasRef}
            role="application"
            aria-label="Vùng viết tay và gạch chân đề bài"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={(e) => finishInteraction(e, false)}
            onPointerCancel={(e) => finishInteraction(e, true)}
            onDoubleClick={handleDoubleClick}
            style={{
              touchAction: activeTool === 'pan' ? 'pan-x pan-y' : 'none',
            }}
            className={`absolute inset-0 w-full h-full mix-blend-multiply ${cursorClass} ${
              activeTool === 'pan' ? 'pointer-events-none' : 'pointer-events-auto'
            }`}
          />
        )}

        {/* Floating mini action bar above selected strokes */}
        {!readOnly && selectionBox && activeTool === 'select' && !textEditor && (
          <div
            style={{
              left: `${Math.max(
                2,
                Math.min(82, (selectionBox.minX / CORRECTION_LOGICAL_SHEET_WIDTH) * 100)
              )}%`,
              top: `${Math.max(
                1,
                ((selectionBox.minY + safeTopOffsetPx - 38) / Math.max(1, totalHeightPx)) * 100
              )}%`,
            }}
            className="absolute z-20 pointer-events-auto inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-900 text-white shadow-md text-[11px]"
          >
            <span className="tabular-nums text-slate-300 pr-1">
              {selectedIds.size} nét
            </span>
            {selectedSingleText && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedIds(new Set());
                  setTextEditor({
                    existingStrokeId: selectedSingleText.id,
                    x: selectedSingleText.points[0],
                    y: selectedSingleText.points[1],
                    value: selectedSingleText.text || '',
                    color: selectedSingleText.color,
                    fontSize: selectedSingleText.fontSize ?? toolSettings.textFontSize,
                    createdAtMs: selectedSingleText.createdAtMs,
                  });
                }}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-slate-700 transition cursor-pointer"
                title="Sửa nội dung chữ"
              >
                <Type className="w-3 h-3" />
                <span>Sửa</span>
              </button>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleDeleteSelected();
              }}
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-red-300 hover:bg-red-900/60 hover:text-red-100 transition cursor-pointer"
              title="Xóa các nét đang chọn (Delete)"
            >
              <Trash2 className="w-3 h-3" />
              <span>Xóa</span>
            </button>
          </div>
        )}

        {/* Inline paper-native Text Annotation Editor */}
        {!readOnly && textEditor && (
          <div
            style={{
              left: `${(textEditor.x / CORRECTION_LOGICAL_SHEET_WIDTH) * 100}%`,
              top: `${((textEditor.y + safeTopOffsetPx) / Math.max(1, totalHeightPx)) * 100}%`,
            }}
            className="absolute z-30 pointer-events-auto min-w-[140px] max-w-[80%]"
            onPointerDown={(e) => e.stopPropagation()}
          >
            <textarea
              ref={textareaRef}
              value={textEditor.value}
              rows={Math.max(1, textEditor.value.split('\n').length)}
              placeholder="Nhập ghi chú…"
              onChange={(e) =>
                setTextEditor((prev) => (prev ? { ...prev, value: e.target.value } : null))
              }
              onBlur={() => commitTextEditor(false)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.preventDefault();
                  commitTextEditor(true);
                } else if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  commitTextEditor(false);
                }
              }}
              style={{
                color: textEditor.color,
                fontSize: `${textEditor.fontSize}px`,
                lineHeight: 1.38,
              }}
              className="w-full min-w-[160px] bg-white/95 border border-blue-400/80 rounded-md px-2 py-1 shadow-xs outline-none resize-none font-medium"
            />
            <div className="mt-1 text-[10px] text-slate-400 select-none">
              Enter lưu · Shift+Enter xuống dòng · Esc hủy
            </div>
          </div>
        )}
      </div>
    );
  }
);

HandwritingCanvas.displayName = 'HandwritingCanvas';
