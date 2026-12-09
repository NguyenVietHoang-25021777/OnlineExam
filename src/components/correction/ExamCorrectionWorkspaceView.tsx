import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  FileDown,
  FileText,
  Layers,
  Loader2,
  PanelLeft,
  RefreshCw,
  ShieldAlert,
  SlidersHorizontal,
  Square,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import type { Examination, Subject } from '../../types';
import type {
  CorrectionToolSettings,
  CorrectionViewMode,
  ExamCorrectionWorkspace,
  HydratedQuestionAnnotation,
  InkStroke,
  PaperBackgroundStyle,
  QuestionSaveStatus,
} from '../../types/correction';
import {
  loadOrCreateCorrectionWorkspace,
  loadWorkspaceQuestionAnnotations,
  saveQuestionAnnotationSafe,
  syncWorkspaceSourceSnapshot,
  updateCorrectionWorkspaceSettings,
} from '../../services/correctionService';
import {
  clampSolutionHeight,
  CORRECTION_LOGICAL_SHEET_WIDTH,
  DEFAULT_SOLUTION_HEIGHT_PX,
  reconcileWorkspaceWithSourceExam,
} from '../../utils/correctionWorkspace';
import {
  buildUnifiedQuestionSaveSnapshot,
  computeSafeMinHeightPx,
  resolveAutoExpandEnabled,
  resolveQuestionAreaHeight,
} from '../../utils/correctionResizing';
import {
  clampZoomLevel,
  DEFAULT_TOOL_SETTINGS,
  ZOOM_STEP,
} from '../../utils/inkEngine';
import { InkHistoryManager } from '../../utils/inkHistory';
import {
  CorrectionAutosaveManager,
  DEFAULT_CORRECTION_AUTOSAVE_DEBOUNCE_MS,
  type QuestionAutosaveState,
} from '../../utils/correctionAutosave';
import { openCorrectionWorkspaceSafe } from '../../utils/correctionExamLoader';
import {
  assessExportIntegrity,
  authorizeCorrectionPdfExport,
  type CorrectionPdfExportConfig,
  prepareExportQuestions,
  type PreparedExportQuestion,
  validatePdfExportConfig,
} from '../../utils/correctionPdfExport';
import { CorrectionExamSelector } from './CorrectionExamSelector';
import { CorrectionPdfExportModal } from './CorrectionPdfExportModal';
import { CorrectionPdfPrintPortal } from './CorrectionPdfPrintPortal';
import { DrawingToolbar, type ToolbarDockPosition } from './DrawingToolbar';
import { QuestionNavigatorSidebar } from './QuestionNavigatorSidebar';
import { QuestionSolutionSheet } from './QuestionSolutionSheet';

interface ExamCorrectionWorkspaceViewProps {
  subjects: Subject[];
  onWorkspaceActiveChange?: (isActive: boolean) => void;
  showToast?: (message: string, type?: 'success' | 'error' | 'info') => void;
}

const EMPTY_STROKES: InkStroke[] = [];

export const ExamCorrectionWorkspaceView: React.FC<ExamCorrectionWorkspaceViewProps> = ({
  subjects,
  onWorkspaceActiveChange,
  showToast,
}) => {
  const { currentUser, effectiveRole, isAdmin } = useAuth();
  const isAuthorizedTeacher = effectiveRole === 'teacher' || effectiveRole === 'admin';

  const [selectedExam, setSelectedExam] = useState<Examination | null>(null);
  const [workspace, setWorkspace] = useState<ExamCorrectionWorkspace | null>(null);
  const [annotationsByKey, setAnnotationsByKey] = useState<
    Record<string, HydratedQuestionAnnotation>
  >({});
  const [strokesByKey, setStrokesByKey] = useState<Record<string, InkStroke[]>>({});
  const [heightsByKey, setHeightsByKey] = useState<Record<string, number>>({});

  const [openingExamId, setOpeningExamId] = useState<string | null>(null);
  const [workspaceLoadError, setWorkspaceLoadError] = useState<string | null>(null);
  const [failedOpenExam, setFailedOpenExam] = useState<Examination | null>(null);

  const [viewMode, setViewMode] = useState<CorrectionViewMode>('focus');
  const [activeQuestionKey, setActiveQuestionKey] = useState<string>('');
  const [navigatorOpen, setNavigatorOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );

  // Phase C/D drawing & writing-area state
  const [toolSettings, setToolSettings] = useState<CorrectionToolSettings>(DEFAULT_TOOL_SETTINGS);
  const [paperStyle, setPaperStyle] = useState<PaperBackgroundStyle>('blank');
  const [autoExpandEnabled, setAutoExpandEnabled] = useState<boolean>(true);
  const [palmRejectionEnabled, setPalmRejectionEnabled] = useState<boolean>(false);
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [dockPosition, setDockPosition] = useState<ToolbarDockPosition>('bottom');
  const [spacePanActive, setSpacePanActive] = useState<boolean>(false);
  const [isPanningDesk, setIsPanningDesk] = useState<boolean>(false);
  const [workspaceSettingsOpen, setWorkspaceSettingsOpen] = useState<boolean>(false);

  // Per-question autosave & settings save states
  const [saveStatesByKey, setSaveStatesByKey] = useState<Record<string, QuestionAutosaveState>>({});
  const [aggregateAnnotationStatus, setAggregateAnnotationStatus] =
    useState<QuestionSaveStatus>('idle');
  const [settingsSaveStatus, setSettingsSaveStatus] = useState<QuestionSaveStatus>('idle');
  const [settingsSaveError, setSettingsSaveError] = useState<string | null>(null);
  const [isSyncingSnapshot, setIsSyncingSnapshot] = useState(false);
  const [isExiting, setIsExiting] = useState(false);
  const [historyTick, setHistoryTick] = useState(0);

  // Phase E PDF export workflow state
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [isPreparingExport, setIsPreparingExport] = useState(false);
  const [activePrintJob, setActivePrintJob] = useState<{
    config: CorrectionPdfExportConfig;
    preparedQuestions: PreparedExportQuestion[];
  } | null>(null);

  // Scaled desk wrapper height so scrollbars stay exact at any zoom level
  const [unscaledContentHeight, setUnscaledContentHeight] = useState<number>(0);

  const strokesByKeyRef = useRef<Record<string, InkStroke[]>>(strokesByKey);
  strokesByKeyRef.current = strokesByKey;
  const heightsByKeyRef = useRef<Record<string, number>>(heightsByKey);
  heightsByKeyRef.current = heightsByKey;
  const annotationsByKeyRef = useRef<Record<string, HydratedQuestionAnnotation>>(annotationsByKey);
  annotationsByKeyRef.current = annotationsByKey;
  const workspaceRef = useRef<ExamCorrectionWorkspace | null>(workspace);
  workspaceRef.current = workspace;
  const selectedExamRef = useRef<Examination | null>(selectedExam);
  selectedExamRef.current = selectedExam;
  const paperStyleRef = useRef<PaperBackgroundStyle>(paperStyle);
  paperStyleRef.current = paperStyle;

  const historyRef = useRef<InkHistoryManager>(new InkHistoryManager(60));
  const autosaveRef = useRef<CorrectionAutosaveManager | null>(null);
  const pendingSettingsRetryRef = useRef<(() => Promise<void>) | null>(null);
  const pendingSettingsPatchRef = useRef<
    Parameters<typeof updateCorrectionWorkspaceSettings>[1]
  >({});
  const workspaceSettingsPopoverRef = useRef<HTMLDivElement | null>(null);
  const zoomPersistTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastStylusTimeRef = useRef<number | null>(null);

  const deskScrollRef = useRef<HTMLDivElement | null>(null);
  const scaledContentRef = useRef<HTMLDivElement | null>(null);
  const panGestureRef = useRef<{
    active: boolean;
    pointerId: number;
    startClientX: number;
    startClientY: number;
    startScrollLeft: number;
    startScrollTop: number;
  } | null>(null);

  // Notify App.tsx when an active paper workspace is open so SmartExam sidebar collapses for full-viewport focus
  useEffect(() => {
    const active = Boolean(isAuthorizedTeacher && selectedExam && workspace);
    onWorkspaceActiveChange?.(active);
  }, [isAuthorizedTeacher, selectedExam, workspace, onWorkspaceActiveChange]);

  useEffect(() => {
    return () => {
      onWorkspaceActiveChange?.(false);
      if (zoomPersistTimerRef.current) clearTimeout(zoomPersistTimerRef.current);
      autosaveRef.current?.dispose();
    };
  }, [onWorkspaceActiveChange]);

  const reconciled = useMemo(() => {
    if (!selectedExam) {
      return {
        items: [],
        orphanedAnnotations: [],
        sourceExamChanged: false,
        changeSummary: {
          addedQuestionKeys: [],
          removedQuestionKeys: [],
          reordered: false,
          updatedTimestampChanged: false,
        },
      };
    }
    return reconcileWorkspaceWithSourceExam(selectedExam, annotationsByKey, workspace);
  }, [selectedExam, annotationsByKey, workspace]);

  const reconciledItemsByKeyRef = useRef(new Map<string, (typeof reconciled.items)[number]>());
  useMemo(() => {
    const map = new Map<string, (typeof reconciled.items)[number]>();
    for (const it of reconciled.items) {
      map.set(it.questionKey, it);
    }
    reconciledItemsByKeyRef.current = map;
  }, [reconciled.items]);

  const activeIndex = useMemo(() => {
    if (reconciled.items.length === 0) return -1;
    const found = reconciled.items.findIndex((it) => it.questionKey === activeQuestionKey);
    return found >= 0 ? found : 0;
  }, [reconciled.items, activeQuestionKey]);

  const activeItem = activeIndex >= 0 ? reconciled.items[activeIndex] : null;
  const resolvedActiveKey = activeItem?.questionKey || activeQuestionKey;

  // Measure unscaled height of the paper stack for exact zoom scroll sizing
  useEffect(() => {
    const el = scaledContentRef.current;
    if (!el) return;
    const measure = () => {
      setUnscaledContentHeight(el.offsetHeight);
    };
    measure();
    if (typeof ResizeObserver !== 'undefined') {
      const obs = new ResizeObserver(measure);
      obs.observe(el);
      return () => obs.disconnect();
    }
    return undefined;
  }, [viewMode, activeItem?.questionKey, reconciled.items.length, Boolean(workspace)]);

  // Close workspace writing-area settings popover on outside click or Escape
  useEffect(() => {
    if (!workspaceSettingsOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (
        workspaceSettingsPopoverRef.current &&
        !workspaceSettingsPopoverRef.current.contains(e.target as Node)
      ) {
        setWorkspaceSettingsOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setWorkspaceSettingsOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [workspaceSettingsOpen]);

  const persistWorkspaceSettings = useCallback(
    async (
      wsId: string,
      patch: Parameters<typeof updateCorrectionWorkspaceSettings>[1]
    ) => {
      const mergedPatch = { ...pendingSettingsPatchRef.current, ...patch };
      pendingSettingsPatchRef.current = mergedPatch;
      setSettingsSaveStatus('saving');
      setSettingsSaveError(null);
      pendingSettingsRetryRef.current = async () => {
        await persistWorkspaceSettings(wsId, pendingSettingsPatchRef.current);
      };
      const res = await updateCorrectionWorkspaceSettings(wsId, mergedPatch);
      if (res.ok) {
        pendingSettingsRetryRef.current = null;
        pendingSettingsPatchRef.current = {};
        setSettingsSaveStatus('saved');
      } else {
        setSettingsSaveStatus('error');
        setSettingsSaveError(res.error || 'Không thể lưu tùy chọn không gian chữa đề.');
      }
    },
    []
  );

  // Create a dedicated per-workspace serialized autosave controller wired strictly to saveQuestionAnnotationSafe
  const createAutosaveController = useCallback((wsId: string, examId: string) => {
    autosaveRef.current?.dispose();
    const manager = new CorrectionAutosaveManager({
      debounceMs: DEFAULT_CORRECTION_AUTOSAVE_DEBOUNCE_MS,
      executor: async (snapshot) => {
        const resolved = reconciledItemsByKeyRef.current.get(snapshot.questionKey);
        const existingAnn = annotationsByKeyRef.current[snapshot.questionKey];
        const areaHeightPx = clampSolutionHeight(
          snapshot.areaHeightPx ?? existingAnn?.areaHeightPx ?? DEFAULT_SOLUTION_HEIGHT_PX
        );
        const minHeightPx = computeSafeMinHeightPx(
          areaHeightPx,
          snapshot.minHeightPx ?? existingAnn?.minHeightPx
        );
        return saveQuestionAnnotationSafe({
          workspaceId: wsId,
          examId,
          questionKey: snapshot.questionKey,
          sourceQuestion: resolved?.question,
          sourceQuestionId:
            resolved?.question.id ||
            resolved?.question.questionId ||
            existingAnn?.sourceQuestionId ||
            snapshot.questionKey,
          strokes: snapshot.strokes,
          areaHeightPx,
          minHeightPx,
          paperStyle: snapshot.paperStyle ?? existingAnn?.paperStyle ?? paperStyleRef.current,
          expectedBaseRevision: existingAnn ? (existingAnn.revision ?? 0) : 0,
          hadPreviousChunks: Boolean(existingAnn && existingAnn.overflowChunkCount > 0),
        });
      },
      onStateChange: (qKey, state, agg) => {
        setSaveStatesByKey((prev) => ({ ...prev, [qKey]: state }));
        setAggregateAnnotationStatus(agg);
      },
      onSaved: (qKey, savedDoc) => {
        setAnnotationsByKey((prev) => ({ ...prev, [qKey]: savedDoc }));
        setWorkspace((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            lastUpdatedQuestionDocId: savedDoc.id,
            updatedAt: savedDoc.updatedAt,
            questionSummaries: {
              ...(prev.questionSummaries || {}),
              [savedDoc.id]: {
                strokeCount: savedDoc.strokeCount,
                areaHeightPx: savedDoc.areaHeightPx,
                revision: savedDoc.revision,
                updatedAt: savedDoc.updatedAt,
              },
            },
          };
        });
      },
    });
    autosaveRef.current = manager;
    return manager;
  }, []);

  // Warn browser before closing tab while edits are unsaved or in-flight
  useEffect(() => {
    if (!workspace) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (autosaveRef.current?.hasPendingChanges()) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [workspace]);

  const handleOpenExam = useCallback(
    async (exam: Examination) => {
      setOpeningExamId(exam.id);
      setWorkspaceLoadError(null);
      setFailedOpenExam(null);
      setSettingsSaveStatus('idle');
      setSettingsSaveError(null);
      setAggregateAnnotationStatus('idle');
      setSaveStatesByKey({});

      try {
        const openResult = await openCorrectionWorkspaceSafe(exam, {
          loadOrCreateWorkspace: loadOrCreateCorrectionWorkspace,
          loadWorkspaceAnnotations: loadWorkspaceQuestionAnnotations,
        });
        if (!openResult.ok) {
          const msg =
            openResult.error.message || 'Không thể mở không gian chữa đề cho đề thi này.';
          setWorkspaceLoadError(msg);
          setFailedOpenExam(exam);
          showToast?.(msg, 'error');
          return;
        }

        const loadedWorkspace = openResult.workspace;
        const loadedAnnotations = openResult.annotations;
        const initialReconciled = reconcileWorkspaceWithSourceExam(
          exam,
          loadedAnnotations,
          loadedWorkspace
        );

        const initialActiveKey =
          (loadedWorkspace.activeQuestionKey &&
            initialReconciled.items.some(
              (it) => it.questionKey === loadedWorkspace.activeQuestionKey
            ) &&
            loadedWorkspace.activeQuestionKey) ||
          initialReconciled.items[0]?.questionKey ||
          '';

        const initialStrokes: Record<string, InkStroke[]> = {};
        const initialHeights: Record<string, number> = {};
        for (const [qKey, ann] of Object.entries(loadedAnnotations)) {
          initialStrokes[qKey] = Array.isArray(ann.strokes) ? ann.strokes.slice() : [];
          initialHeights[qKey] = clampSolutionHeight(
            ann.areaHeightPx ?? DEFAULT_SOLUTION_HEIGHT_PX
          );
        }

        historyRef.current.clearAll();
        setHistoryTick((t) => t + 1);
        const manager = createAutosaveController(loadedWorkspace.id, exam.id);
        for (const [qKey, ann] of Object.entries(loadedAnnotations)) {
          const areaHeightPx = clampSolutionHeight(ann.areaHeightPx ?? DEFAULT_SOLUTION_HEIGHT_PX);
          manager.seedSavedSnapshot({
            questionKey: qKey,
            strokes: Array.isArray(ann.strokes) ? ann.strokes.slice() : [],
            areaHeightPx,
            minHeightPx: computeSafeMinHeightPx(areaHeightPx, ann.minHeightPx),
            paperStyle: ann.paperStyle ?? (loadedWorkspace.defaultPaperStyle || 'blank'),
          });
        }
        pendingSettingsRetryRef.current = null;
        pendingSettingsPatchRef.current = {};

        setSelectedExam(exam);
        setWorkspace(loadedWorkspace);
        setAnnotationsByKey(loadedAnnotations);
        strokesByKeyRef.current = initialStrokes;
        setStrokesByKey(initialStrokes);
        heightsByKeyRef.current = initialHeights;
        setHeightsByKey(initialHeights);
        setViewMode(loadedWorkspace.viewMode || 'focus');
        setPaperStyle(loadedWorkspace.defaultPaperStyle || 'blank');
        setAutoExpandEnabled(resolveAutoExpandEnabled(loadedWorkspace));
        setPalmRejectionEnabled(Boolean(loadedWorkspace.palmRejectionEnabled));
        setZoomLevel(clampZoomLevel(loadedWorkspace.zoomLevel ?? 1));
        setActiveQuestionKey(initialActiveKey);
        setWorkspaceSettingsOpen(false);
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Không thể tải không gian chữa đề. Vui lòng thử lại.';
        setWorkspaceLoadError(msg);
        setFailedOpenExam(exam);
        showToast?.(msg, 'error');
      } finally {
        setOpeningExamId(null);
      }
    },
    [createAutosaveController, showToast]
  );

  const handleExitWorkspace = useCallback(async () => {
    const manager = autosaveRef.current;
    if (manager && manager.hasPendingChanges()) {
      setIsExiting(true);
      await manager.flushAll();
      setIsExiting(false);
      const failedKey = manager.getFirstFailedQuestionKey();
      if (failedKey) {
        showToast?.(
          'Có bài giải chưa lưu được lên máy chủ. Vui lòng nhấn "Thử lại" trước khi rời đi để tránh mất nét vẽ.',
          'error'
        );
        return;
      }
    }

    autosaveRef.current?.dispose();
    autosaveRef.current = null;
    historyRef.current.clearAll();
    setSelectedExam(null);
    setWorkspace(null);
    setAnnotationsByKey({});
    strokesByKeyRef.current = {};
    setStrokesByKey({});
    heightsByKeyRef.current = {};
    setHeightsByKey({});
    setSaveStatesByKey({});
    setAggregateAnnotationStatus('idle');
    setActiveQuestionKey('');
    setSettingsSaveStatus('idle');
    setSettingsSaveError(null);
    setWorkspaceSettingsOpen(false);
    setExportModalOpen(false);
    setIsPreparingExport(false);
    setActivePrintJob(null);
    pendingSettingsRetryRef.current = null;
    pendingSettingsPatchRef.current = {};
  }, [showToast]);

  const scheduleUnifiedQuestionSave = useCallback((qKey: string) => {
    const existingAnn = annotationsByKeyRef.current[qKey];
    const snapshot = buildUnifiedQuestionSaveSnapshot({
      questionKey: qKey,
      strokesByKey: strokesByKeyRef.current,
      heightsByKey: heightsByKeyRef.current,
      fallbackHeightPx: existingAnn?.areaHeightPx,
      existingMinHeightPx: existingAnn?.minHeightPx,
      paperStyle: existingAnn?.paperStyle ?? paperStyleRef.current,
    });
    autosaveRef.current?.scheduleSave(snapshot);
  }, []);

  const handleCommitStrokes = useCallback(
    (qKey: string, nextStrokes: InkStroke[]) => {
      const prevStrokes = strokesByKeyRef.current[qKey] || EMPTY_STROKES;
      historyRef.current.recordCommit(qKey, prevStrokes);
      setHistoryTick((t) => t + 1);

      const cloned = nextStrokes.slice();
      strokesByKeyRef.current = { ...strokesByKeyRef.current, [qKey]: cloned };
      setStrokesByKey((prev) => ({ ...prev, [qKey]: cloned }));

      scheduleUnifiedQuestionSave(qKey);
    },
    [scheduleUnifiedQuestionSave]
  );

  const handleResizeHeight = useCallback(
    (qKey: string, nextHeightPx: number, options?: { commit?: boolean }) => {
      const clamped = clampSolutionHeight(nextHeightPx);
      const currentHeight = resolveQuestionAreaHeight(
        qKey,
        heightsByKeyRef.current,
        annotationsByKeyRef.current[qKey]?.areaHeightPx
      );

      if (clamped !== currentHeight) {
        heightsByKeyRef.current = { ...heightsByKeyRef.current, [qKey]: clamped };
        setHeightsByKey((prev) => (prev[qKey] === clamped ? prev : { ...prev, [qKey]: clamped }));
        scheduleUnifiedQuestionSave(qKey);
      }

      if (options?.commit) {
        void autosaveRef.current?.flushQuestion(qKey);
      }
    },
    [scheduleUnifiedQuestionSave]
  );

  const handleAutoExpandHeight = useCallback(
    (qKey: string, nextHeightPx: number) => {
      const clamped = clampSolutionHeight(nextHeightPx);
      const currentHeight = resolveQuestionAreaHeight(
        qKey,
        heightsByKeyRef.current,
        annotationsByKeyRef.current[qKey]?.areaHeightPx
      );
      if (clamped <= currentHeight) return;

      heightsByKeyRef.current = { ...heightsByKeyRef.current, [qKey]: clamped };
      setHeightsByKey((prev) => (prev[qKey] === clamped ? prev : { ...prev, [qKey]: clamped }));
      scheduleUnifiedQuestionSave(qKey);
    },
    [scheduleUnifiedQuestionSave]
  );

  const handleUndo = useCallback(() => {
    if (!resolvedActiveKey) return;
    const current = strokesByKeyRef.current[resolvedActiveKey] || EMPTY_STROKES;
    const restored = historyRef.current.undo(resolvedActiveKey, current);
    if (restored === null) return;

    setHistoryTick((t) => t + 1);
    strokesByKeyRef.current = { ...strokesByKeyRef.current, [resolvedActiveKey]: restored };
    setStrokesByKey((prev) => ({ ...prev, [resolvedActiveKey]: restored }));

    scheduleUnifiedQuestionSave(resolvedActiveKey);
  }, [resolvedActiveKey, scheduleUnifiedQuestionSave]);

  const handleRedo = useCallback(() => {
    if (!resolvedActiveKey) return;
    const current = strokesByKeyRef.current[resolvedActiveKey] || EMPTY_STROKES;
    const restored = historyRef.current.redo(resolvedActiveKey, current);
    if (restored === null) return;

    setHistoryTick((t) => t + 1);
    strokesByKeyRef.current = { ...strokesByKeyRef.current, [resolvedActiveKey]: restored };
    setStrokesByKey((prev) => ({ ...prev, [resolvedActiveKey]: restored }));

    scheduleUnifiedQuestionSave(resolvedActiveKey);
  }, [resolvedActiveKey, scheduleUnifiedQuestionSave]);

  const handleChangeToolSettings = useCallback((patch: Partial<CorrectionToolSettings>) => {
    setToolSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const scheduleZoomPersist = useCallback(
    (nextZoom: number) => {
      const ws = workspaceRef.current;
      if (!ws) return;
      if (zoomPersistTimerRef.current) clearTimeout(zoomPersistTimerRef.current);
      zoomPersistTimerRef.current = setTimeout(() => {
        void persistWorkspaceSettings(ws.id, { zoomLevel: nextZoom });
      }, 600);
    },
    [persistWorkspaceSettings]
  );

  const applyZoom = useCallback(
    (nextRaw: number) => {
      const clamped = clampZoomLevel(nextRaw);
      setZoomLevel(clamped);
      setWorkspace((prev) => (prev ? { ...prev, zoomLevel: clamped } : prev));
      scheduleZoomPersist(clamped);
    },
    [scheduleZoomPersist]
  );

  const handleZoomIn = useCallback(() => {
    applyZoom(zoomLevel + ZOOM_STEP);
  }, [applyZoom, zoomLevel]);

  const handleZoomOut = useCallback(() => {
    applyZoom(zoomLevel - ZOOM_STEP);
  }, [applyZoom, zoomLevel]);

  const handleZoomReset = useCallback(() => {
    applyZoom(1);
  }, [applyZoom]);

  const handleChangePaperStyle = useCallback(
    (nextStyle: PaperBackgroundStyle) => {
      setPaperStyle(nextStyle);
      if (workspace) {
        setWorkspace((prev) => (prev ? { ...prev, defaultPaperStyle: nextStyle } : prev));
        void persistWorkspaceSettings(workspace.id, { defaultPaperStyle: nextStyle });
      }
    },
    [workspace, persistWorkspaceSettings]
  );

  const handleToggleAutoExpand = useCallback(() => {
    const next = !autoExpandEnabled;
    setAutoExpandEnabled(next);
    if (workspace) {
      setWorkspace((prev) => (prev ? { ...prev, autoExpandEnabled: next } : prev));
      void persistWorkspaceSettings(workspace.id, { autoExpandEnabled: next });
    }
  }, [autoExpandEnabled, workspace, persistWorkspaceSettings]);

  const handleTogglePalmRejection = useCallback(() => {
    const next = !palmRejectionEnabled;
    setPalmRejectionEnabled(next);
    if (workspace) {
      setWorkspace((prev) => (prev ? { ...prev, palmRejectionEnabled: next } : prev));
      void persistWorkspaceSettings(workspace.id, { palmRejectionEnabled: next });
    }
  }, [palmRejectionEnabled, workspace, persistWorkspaceSettings]);

  const handleChangeViewMode = useCallback(
    (nextMode: CorrectionViewMode) => {
      if (nextMode === viewMode) return;
      // Flush all pending per-question strokes & height changes without blocking UI switch
      void autosaveRef.current?.flushAll();
      setViewMode(nextMode);
      if (workspace) {
        setWorkspace((prev) => (prev ? { ...prev, viewMode: nextMode } : prev));
        void persistWorkspaceSettings(workspace.id, { viewMode: nextMode });
      }
      if (nextMode === 'notebook' && activeItem) {
        requestAnimationFrame(() => {
          const el = document.getElementById(`correction-q-${activeItem.annotationDocId}`);
          el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
      } else if (nextMode === 'focus' && deskScrollRef.current) {
        deskScrollRef.current.scrollTo({ top: 0, behavior: 'auto' });
      }
    },
    [viewMode, workspace, persistWorkspaceSettings, activeItem]
  );

  const handleSelectQuestion = useCallback(
    (questionKey: string) => {
      if (resolvedActiveKey && resolvedActiveKey !== questionKey) {
        // Flush outgoing question immediately when switching questions
        void autosaveRef.current?.flushQuestion(resolvedActiveKey);
      }
      setActiveQuestionKey(questionKey);
      if (workspace && workspace.activeQuestionKey !== questionKey) {
        setWorkspace((prev) => (prev ? { ...prev, activeQuestionKey: questionKey } : prev));
        void persistWorkspaceSettings(workspace.id, { activeQuestionKey: questionKey });
      }

      if (viewMode === 'notebook') {
        const target = reconciled.items.find((it) => it.questionKey === questionKey);
        if (target) {
          const el = document.getElementById(`correction-q-${target.annotationDocId}`);
          el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      } else if (deskScrollRef.current) {
        deskScrollRef.current.scrollTo({ top: 0, behavior: 'auto' });
      }
    },
    [resolvedActiveKey, workspace, persistWorkspaceSettings, viewMode, reconciled.items]
  );

  const handleFocusQuestionInNotebook = useCallback(
    (qKey: string) => {
      if (qKey !== activeQuestionKey) {
        if (activeQuestionKey) {
          void autosaveRef.current?.flushQuestion(activeQuestionKey);
        }
        setActiveQuestionKey(qKey);
      }
    },
    [activeQuestionKey]
  );

  const handleStepQuestion = useCallback(
    (delta: -1 | 1) => {
      if (reconciled.items.length === 0) return;
      const nextIdx = Math.max(0, Math.min(reconciled.items.length - 1, activeIndex + delta));
      if (nextIdx !== activeIndex) {
        handleSelectQuestion(reconciled.items[nextIdx].questionKey);
      }
    },
    [reconciled.items, activeIndex, handleSelectQuestion]
  );

  const handleRetryQuestionSave = useCallback((qKey: string) => {
    void autosaveRef.current?.retryQuestion(qKey);
  }, []);

  const handleGlobalRetry = useCallback(() => {
    void autosaveRef.current?.retryAllFailed();
    if (pendingSettingsRetryRef.current) {
      void pendingSettingsRetryRef.current();
    }
  }, []);

  const handleConfirmPdfExport = useCallback(
    async (exportConfig: CorrectionPdfExportConfig) => {
      const ws = workspaceRef.current;
      const exam = selectedExamRef.current;

      const authCheck = authorizeCorrectionPdfExport({
        callerUid: currentUser?.uid,
        callerRole: effectiveRole,
        isAdmin,
        workspace: ws,
        selectedExam: exam,
      });
      if (!authCheck.allowed) {
        showToast?.(authCheck.reason || 'Không có quyền xuất PDF cho không gian này.', 'error');
        return;
      }

      const availableKeys = reconciled.items.map((it) => it.questionKey);
      const configCheck = validatePdfExportConfig(exportConfig, availableKeys);
      if (!configCheck.valid) {
        showToast?.(configCheck.errors[0] || 'Tùy chọn xuất PDF không hợp lệ.', 'error');
        return;
      }

      setIsPreparingExport(true);
      try {
        // Flush pending annotation/height edits through authenticated /api/correction/* before exporting
        if (autosaveRef.current?.hasPendingChanges()) {
          await autosaveRef.current.flushAll();
        }

        const latestSaveStates = autosaveRef.current?.getAllStates() || saveStatesByKey;
        const preparedQuestions = prepareExportQuestions({
          reconciledItems: reconciled.items,
          config: exportConfig,
          strokesByKey: strokesByKeyRef.current,
          heightsByKey: heightsByKeyRef.current,
          annotationsByKey: annotationsByKeyRef.current,
          defaultPaperStyle: paperStyleRef.current,
        });

        const integrity = assessExportIntegrity({
          preparedQuestions,
          annotationsByKey: annotationsByKeyRef.current,
          saveStatesByKey: latestSaveStates,
          includeHandwriting: exportConfig.includeHandwriting,
        });

        if (!integrity.canProceed) {
          showToast?.(
            integrity.blockingReason ||
              'Không thể xuất PDF vì dữ liệu bài giải chưa toàn vẹn. Vui lòng thử lại.',
            'error'
          );
          return;
        }

        setExportModalOpen(false);
        setActivePrintJob({
          config: exportConfig,
          preparedQuestions,
        });
      } finally {
        setIsPreparingExport(false);
      }
    },
    [currentUser?.uid, effectiveRole, isAdmin, reconciled.items, saveStatesByKey, showToast]
  );

  // Keyboard shortcuts: Undo/Redo, Tools, Spacebar Pan, Zoom, Focus Prev/Next
  useEffect(() => {
    if (!selectedExam || !workspace) return;

    const isTypingTarget = (target: EventTarget | null) => {
      const el = target as HTMLElement | null;
      if (!el) return false;
      return (
        el.tagName === 'INPUT' ||
        el.tagName === 'TEXTAREA' ||
        el.tagName === 'SELECT' ||
        el.isContentEditable
      );
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target)) return;

      const mod = e.ctrlKey || e.metaKey;

      if (mod && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
        return;
      }
      if ((mod && e.key.toLowerCase() === 'y') || (mod && e.shiftKey && e.key.toLowerCase() === 'z')) {
        e.preventDefault();
        handleRedo();
        return;
      }
      if (mod && (e.key === '=' || e.key === '+')) {
        e.preventDefault();
        handleZoomIn();
        return;
      }
      if (mod && e.key === '-') {
        e.preventDefault();
        handleZoomOut();
        return;
      }
      if (mod && e.key === '0') {
        e.preventDefault();
        handleZoomReset();
        return;
      }

      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        setSpacePanActive(true);
        return;
      }

      if (e.altKey && viewMode === 'focus') {
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          handleStepQuestion(-1);
          return;
        }
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          handleStepQuestion(1);
          return;
        }
      }

      if (!mod && !e.altKey) {
        switch (e.key.toLowerCase()) {
          case 'p':
            setToolSettings((prev) => ({ ...prev, activeTool: 'pen' }));
            break;
          case 'h':
            setToolSettings((prev) => ({ ...prev, activeTool: 'highlighter' }));
            break;
          case 'e':
            setToolSettings((prev) => ({ ...prev, activeTool: 'eraser' }));
            break;
          case 's':
          case 'v':
            setToolSettings((prev) => ({ ...prev, activeTool: 'select' }));
            break;
          case 'l':
            setToolSettings((prev) => ({ ...prev, activeTool: 'line' }));
            break;
          case 'a':
            setToolSettings((prev) => ({ ...prev, activeTool: 'arrow' }));
            break;
          case 'r':
            setToolSettings((prev) => ({ ...prev, activeTool: 'rect' }));
            break;
          case 'o':
            setToolSettings((prev) => ({ ...prev, activeTool: 'ellipse' }));
            break;
          case 't':
            setToolSettings((prev) => ({ ...prev, activeTool: 'text' }));
            break;
          case 'm':
            setToolSettings((prev) => ({ ...prev, activeTool: 'pan' }));
            break;
          default:
            break;
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setSpacePanActive(false);
      }
    };

    const onBlur = () => {
      setSpacePanActive(false);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [
    selectedExam,
    workspace,
    viewMode,
    handleUndo,
    handleRedo,
    handleZoomIn,
    handleZoomOut,
    handleZoomReset,
    handleStepQuestion,
  ]);

  // Ctrl+Wheel zoom on desk container
  useEffect(() => {
    const el = deskScrollRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const delta = e.deltaY < 0 ? ZOOM_STEP * 0.75 : -ZOOM_STEP * 0.75;
      setZoomLevel((prev) => {
        const next = clampZoomLevel(prev + delta);
        setWorkspace((ws) => (ws ? { ...ws, zoomLevel: next } : ws));
        scheduleZoomPersist(next);
        return next;
      });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [scheduleZoomPersist, Boolean(workspace)]);

  // Desk drag-to-pan (active when Pan tool selected, Spacebar held, or middle-mouse drag)
  const handleDeskPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const isMiddleClick = e.pointerType === 'mouse' && e.button === 1;
      const isPanMode = toolSettings.activeTool === 'pan' || spacePanActive;
      if (!isPanMode && !isMiddleClick) return;

      const el = deskScrollRef.current;
      if (!el) return;
      // Don't hijack clicks on buttons/inputs/resize handles inside questions
      const target = e.target as HTMLElement | null;
      if (target && target.closest('[data-resize-handle], button, input, textarea, a')) return;

      e.preventDefault();
      panGestureRef.current = {
        active: true,
        pointerId: e.pointerId,
        startClientX: e.clientX,
        startClientY: e.clientY,
        startScrollLeft: el.scrollLeft,
        startScrollTop: el.scrollTop,
      };
      setIsPanningDesk(true);
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture errors
      }
    },
    [toolSettings.activeTool, spacePanActive]
  );

  const handleDeskPointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const pan = panGestureRef.current;
    if (!pan || !pan.active || pan.pointerId !== e.pointerId) return;
    const el = deskScrollRef.current;
    if (!el) return;
    el.scrollLeft = pan.startScrollLeft - (e.clientX - pan.startClientX);
    el.scrollTop = pan.startScrollTop - (e.clientY - pan.startClientY);
  }, []);

  const handleDeskPointerEnd = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const pan = panGestureRef.current;
    if (!pan || pan.pointerId !== e.pointerId) return;
    panGestureRef.current = null;
    setIsPanningDesk(false);
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }
  }, []);

  const handleSyncSourceSnapshot = useCallback(async () => {
    if (!workspace || !selectedExam) return;
    setIsSyncingSnapshot(true);
    const res = await syncWorkspaceSourceSnapshot(workspace, selectedExam);
    setIsSyncingSnapshot(false);
    if (res.ok && res.data) {
      setWorkspace(res.data);
      showToast?.('Đã cập nhật mốc đối chiếu đề gốc. Các bài giải đã lưu được giữ nguyên.');
    } else {
      showToast?.(res.error || 'Không thể cập nhật mốc đối chiếu.', 'error');
    }
  }, [workspace, selectedExam, showToast]);

  const activeHistoryStatus = useMemo(() => {
    void historyTick;
    return historyRef.current.getStatus(resolvedActiveKey);
  }, [resolvedActiveKey, historyTick]);

  // Combined workspace save indicator (prioritizes error > saving > unsaved > saved > idle)
  const effectiveSaveStatus: QuestionSaveStatus = useMemo(() => {
    if (aggregateAnnotationStatus === 'error' || settingsSaveStatus === 'error') return 'error';
    if (aggregateAnnotationStatus === 'saving' || settingsSaveStatus === 'saving') return 'saving';
    if (aggregateAnnotationStatus === 'unsaved') return 'unsaved';
    if (aggregateAnnotationStatus === 'saved' || settingsSaveStatus === 'saved') return 'saved';
    return 'idle';
  }, [aggregateAnnotationStatus, settingsSaveStatus]);

  const firstAnnotationError = useMemo(() => {
    for (const st of Object.values(saveStatesByKey)) {
      if (st.status === 'error' && st.lastError) return st.lastError;
    }
    return settingsSaveError;
  }, [saveStatesByKey, settingsSaveError]);

  const hasRevisionConflict = useMemo(
    () =>
      Object.values(saveStatesByKey).some(
        (st) => st.status === 'error' && st.lastErrorCode === 'revision_conflict'
      ),
    [saveStatesByKey]
  );

  const handleReloadAfterConflict = useCallback(() => {
    if (!selectedExamRef.current) return;
    void handleOpenExam(selectedExamRef.current);
  }, [handleOpenExam]);

  // Defense-in-depth teacher/admin role guard
  if (!isAuthorizedTeacher) {
    return (
      <div className="max-w-lg mx-auto mt-16 p-6 rounded-xl border border-slate-200 bg-white text-center space-y-3">
        <ShieldAlert className="w-8 h-8 text-slate-400 mx-auto" />
        <h2 className="text-base font-semibold text-slate-900">
          Không gian Chữa đề chỉ dành cho Giáo viên
        </h2>
        <p className="text-sm text-slate-600">
          Tài khoản hiện tại không có quyền truy cập khu vực chữa đề riêng tư của giáo viên.
        </p>
      </div>
    );
  }

  // Selector Screen
  if (!selectedExam || !workspace) {
    return (
      <div className="space-y-4">
        {workspaceLoadError && (
          <div
            role="alert"
            className="max-w-5xl mx-auto p-3.5 rounded-xl border border-red-200 bg-red-50/80 flex items-start justify-between gap-3 text-xs text-red-800"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-medium text-red-900">Không thể mở không gian chữa đề</p>
                <p className="mt-0.5 text-red-800">{workspaceLoadError}</p>
              </div>
            </div>
            {failedOpenExam && (
              <button
                type="button"
                onClick={() => void handleOpenExam(failedOpenExam)}
                disabled={openingExamId !== null}
                className="px-3 py-1.5 rounded-lg bg-white border border-red-200 text-xs font-medium text-red-800 hover:bg-red-50 disabled:opacity-50 transition cursor-pointer shrink-0"
              >
                {openingExamId === failedOpenExam.id ? 'Đang thử lại...' : 'Thử mở lại'}
              </button>
            )}
          </div>
        )}
        <CorrectionExamSelector
          subjects={subjects}
          isAdmin={isAdmin}
          currentUid={currentUser?.uid || null}
          openingExamId={openingExamId}
          onSelectExam={handleOpenExam}
        />
      </div>
    );
  }

  const totalQuestions = reconciled.items.length;
  const isPanCursor = toolSettings.activeTool === 'pan' || spacePanActive;
  const scaledWidthPx = Math.round(CORRECTION_LOGICAL_SHEET_WIDTH * zoomLevel);
  const scaledHeightPx =
    unscaledContentHeight > 0 ? Math.ceil(unscaledContentHeight * zoomLevel) : undefined;

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)] bg-[#ECEFF4] overflow-hidden relative">
      {/* Minimal 48px Sticky Top Workspace Bar */}
      <header className="h-12 shrink-0 bg-white/95 backdrop-blur-xs border-b border-slate-200/90 px-3 sm:px-4 flex items-center justify-between gap-3 z-20">
        {/* Left: Back, Navigator toggle, Exam title */}
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <button
            type="button"
            onClick={() => void handleExitWorkspace()}
            disabled={isExiting}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50 transition cursor-pointer shrink-0 whitespace-nowrap"
            title="Lưu và quay lại danh sách đề thi"
          >
            {isExiting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <ArrowLeft className="w-4 h-4" />
            )}
            <span className="hidden sm:inline">Danh sách đề</span>
          </button>

          <span className="h-4 w-px bg-slate-200 shrink-0" aria-hidden="true" />

          <button
            type="button"
            onClick={() => setNavigatorOpen((prev) => !prev)}
            aria-pressed={navigatorOpen}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer shrink-0 whitespace-nowrap ${
              navigatorOpen
                ? 'bg-slate-100 text-slate-900'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
            title={navigatorOpen ? 'Ẩn mục lục câu hỏi' : 'Hiện mục lục câu hỏi'}
          >
            <PanelLeft className="w-4 h-4" />
            <span className="hidden md:inline">Mục lục</span>
          </button>

          <h1
            className="text-xs sm:text-sm font-semibold text-slate-900 truncate pl-1"
            title={selectedExam.title}
          >
            {selectedExam.title}
          </h1>
        </div>

        {/* Center: Mode A / Mode B Segmented Control */}
        <div
          role="group"
          aria-label="Chế độ xem bài chữa"
          className="inline-flex rounded-lg border border-slate-200 bg-slate-100/80 p-0.5 shrink-0"
        >
          <button
            type="button"
            onClick={() => handleChangeViewMode('focus')}
            aria-pressed={viewMode === 'focus'}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              viewMode === 'focus'
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Square className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Tập trung từng câu</span>
            <span className="sm:hidden">Từng câu</span>
          </button>
          <button
            type="button"
            onClick={() => handleChangeViewMode('notebook')}
            aria-pressed={viewMode === 'notebook'}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              viewMode === 'notebook'
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Vở liên tục</span>
            <span className="sm:hidden">Liên tục</span>
          </button>
        </div>

        {/* Right: PDF Export, Writing-area settings popover, Quiet Question Counter & Save Status */}
        <div className="flex items-center justify-end gap-2 sm:gap-2.5 shrink-0">
          {totalQuestions > 0 && (
            <button
              type="button"
              onClick={() => {
                setWorkspaceSettingsOpen(false);
                setExportModalOpen(true);
              }}
              disabled={Boolean(activePrintJob)}
              title="Xuất PDF bài chữa đề (A4 vector)"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50 transition cursor-pointer whitespace-nowrap"
            >
              <FileDown className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden md:inline">Xuất PDF</span>
            </button>
          )}

          {/* Compact Workspace Writing-Area Preferences Popover (keeps DrawingToolbar uncluttered) */}
          <div ref={workspaceSettingsPopoverRef} className="relative">
            <button
              type="button"
              onClick={() => setWorkspaceSettingsOpen((prev) => !prev)}
              aria-expanded={workspaceSettingsOpen}
              aria-haspopup="dialog"
              aria-label="Tùy chọn vùng viết"
              title="Tùy chọn vùng viết (tự động mở rộng)"
              className={`inline-flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer whitespace-nowrap ${
                workspaceSettingsOpen
                  ? 'bg-slate-100 text-slate-900'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden lg:inline">Vùng viết</span>
            </button>

            {workspaceSettingsOpen && (
              <div
                role="dialog"
                aria-label="Tùy chọn vùng viết"
                className="absolute right-0 top-full mt-2 w-72 p-3.5 rounded-xl bg-white border border-slate-200 shadow-xl z-40"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <label
                      htmlFor="correction-auto-expand-toggle"
                      className="block text-xs font-semibold text-slate-900 cursor-pointer"
                    >
                      Tự động mở rộng vùng viết
                    </label>
                    <p className="text-[11px] leading-relaxed text-slate-500">
                      Tự động tăng chiều cao khi nét viết tiến gần mép dưới. Khi tắt, bạn vẫn có thể kéo mép dưới để chỉnh tay.
                    </p>
                  </div>
                  <button
                    id="correction-auto-expand-toggle"
                    type="button"
                    role="switch"
                    aria-checked={autoExpandEnabled}
                    onClick={handleToggleAutoExpand}
                    className={`relative inline-flex h-5 w-9 shrink-0 mt-0.5 items-center rounded-full transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
                      autoExpandEnabled ? 'bg-slate-900' : 'bg-slate-300'
                    }`}
                  >
                    <span
                      className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform ${
                        autoExpandEnabled ? 'translate-x-4.5' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
                <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
                  <span>Áp dụng riêng cho không gian này</span>
                  <span className={autoExpandEnabled ? 'text-slate-700 font-medium' : 'text-slate-400'}>
                    {autoExpandEnabled ? 'Đang bật' : 'Đang tắt'}
                  </span>
                </div>
              </div>
            )}
          </div>

          {totalQuestions > 0 && (
            <span className="text-xs font-medium text-slate-600 tabular-nums whitespace-nowrap">
              Câu {activeIndex + 1} / {totalQuestions}
            </span>
          )}

          {effectiveSaveStatus === 'unsaved' && (
            <span className="hidden sm:inline text-[11px] font-medium text-amber-700 whitespace-nowrap">
              Chưa lưu
            </span>
          )}
          {effectiveSaveStatus === 'saving' && (
            <span className="hidden sm:inline-flex items-center gap-1 text-[11px] text-slate-500 whitespace-nowrap">
              <Loader2 className="w-3 h-3 animate-spin" />
              <span>Đang lưu</span>
            </span>
          )}
          {effectiveSaveStatus === 'saved' && (
            <span className="hidden sm:inline text-[11px] text-slate-500 whitespace-nowrap">
              Đã lưu
            </span>
          )}
          {effectiveSaveStatus === 'error' && (
            <button
              type="button"
              onClick={hasRevisionConflict ? handleReloadAfterConflict : handleGlobalRetry}
              title={firstAnnotationError || 'Lưu thất bại. Nhấn để thử lại.'}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-red-50 border border-red-200 text-[11px] font-medium text-red-700 hover:bg-red-100 transition cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className="w-3 h-3" />
              <span>
                {hasRevisionConflict ? 'Xung đột phiên bản · Tải lại' : 'Lưu thất bại · Thử lại'}
              </span>
            </button>
          )}
        </div>
      </header>

      {hasRevisionConflict && (
        <div
          role="alert"
          className="shrink-0 bg-amber-50 border-b border-amber-200 px-4 py-2 flex items-center justify-between gap-3 text-xs text-amber-900 z-20"
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
            <span className="truncate">
              Bài giải vừa được cập nhật ở tab hoặc thiết bị khác. Hệ thống đã dừng tự động lưu để tránh ghi đè nét vẽ.
            </span>
          </div>
          <button
            type="button"
            onClick={handleReloadAfterConflict}
            className="px-2.5 py-1 rounded-md bg-white border border-amber-300 text-xs font-medium text-amber-900 hover:bg-amber-100 transition cursor-pointer shrink-0"
          >
            Tải lại phiên bản mới nhất
          </button>
        </div>
      )}

      {/* Top-docked toolbar placement (when teacher toggles dock to top) */}
      {totalQuestions > 0 && dockPosition === 'top' && (
        <DrawingToolbar
          settings={toolSettings}
          onChangeSettings={handleChangeToolSettings}
          canUndo={activeHistoryStatus.canUndo}
          canRedo={activeHistoryStatus.canRedo}
          onUndo={handleUndo}
          onRedo={handleRedo}
          zoomLevel={zoomLevel}
          onZoomIn={handleZoomIn}
          onZoomOut={handleZoomOut}
          onZoomReset={handleZoomReset}
          paperStyle={paperStyle}
          onChangePaperStyle={handleChangePaperStyle}
          palmRejectionEnabled={palmRejectionEnabled}
          onTogglePalmRejection={handleTogglePalmRejection}
          dockPosition={dockPosition}
          onToggleDockPosition={() =>
            setDockPosition((prev) => (prev === 'bottom' ? 'top' : 'bottom'))
          }
        />
      )}

      {/* Workspace Body: Collapsible Navigator + Paper Desk */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        <QuestionNavigatorSidebar
          isOpen={navigatorOpen}
          onCloseMobile={() => {
            if (typeof window !== 'undefined' && window.innerWidth < 1024) {
              setNavigatorOpen(false);
            }
          }}
          reconciled={reconciled}
          annotationsByKey={annotationsByKey}
          strokesByKey={strokesByKey}
          saveStatesByKey={saveStatesByKey}
          activeQuestionKey={resolvedActiveKey}
          onSelectQuestion={handleSelectQuestion}
          onSyncSourceSnapshot={handleSyncSourceSnapshot}
          isSyncingSnapshot={isSyncingSnapshot}
        />

        {/* Calm Paper-First Desk Surface with Zoom & Pan */}
        <div
          ref={deskScrollRef}
          onPointerDown={handleDeskPointerDown}
          onPointerMove={handleDeskPointerMove}
          onPointerUp={handleDeskPointerEnd}
          onPointerCancel={handleDeskPointerEnd}
          className={`flex-1 overflow-auto px-4 sm:px-8 py-6 sm:py-8 ${
            isPanCursor
              ? isPanningDesk
                ? 'cursor-grabbing select-none'
                : 'cursor-grab select-none'
              : ''
          }`}
        >
          {totalQuestions === 0 ? (
            <div className="max-w-lg mx-auto mt-12 p-8 rounded-xl border border-slate-200 bg-white text-center">
              <FileText className="w-8 h-8 text-slate-300 mx-auto" />
              <h2 className="mt-3 text-base font-medium text-slate-900">
                Đề thi chưa có câu hỏi
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Hãy bổ sung câu hỏi trong mục Bài tập & Bài thi, sau đó mở lại không gian Chữa đề.
              </p>
              <button
                type="button"
                onClick={() => void handleExitWorkspace()}
                className="mt-4 px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 transition cursor-pointer"
              >
                Quay lại danh sách đề
              </button>
            </div>
          ) : (
            /* Responsive at 100% zoom; exact scaled scroll frame at any other zoom level */
            <div
              style={
                Math.abs(zoomLevel - 1) < 0.001
                  ? undefined
                  : {
                      width: `${scaledWidthPx}px`,
                      height: scaledHeightPx ? `${scaledHeightPx}px` : undefined,
                      margin: '0 auto',
                      position: 'relative',
                    }
              }
              className={Math.abs(zoomLevel - 1) < 0.001 ? 'w-full max-w-[900px] mx-auto' : ''}
            >
              <div
                ref={scaledContentRef}
                style={
                  Math.abs(zoomLevel - 1) < 0.001
                    ? undefined
                    : {
                        width: `${CORRECTION_LOGICAL_SHEET_WIDTH}px`,
                        transform: `scale(${zoomLevel})`,
                        transformOrigin: 'top left',
                      }
                }
              >
                {viewMode === 'focus' && activeItem ? (
                  /* Mode A: Single-Question Focus Mode */
                  <div className="space-y-6 pb-28">
                    <QuestionSolutionSheet
                      key={activeItem.questionKey}
                      item={activeItem}
                      annotation={annotationsByKey[activeItem.questionKey]}
                      strokes={strokesByKey[activeItem.questionKey] || EMPTY_STROKES}
                      areaHeightPx={resolveQuestionAreaHeight(
                        activeItem.questionKey,
                        heightsByKey,
                        annotationsByKey[activeItem.questionKey]?.areaHeightPx
                      )}
                      paperStyle={paperStyle}
                      toolSettings={toolSettings}
                      palmRejectionEnabled={palmRejectionEnabled}
                      autoExpandEnabled={autoExpandEnabled}
                      lastStylusTimeRef={lastStylusTimeRef}
                      spacePanActive={spacePanActive}
                      zoomLevel={zoomLevel}
                      viewMode="focus"
                      isActive={true}
                      saveState={saveStatesByKey[activeItem.questionKey]}
                      onCommitStrokes={handleCommitStrokes}
                      onResizeHeight={handleResizeHeight}
                      onAutoExpandHeight={handleAutoExpandHeight}
                      onRetrySave={handleRetryQuestionSave}
                    />

                    {/* Clean bottom Previous / Next controls */}
                    <div className="w-full flex items-center justify-between pt-2">
                      <button
                        type="button"
                        onClick={() => handleStepQuestion(-1)}
                        disabled={activeIndex <= 0}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200/90 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
                      >
                        <ChevronLeft className="w-4 h-4" />
                        <span>Câu trước</span>
                      </button>

                      <span className="text-xs text-slate-500 tabular-nums">
                        Câu {activeIndex + 1} / {totalQuestions}
                      </span>

                      <button
                        type="button"
                        onClick={() => handleStepQuestion(1)}
                        disabled={activeIndex >= totalQuestions - 1}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200/90 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
                      >
                        <span>Câu tiếp</span>
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ) : (
                  /* Mode B: Continuous Vertical Notebook Mode */
                  <div className="space-y-8 pb-28">
                    {reconciled.items.map((item) => (
                      <QuestionSolutionSheet
                        key={item.questionKey}
                        item={item}
                        annotation={annotationsByKey[item.questionKey]}
                        strokes={strokesByKey[item.questionKey] || EMPTY_STROKES}
                        areaHeightPx={resolveQuestionAreaHeight(
                          item.questionKey,
                          heightsByKey,
                          annotationsByKey[item.questionKey]?.areaHeightPx
                        )}
                        paperStyle={paperStyle}
                        toolSettings={toolSettings}
                        palmRejectionEnabled={palmRejectionEnabled}
                        autoExpandEnabled={autoExpandEnabled}
                        lastStylusTimeRef={lastStylusTimeRef}
                        spacePanActive={spacePanActive}
                        zoomLevel={zoomLevel}
                        viewMode="notebook"
                        isActive={item.questionKey === resolvedActiveKey}
                        saveState={saveStatesByKey[item.questionKey]}
                        onFocusQuestion={handleFocusQuestionInNotebook}
                        onCommitStrokes={handleCommitStrokes}
                        onResizeHeight={handleResizeHeight}
                        onAutoExpandHeight={handleAutoExpandHeight}
                        onRetrySave={handleRetryQuestionSave}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom floating Scrble Ink-inspired toolbar */}
      {totalQuestions > 0 && dockPosition === 'bottom' && (
        <DrawingToolbar
          settings={toolSettings}
          onChangeSettings={handleChangeToolSettings}
          canUndo={activeHistoryStatus.canUndo}
          canRedo={activeHistoryStatus.canRedo}
          onUndo={handleUndo}
          onRedo={handleRedo}
          zoomLevel={zoomLevel}
          onZoomIn={handleZoomIn}
          onZoomOut={handleZoomOut}
          onZoomReset={handleZoomReset}
          paperStyle={paperStyle}
          onChangePaperStyle={handleChangePaperStyle}
          palmRejectionEnabled={palmRejectionEnabled}
          onTogglePalmRejection={handleTogglePalmRejection}
          dockPosition={dockPosition}
          onToggleDockPosition={() =>
            setDockPosition((prev) => (prev === 'bottom' ? 'top' : 'bottom'))
          }
        />
      )}

      {/* Phase E: Compact PDF Export Configuration Modal */}
      <CorrectionPdfExportModal
        isOpen={exportModalOpen}
        examTitle={selectedExam.title}
        subjectName={selectedExam.subjectName || workspace.subjectName}
        reconciledItems={reconciled.items}
        strokesByKey={strokesByKey}
        heightsByKey={heightsByKey}
        annotationsByKey={annotationsByKey}
        saveStatesByKey={saveStatesByKey}
        defaultPaperStyle={paperStyle}
        isPreparingExport={isPreparingExport}
        onRetryFailedSaves={handleGlobalRetry}
        onConfirmExport={(cfg) => void handleConfirmPdfExport(cfg)}
        onClose={() => setExportModalOpen(false)}
      />

      {/* Phase E: Top-Level React Print Portal (#smartexam-pdf-print-root) */}
      {activePrintJob && (
        <CorrectionPdfPrintPortal
          config={activePrintJob.config}
          preparedQuestions={activePrintJob.preparedQuestions}
          subjectName={selectedExam.subjectName || workspace.subjectName}
          callerUid={currentUser?.uid}
          onComplete={() => setActivePrintJob(null)}
          onError={(msg) => showToast?.(msg, 'error')}
        />
      )}
    </div>
  );
};
