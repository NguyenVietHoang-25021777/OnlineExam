import React, { useState, useMemo } from 'react';
import {
  Atom,
  Search,
  Compass,
  Waves,
  Zap,
  Cpu,
  Flame,
  Wind,
  Magnet,
  ArrowLeft,
  BookOpen,
  Calculator,
  CheckCircle2,
  ChevronRight,
  Layers,
  GraduationCap,
  Sliders,
  Library,
  Wrench,
  Target,
  FileSpreadsheet,
  Plus,
  Trash2,
  Clock,
  Filter,
  RotateCcw,
  Eye,
  X,
  Award,
} from 'lucide-react';
import {
  LAB_AREAS,
  CURRICULUM_KNOWLEDGE_STRANDS,
  TEXTBOOK_SERIES_LIST,
  PHYSICS_SUBJECT_CATEGORIES,
  PHYSICS_EXPERIMENTS,
  ALL_44_CORE_EXPERIMENTS,
  IMPLEMENTED_CORE_EXPERIMENTS,
  SPECIALIZED_LEARNING_TOPICS,
  CATALOG_INVENTORY_SUMMARY,
  KNTT_TEXTBOOKS,
  KNTT_CURRICULUM_LESSONS,
  KNTT_SUBJECT_CATEGORIES,
  KNTT_COVERAGE_ACCOUNTING_SUMMARY,
  CANONICAL_ENTRY_TAXONOMY_MAP,
  getKNTTLessonsForCatalogEntry,
  getKNTTSequenceOrderForEntry,
  filterCatalogExperiments,
  findExperimentByIdOrAlias,
  findExperimentOrReservedById,
  resolveCanonicalExperimentId,
  PhysicsSubjectId,
  PhysicsExperimentId,
  PhysicsExperimentMeta,
  PhysicsGrade,
  LabAreaId,
  KnowledgeStrandId,
  TextbookSeriesId,
  ImplementationStatus,
  DifficultyLevel,
  CurriculumMappingStatus,
  TextbookReferenceStatus,
  SpecializedTopicMeta,
  KNTTSubjectCategoryId,
  KNTTLessonCoverageStatus,
  KNTTCurriculumLesson,
} from './physicsCatalog';
import { MechanicsSimulations } from './MechanicsSimulations';
import { Grade10ExpansionSimulations } from './Grade10ExpansionSimulations';
import { Grade11ExpansionSimulations } from './Grade11ExpansionSimulations';
import { Grade12ExpansionSimulations } from './Grade12ExpansionSimulations';
import { Grade10SpecializedTopicsView } from './Grade10SpecializedTopicsView';
import { Grade11SpecializedTopicsView } from './Grade11SpecializedTopicsView';
import { Grade12SpecializedTopicsView } from './Grade12SpecializedTopicsView';
import { WavesSimulations } from './WavesSimulations';
import { ElectricFieldSimulations } from './ElectricFieldSimulations';
import { CircuitLabSimulation } from './CircuitLabSimulation';
import { ThermalSimulations } from './ThermalSimulations';
import { IdealGasSimulations } from './IdealGasSimulations';
import { MagnetismSimulations } from './MagnetismSimulations';
import { THPTQGProblemLabView } from './THPTQGProblemLabView';
import { MathRenderer } from '../common/MathRenderer';

interface ParameterSnapshotRun {
  id: string;
  experimentId: PhysicsExperimentId;
  experimentTitle: string;
  runLabel: string;
  independentParams: string;
  measuredResult: string;
  scientificNote: string;
  timestamp: string;
}

const DEFAULT_SNAPSHOT_RUNS: ParameterSnapshotRun[] = [
  {
    id: 'snap-1',
    experimentId: 'exp_4_oblique_projectile',
    experimentTitle: 'Ném xiên (Oblique Projectile)',
    runLabel: 'Cấu hình A — Góc bắn 30°',
    independentParams: 'v₀ = 20 m/s, α = 30°, h₀ = 0 m, g = 10 m/s²',
    measuredResult: 'L = 34.64 m | H_max = 5.00 m | T = 2.00 s',
    scientificNote: 'Góc 30° và 60° cho cùng tầm bay xa ngang L = 34.64 m trên mặt đất phẳng.',
    timestamp: 'Mẫu chuẩn #1',
  },
  {
    id: 'snap-2',
    experimentId: 'exp_4_oblique_projectile',
    experimentTitle: 'Ném xiên (Oblique Projectile)',
    runLabel: 'Cấu hình B — Góc bắn tối ưu 45°',
    independentParams: 'v₀ = 20 m/s, α = 45°, h₀ = 0 m, g = 10 m/s²',
    measuredResult: 'L_max = 40.00 m | H_max = 10.00 m | T = 2.83 s',
    scientificNote: 'Đạt tầm bay xa cực đại L_max = v₀²/g khi α = 45°.',
    timestamp: 'Mẫu chuẩn #2',
  },
  {
    id: 'snap-3',
    experimentId: 'exp_15_boyle_law',
    experimentTitle: 'Định luật Boyle — Đẳng nhiệt',
    runLabel: 'Cấu hình C — Nén đẳng nhiệt V giảm 50%',
    independentParams: 'n = 1.0 mol, T = 300 K (const), V: 20 L → 10 L',
    measuredResult: 'p₁ = 1.23 atm → p₂ = 2.46 atm (p·V = 24.63 atm·L)',
    scientificNote: 'Tích p·V bảo toàn khi nhiệt độ tuyệt đối T giữ không đổi.',
    timestamp: 'Mẫu chuẩn #3',
  },
];

export const VirtualPhysicsLabView: React.FC = () => {
  // Navigation & Area State
  const [selectedArea, setSelectedArea] = useState<LabAreaId | 'thptqg-problem-lab'>('core');
  const [coreNavigationMode, setCoreNavigationMode] = useState<'kntt-lessons' | 'catalog-cards'>(
    'kntt-lessons'
  );
  const [activeExperimentId, setActiveExperimentId] = useState<PhysicsExperimentId | null>(null);
  const [activeSpecializedTopicId, setActiveSpecializedTopicId] = useState<string | null>(null);
  const [activeLessonContextId, setActiveLessonContextId] = useState<string | null>(null);
  const [returnToSpecializedTopicId, setReturnToSpecializedTopicId] = useState<string | null>(null);
  const [inspectedPlannedExperiment, setInspectedPlannedExperiment] =
    useState<PhysicsExperimentMeta | null>(null);
  const [inspectedSpecializedTopic, setInspectedSpecializedTopic] =
    useState<SpecializedTopicMeta | null>(null);

  // Free Exploration Embedded Workbench Simulation State
  const [workbenchExperimentId, setWorkbenchExperimentId] =
    useState<PhysicsExperimentId>('exp_4_oblique_projectile');
  const [showEmbeddedWorkbenchCanvas, setShowEmbeddedWorkbenchCanvas] = useState<boolean>(true);

  // Multi-Dimensional Curriculum Filter State
  const [selectedGrade, setSelectedGrade] = useState<PhysicsGrade | 'all'>('all');
  const [selectedKNTTCategory, setSelectedKNTTCategory] = useState<KNTTSubjectCategoryId | 'all'>(
    'all'
  );
  const [selectedCoverageStatus, setSelectedCoverageStatus] = useState<
    KNTTLessonCoverageStatus | 'all'
  >('all');
  const [selectedStrand, setSelectedStrand] = useState<KnowledgeStrandId | 'all'>('all');
  const [selectedSubject, setSelectedSubject] = useState<PhysicsSubjectId | 'all'>('all');
  const [selectedTextbook, setSelectedTextbook] = useState<TextbookSeriesId | 'all'>('all');
  const [selectedStatus, setSelectedStatus] = useState<ImplementationStatus | 'all'>('all');
  const [selectedDifficulty, setSelectedDifficulty] = useState<DifficultyLevel | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Free Exploration Snapshot Comparison State
  const [snapshotRuns, setSnapshotRuns] = useState<ParameterSnapshotRun[]>(DEFAULT_SNAPSHOT_RUNS);
  const [newRunLabel, setNewRunLabel] = useState<string>('');
  const [newIndependentParams, setNewIndependentParams] = useState<string>('');
  const [newMeasuredResult, setNewMeasuredResult] = useState<string>('');
  const [newScientificNote, setNewScientificNote] = useState<string>('');
  const [showSnapshotForm, setShowSnapshotForm] = useState<boolean>(false);

  const activeExperiment: PhysicsExperimentMeta | undefined = useMemo(() => {
    const found = findExperimentOrReservedById(activeExperimentId);
    return found && found.implementationStatus === 'implemented' ? found : undefined;
  }, [activeExperimentId]);

  const workbenchExperiment: PhysicsExperimentMeta = useMemo(() => {
    const found = findExperimentOrReservedById(workbenchExperimentId);
    return found && found.implementationStatus === 'implemented'
      ? found
      : IMPLEMENTED_CORE_EXPERIMENTS[0];
  }, [workbenchExperimentId]);

  const activeSpecializedTopic: SpecializedTopicMeta | undefined = useMemo(
    () =>
      SPECIALIZED_LEARNING_TOPICS.find(
        t => t.id === activeSpecializedTopicId && t.implementationStatus === 'implemented'
      ),
    [activeSpecializedTopicId]
  );

  const activeLessonContext: KNTTCurriculumLesson | undefined = useMemo(() => {
    if (activeLessonContextId) {
      const found = KNTT_CURRICULUM_LESSONS.find(l => l.id === activeLessonContextId);
      if (found) return found;
    }
    if (activeExperiment) {
      const linked = getKNTTLessonsForCatalogEntry(activeExperiment.id);
      return linked[0];
    }
    return undefined;
  }, [activeLessonContextId, activeExperiment]);

  const activeSubjectMeta = useMemo(
    () =>
      activeExperiment
        ? PHYSICS_SUBJECT_CATEGORIES.find(s => s.id === activeExperiment.subjectId)
        : selectedSubject !== 'all'
        ? PHYSICS_SUBJECT_CATEGORIES.find(s => s.id === selectedSubject)
        : undefined,
    [activeExperiment, selectedSubject]
  );

  const activeStrandMeta = useMemo(
    () =>
      activeExperiment
        ? CURRICULUM_KNOWLEDGE_STRANDS.find(st => st.id === activeExperiment.knowledgeStrand)
        : undefined,
    [activeExperiment]
  );

  const getTextbookSeriesLabel = (seriesId: TextbookSeriesId): string => {
    const found = TEXTBOOK_SERIES_LIST.find(t => t.id === seriesId);
    return found ? found.titleVi : seriesId;
  };

  const getTextbookSeriesShortCode = (seriesId: TextbookSeriesId): string => {
    const found = TEXTBOOK_SERIES_LIST.find(t => t.id === seriesId);
    return found ? found.shortCode : seriesId;
  };

  // Available strands for the currently selected grade
  const availableStrandsForGrade = useMemo(() => {
    if (selectedGrade === 'all') return CURRICULUM_KNOWLEDGE_STRANDS;
    return CURRICULUM_KNOWLEDGE_STRANDS.filter(s => s.grade === selectedGrade);
  }, [selectedGrade]);

  // Filtered experiments using the unified catalog filter engine (across all 44 core experiments in Core Lab, or 34 implemented in Free Exploration)
  const filteredExperiments = useMemo(() => {
    const effectiveStatus: ImplementationStatus | 'all' =
      selectedArea === 'free-exploration' ? 'implemented' : selectedStatus;
    const sourceList =
      selectedArea === 'free-exploration'
        ? IMPLEMENTED_CORE_EXPERIMENTS
        : ALL_44_CORE_EXPERIMENTS;

    const effectiveArea: LabAreaId =
      selectedArea === 'thptqg-problem-lab' ? 'core' : selectedArea;

    const results = filterCatalogExperiments(sourceList, {
      query: searchQuery,
      area: effectiveArea,
      grade: selectedGrade,
      knowledgeStrand: selectedStrand,
      textbookSeries: selectedTextbook,
      implementationStatus: effectiveStatus,
      difficulty: selectedDifficulty,
      subjectId: selectedSubject,
      knttCategoryId: selectedKNTTCategory,
      includeSecondaryCategoryMatches: true,
    });

    // Sort strictly by KNTT textbook lesson sequence order
    return [...results].sort(
      (a, b) => getKNTTSequenceOrderForEntry(a.id) - getKNTTSequenceOrderForEntry(b.id)
    );
  }, [
    selectedArea,
    searchQuery,
    selectedGrade,
    selectedStrand,
    selectedTextbook,
    selectedStatus,
    selectedDifficulty,
    selectedSubject,
    selectedKNTTCategory,
  ]);

  // Filtered KNTT Main Textbook Lessons (Area A — 85 Main Lessons)
  const filteredMainKNTTLessons = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return KNTT_CURRICULUM_LESSONS.filter(lesson => {
      if (lesson.textbookType !== 'MAIN') return false;
      if (selectedGrade !== 'all' && lesson.grade !== selectedGrade) return false;
      if (
        selectedKNTTCategory !== 'all' &&
        lesson.subjectCategoryId !== selectedKNTTCategory &&
        !(lesson.secondaryCategoryIds ?? []).includes(selectedKNTTCategory)
      ) {
        return false;
      }
      if (
        selectedCoverageStatus !== 'all' &&
        lesson.coverageStatus !== selectedCoverageStatus
      ) {
        return false;
      }
      if (!q) return true;
      const inTitle =
        lesson.lessonTitleVi.toLowerCase().includes(q) ||
        lesson.lessonNumberLabel.toLowerCase().includes(q) ||
        lesson.chapterOrTopicTitleVi.toLowerCase().includes(q) ||
        lesson.summaryVi.toLowerCase().includes(q);
      const inLinkedId = lesson.linkedExperimentIds.some(id => id.toLowerCase().includes(q));
      return inTitle || inLinkedId;
    });
  }, [searchQuery, selectedGrade, selectedKNTTCategory, selectedCoverageStatus]);

  // Filtered KNTT Specialized Textbook Lessons (Area B — 31 Specialized Lessons)
  const filteredSpecializedKNTTLessons = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return KNTT_CURRICULUM_LESSONS.filter(lesson => {
      if (lesson.textbookType !== 'SPECIALIZED') return false;
      if (selectedGrade !== 'all' && lesson.grade !== selectedGrade) return false;
      if (
        selectedKNTTCategory !== 'all' &&
        lesson.subjectCategoryId !== selectedKNTTCategory &&
        !(lesson.secondaryCategoryIds ?? []).includes(selectedKNTTCategory)
      ) {
        return false;
      }
      if (
        selectedCoverageStatus !== 'all' &&
        lesson.coverageStatus !== selectedCoverageStatus
      ) {
        return false;
      }
      if (!q) return true;
      const inTitle =
        lesson.lessonTitleVi.toLowerCase().includes(q) ||
        lesson.lessonNumberLabel.toLowerCase().includes(q) ||
        lesson.chapterOrTopicTitleVi.toLowerCase().includes(q) ||
        lesson.summaryVi.toLowerCase().includes(q);
      const inLinkedId = lesson.linkedExperimentIds.some(id => id.toLowerCase().includes(q));
      return inTitle || inLinkedId;
    });
  }, [searchQuery, selectedGrade, selectedKNTTCategory, selectedCoverageStatus]);

  const resetAllFilters = () => {
    setSelectedGrade('all');
    setSelectedKNTTCategory('all');
    setSelectedCoverageStatus('all');
    setSelectedStrand('all');
    setSelectedSubject('all');
    setSelectedTextbook('all');
    setSelectedStatus('all');
    setSelectedDifficulty('all');
    setSearchQuery('');
  };

  const handleGradeChange = (grade: PhysicsGrade | 'all') => {
    setSelectedGrade(grade);
    if (grade !== 'all' && selectedStrand !== 'all') {
      const strandObj = CURRICULUM_KNOWLEDGE_STRANDS.find(s => s.id === selectedStrand);
      if (strandObj && strandObj.grade !== grade) {
        setSelectedStrand('all');
      }
    }
  };

  const handleAddSnapshotRun = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRunLabel.trim() || !newIndependentParams.trim() || !newMeasuredResult.trim()) return;
    const targetExp = activeExperiment || workbenchExperiment || PHYSICS_EXPERIMENTS[0];
    const newEntry: ParameterSnapshotRun = {
      id: `snap-${Date.now()}`,
      experimentId: targetExp.id,
      experimentTitle: targetExp.titleVi,
      runLabel: newRunLabel.trim(),
      independentParams: newIndependentParams.trim(),
      measuredResult: newMeasuredResult.trim(),
      scientificNote:
        newScientificNote.trim() || 'Ghi nhận trực tiếp từ mô phỏng tương tác.',
      timestamp: new Date().toLocaleTimeString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }),
    };
    setSnapshotRuns(prev => [newEntry, ...prev]);
    setNewRunLabel('');
    setNewIndependentParams('');
    setNewMeasuredResult('');
    setNewScientificNote('');
    setShowSnapshotForm(false);
  };

  const handleDeleteSnapshotRun = (id: string) => {
    setSnapshotRuns(prev => prev.filter(r => r.id !== id));
  };

  const getSubjectIcon = (subjectId: PhysicsSubjectId, className = 'w-5 h-5') => {
    switch (subjectId) {
      case 'mechanics':
        return <Compass className={className} />;
      case 'waves':
        return <Waves className={className} />;
      case 'electric_fields':
        return <Zap className={className} />;
      case 'electric_circuits':
        return <Cpu className={className} />;
      case 'thermal_physics':
        return <Flame className={className} />;
      case 'ideal_gases':
        return <Wind className={className} />;
      case 'magnetism':
        return <Magnet className={className} />;
    }
  };

  const getDifficultyLabel = (diff: DifficultyLevel): { label: string; cls: string } => {
    switch (diff) {
      case 'introductory':
        return { label: 'Cơ bản (Introductory)', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
      case 'intermediate':
        return { label: 'Trung bình (Intermediate)', cls: 'bg-sky-50 text-sky-700 border-sky-200' };
      case 'advanced':
        return { label: 'Vận dụng cao (Advanced)', cls: 'bg-amber-50 text-amber-800 border-amber-200' };
    }
  };

  const getStatusBadge = (status: ImplementationStatus): { label: string; cls: string } => {
    switch (status) {
      case 'implemented':
        return {
          label: 'Đã xác thực • Sẵn sàng chạy',
          cls: 'bg-emerald-600 text-white',
        };
      case 'partially_implemented':
        return {
          label: 'Triển khai một phần',
          cls: 'bg-amber-500 text-white',
        };
      case 'planned':
        return {
          label: 'Quy hoạch mở rộng KNTT (Phase 3.5+)',
          cls: 'bg-amber-100 text-amber-900 border border-amber-300',
        };
    }
  };

  const getCoverageStatusBadge = (
    status: KNTTLessonCoverageStatus
  ): { label: string; shortLabel: string; cls: string } => {
    switch (status) {
      case 'FULL':
        return {
          label: 'FULL — Đã phủ đầy đủ mô phỏng',
          shortLabel: 'FULL',
          cls: 'bg-emerald-600 text-white border-emerald-700',
        };
      case 'PARTIAL':
        return {
          label: 'PARTIAL — Đã có mô phỏng nền tảng',
          shortLabel: 'PARTIAL',
          cls: 'bg-sky-600 text-white border-sky-700',
        };
      case 'MISSING':
        return {
          label: 'MISSING — Đã đăng ký mã quy hoạch mới (#35–#44)',
          shortLabel: 'MISSING (Quy hoạch)',
          cls: 'bg-amber-500 text-white border-amber-600',
        };
      case 'NO_SEPARATE_LAB_REQUIRED':
        return {
          label: 'Lý thuyết / Tổng hợp — Liên kết mô phỏng hỗ trợ',
          shortLabel: 'Lý thuyết • Có liên kết mô phỏng',
          cls: 'bg-slate-200 text-slate-800 border-slate-300',
        };
    }
  };

  const getCurriculumMappingBadge = (
    status: CurriculumMappingStatus
  ): { label: string; cls: string } => {
    switch (status) {
      case 'verified':
        return {
          label: 'CT: Đã xác minh',
          cls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        };
      case 'provisional':
        return {
          label: 'CT: Tạm thời (Provisional)',
          cls: 'bg-sky-50 text-sky-700 border-sky-200',
        };
      case 'pending_review':
        return {
          label: 'CT: Chờ rà soát (Pending Review)',
          cls: 'bg-amber-50 text-amber-800 border-amber-200',
        };
    }
  };

  const getTextbookRefBadge = (
    status: TextbookReferenceStatus
  ): { label: string; cls: string } => {
    switch (status) {
      case 'verified':
        return {
          label: 'SGK: Đã đối chiếu trang',
          cls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        };
      case 'pending_page_verification':
        return {
          label: 'SGK: Chờ xác minh trang',
          cls: 'bg-slate-100 text-slate-600 border-slate-200',
        };
      case 'pending_edition_verification':
        return {
          label: 'SGK: Chờ đối chiếu ấn bản',
          cls: 'bg-amber-50 text-amber-800 border-amber-200',
        };
    }
  };

  const handleOpenLinkedEntry = (
    entryId: string,
    lessonContext?: KNTTCurriculumLesson,
    fromSpecializedTopicId?: string
  ) => {
    if (lessonContext) {
      setActiveLessonContextId(lessonContext.id);
    }
    if (fromSpecializedTopicId) {
      setReturnToSpecializedTopicId(fromSpecializedTopicId);
    } else {
      setReturnToSpecializedTopicId(null);
    }

    // Check if it is a specialized topic ID
    const specTopic = SPECIALIZED_LEARNING_TOPICS.find(t => t.id === entryId);
    if (specTopic) {
      setActiveExperimentId(null);
      setActiveSpecializedTopicId(specTopic.id);
      return;
    }

    // Check if it is an implemented core experiment (#1–#34) or reserved (#35–#44)
    const expMeta = findExperimentOrReservedById(entryId);
    if (!expMeta) return;

    if (expMeta.implementationStatus === 'implemented') {
      setActiveSpecializedTopicId(null);
      setActiveExperimentId(expMeta.id);
    } else {
      setInspectedPlannedExperiment(expMeta);
    }
  };

  const renderActiveSimulation = (exp: PhysicsExperimentMeta) => {
    if (exp.simulationComponent === 'Grade10ExpansionSimulations') {
      return <Grade10ExpansionSimulations experimentId={exp.id} />;
    }
    if (exp.simulationComponent === 'Grade11ExpansionSimulations') {
      return <Grade11ExpansionSimulations experimentId={exp.id} />;
    }
    if (exp.simulationComponent === 'Grade12ExpansionSimulations') {
      return <Grade12ExpansionSimulations experimentId={exp.id} />;
    }
    switch (exp.subjectId) {
      case 'mechanics':
        return <MechanicsSimulations experimentId={exp.id} />;
      case 'waves':
        return <WavesSimulations experimentId={exp.id} />;
      case 'electric_fields':
        return <ElectricFieldSimulations experimentId={exp.id} />;
      case 'electric_circuits':
        return <CircuitLabSimulation />;
      case 'thermal_physics':
        return <ThermalSimulations experimentId={exp.id} />;
      case 'ideal_gases':
        return <IdealGasSimulations experimentId={exp.id} />;
      case 'magnetism':
        return <MagnetismSimulations experimentId={exp.id} />;
    }
  };

  // =========================================================================
  // VIEW 0: ACTIVE SPECIALIZED LEARNING TOPIC WORKSPACE (GRADES 10, 11 & 12)
  // =========================================================================
  if (activeSpecializedTopic && !activeExperiment) {
    if (activeSpecializedTopic.grade === 12) {
      return (
        <Grade12SpecializedTopicsView
          topic={activeSpecializedTopic}
          onBack={() => setActiveSpecializedTopicId(null)}
          onOpenExperiment={expId => {
            setReturnToSpecializedTopicId(activeSpecializedTopic.id);
            setActiveSpecializedTopicId(null);
            setActiveExperimentId(resolveCanonicalExperimentId(expId) ?? expId);
          }}
        />
      );
    }
    if (activeSpecializedTopic.grade === 11) {
      return (
        <Grade11SpecializedTopicsView
          topic={activeSpecializedTopic}
          onBack={() => setActiveSpecializedTopicId(null)}
          onOpenExperiment={expId => {
            setReturnToSpecializedTopicId(activeSpecializedTopic.id);
            setActiveSpecializedTopicId(null);
            setActiveExperimentId(resolveCanonicalExperimentId(expId) ?? expId);
          }}
        />
      );
    }
    return (
      <Grade10SpecializedTopicsView
        topic={activeSpecializedTopic}
        onBack={() => setActiveSpecializedTopicId(null)}
        onOpenExperiment={expId => {
          setReturnToSpecializedTopicId(activeSpecializedTopic.id);
          setActiveSpecializedTopicId(null);
          setActiveExperimentId(resolveCanonicalExperimentId(expId) ?? expId);
        }}
      />
    );
  }

  // =========================================================================
  // VIEW 1: ACTIVE EXPERIMENT SIMULATION WORKSPACE (SHARED ENGINE)
  // =========================================================================
  if (activeExperiment) {
    const siblingExperiments = IMPLEMENTED_CORE_EXPERIMENTS.filter(
      e => e.subjectId === activeExperiment.subjectId
    );
    const diffBadge = getDifficultyLabel(activeExperiment.difficulty);
    const currentAreaMeta = LAB_AREAS.find(a => a.id === selectedArea);
    const linkedKNTTLessons = getKNTTLessonsForCatalogEntry(activeExperiment.id);
    const activeTax = CANONICAL_ENTRY_TAXONOMY_MAP[activeExperiment.id];
    const primaryKNTTCat = KNTT_SUBJECT_CATEGORIES.find(
      c => c.id === activeTax?.primaryCategory
    );

    return (
      <div className="space-y-6">
        {/* Top Workspace Header & KNTT Curriculum Breadcrumb */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-500">
                <button
                  onClick={() => {
                    if (returnToSpecializedTopicId) {
                      const retId = returnToSpecializedTopicId;
                      setReturnToSpecializedTopicId(null);
                      setActiveExperimentId(null);
                      setActiveSpecializedTopicId(retId);
                    } else {
                      setActiveExperimentId(null);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 text-sky-600 hover:text-sky-700 font-bold cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>
                    {returnToSpecializedTopicId
                      ? 'Quay lại Chuyên đề học tập'
                      : currentAreaMeta?.titleVi || 'Danh mục Phòng thí nghiệm'}
                  </span>
                </button>
                <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                <span className="px-2 py-0.5 rounded bg-slate-900 text-white font-bold">
                  Vật lí Lớp {activeExperiment.grade} (KNTT)
                </span>
                {activeLessonContext && (
                  <>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                    <span className="px-2 py-0.5 rounded bg-sky-50 text-sky-800 border border-sky-200 font-bold">
                      {activeLessonContext.chapterOrTopicCode}: {activeLessonContext.lessonNumberLabel} —{' '}
                      {activeLessonContext.lessonTitleVi}
                    </span>
                  </>
                )}
                {primaryKNTTCat && (
                  <>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                    <span
                      className="px-2 py-0.5 rounded text-white font-bold text-[11px]"
                      style={{ backgroundColor: primaryKNTTCat.accentColor }}
                    >
                      {primaryKNTTCat.titleVi}
                    </span>
                  </>
                )}
                <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                <span className={`px-2 py-0.5 rounded border text-[11px] font-bold ${diffBadge.cls}`}>
                  {diffBadge.label}
                </span>
              </div>

              <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                #{activeExperiment.number}. {activeExperiment.titleVi}
                <span className="text-sm font-medium text-slate-400 ml-2">
                  ({activeExperiment.titleEn})
                </span>
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 max-w-4xl">
                <MathRenderer content={activeExperiment.description} />
              </p>
            </div>

            {/* Experiment Switcher */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
              <select
                value={activeExperiment.id}
                onChange={e => setActiveExperimentId(e.target.value as PhysicsExperimentId)}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-800 cursor-pointer"
              >
                {IMPLEMENTED_CORE_EXPERIMENTS.map(item => (
                  <option key={item.id} value={item.id}>
                    [Lớp {item.grade}] #{item.number}. {item.titleVi}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Linked KNTT Lessons Bar (116-Lesson Curriculum Mapping) */}
          {linkedKNTTLessons.length > 0 && (
            <div className="pt-3 border-t border-slate-100 space-y-2">
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-600">
                <span>
                  Bài học SGK Vật lí Kết nối tri thức với cuộc sống liên kết trực tiếp ({linkedKNTTLessons.length} bài):
                </span>
                <span className="text-slate-400">{activeStrandMeta?.titleVi || activeSubjectMeta?.titleVi}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {linkedKNTTLessons.map(lesson => {
                  const covBadge = getCoverageStatusBadge(lesson.coverageStatus);
                  const isCurrentContext = activeLessonContext?.id === lesson.id;
                  return (
                    <button
                      key={lesson.id}
                      onClick={() => setActiveLessonContextId(lesson.id)}
                      className={`px-3 py-1.5 rounded-xl border text-left text-xs transition cursor-pointer flex items-center gap-2 ${
                        isCurrentContext
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-sky-300'
                      }`}
                    >
                      <span className="font-mono font-bold text-[10px] opacity-80">
                        [Lớp {lesson.grade} • {lesson.textbookType === 'MAIN' ? 'SGK' : 'CĐ'}]
                      </span>
                      <span className="font-bold">
                        {lesson.lessonNumberLabel}: {lesson.lessonTitleVi}
                      </span>
                      <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${covBadge.cls}`}>
                        {covBadge.shortLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 3-Textbook Series Alignment Bar */}
          <div className="pt-3 border-t border-slate-100 grid grid-cols-1 md:grid-cols-3 gap-2.5">
            {activeExperiment.textbookMappings.map(tm => {
              const curBadge = getCurriculumMappingBadge(tm.curriculumMappingStatus);
              const refBadge = getTextbookRefBadge(tm.textbookReferenceStatus);
              return (
                <div
                  key={tm.textbookSeries}
                  className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 flex flex-col justify-between text-xs space-y-1.5"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-bold text-slate-800 flex items-center gap-1.5">
                        <BookOpen className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                        <span>SGK {getTextbookSeriesLabel(tm.textbookSeries)}</span>
                      </span>
                      <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-slate-200/80 text-slate-600 shrink-0">
                        Lớp {tm.grade}
                      </span>
                    </div>
                    <div className="text-slate-700 font-semibold">{tm.chapterOrTopic}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">{tm.lessonTitle}</div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1 pt-1 border-t border-slate-200/60">
                    <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${curBadge.cls}`}>
                      {curBadge.label}
                    </span>
                    <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${refBadge.cls}`}>
                      {refBadge.label}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Sibling Quick Tabs within Current Subject */}
        {siblingExperiments.length > 1 && (
          <div className="flex flex-wrap items-center gap-2">
            {siblingExperiments.map(sib => (
              <button
                key={sib.id}
                onClick={() => setActiveExperimentId(sib.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                  sib.id === activeExperiment.id
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                #{sib.number}. {sib.titleVi}
              </button>
            ))}
          </div>
        )}

        {/* Interactive Simulation Canvas + Controls + Real-Time Graphs (Single Shared Engine) */}
        {renderActiveSimulation(activeExperiment)}

        {/* Curriculum Variables, Virtual Equipment & Learning Objectives Deck */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Learning Objectives & Variables */}
          <div className="lg:col-span-7 bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Target className="w-4 h-4 text-sky-600" />
                <h3 className="text-sm font-bold text-slate-900">
                  Mục tiêu cần đạt (GDPT 2018) & Hệ biến số khảo sát
                </h3>
              </div>
              <span className="text-[11px] font-mono font-bold text-slate-500">
                Mã chuẩn: {activeExperiment.topicId}
              </span>
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-bold text-slate-700">Yêu cầu cần đạt:</div>
              <ul className="space-y-1.5">
                {activeExperiment.learningObjectives.map((obj, idx) => (
                  <li key={idx} className="flex items-start gap-2 text-xs text-slate-600">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                    <span>
                      <MathRenderer content={obj} />
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
              <div className="p-3 rounded-xl bg-sky-50/70 border border-sky-200/80">
                <div className="text-[11px] font-bold uppercase tracking-wider text-sky-800 mb-1.5">
                  Biến độc lập (Điều chỉnh)
                </div>
                <ul className="space-y-1 text-xs text-slate-700">
                  {activeExperiment.variables.independent.map((v, i) => (
                    <li key={i}>
                      • <MathRenderer content={v} />
                    </li>
                  ))}
                </ul>
              </div>
              <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200/80">
                <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-800 mb-1.5">
                  Biến phụ thuộc (Đo đạc)
                </div>
                <ul className="space-y-1 text-xs text-slate-700">
                  {activeExperiment.variables.dependent.map((v, i) => (
                    <li key={i}>
                      • <MathRenderer content={v} />
                    </li>
                  ))}
                </ul>
              </div>
              <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200/80">
                <div className="text-[11px] font-bold uppercase tracking-wider text-amber-900 mb-1.5">
                  Biến kiểm soát (Cố định)
                </div>
                <ul className="space-y-1 text-xs text-slate-700">
                  {activeExperiment.variables.controlled.map((v, i) => (
                    <li key={i}>
                      • <MathRenderer content={v} />
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {/* Required Virtual Equipment & Physics Concepts */}
          <div className="lg:col-span-5 bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <Wrench className="w-4 h-4 text-indigo-600" />
              <h3 className="text-sm font-bold text-slate-900">
                Thiết bị thí nghiệm ảo & Khái niệm Vật lý
              </h3>
            </div>

            <div>
              <div className="text-xs font-bold text-slate-700 mb-2">
                Danh mục dụng cụ trong mô phỏng:
              </div>
              <div className="grid grid-cols-1 gap-1.5">
                {activeExperiment.requiredEquipment.map((eq, i) => (
                  <div
                    key={i}
                    className="px-3 py-2 rounded-lg bg-slate-50 border border-slate-200/80 text-xs text-slate-700 font-medium flex items-center gap-2"
                  >
                    <span className="w-5 h-5 rounded bg-slate-200 text-slate-700 font-mono text-[11px] font-bold flex items-center justify-center shrink-0">
                      {i + 1}
                    </span>
                    <span>{eq}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100">
              <div className="text-xs font-bold text-slate-700 mb-2">
                Khái niệm & Từ khóa học thuật:
              </div>
              <div className="flex flex-wrap gap-1.5">
                {activeExperiment.physicsConcepts.map((concept, i) => (
                  <span
                    key={i}
                    className="text-[11px] font-semibold px-2.5 py-1 rounded-md bg-slate-100 text-slate-700 border border-slate-200"
                  >
                    {concept}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Formulas, Theory & Assumptions Deck */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Key Formulas */}
          <div className="lg:col-span-6 bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-3">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <Calculator className="w-4 h-4 text-sky-600" />
              <h3 className="text-sm font-bold text-slate-900">
                Công thức Vật lý trọng tâm (Key Formulas)
              </h3>
            </div>
            <div className="grid grid-cols-1 gap-2.5">
              {activeExperiment.keyFormulas.map((f, idx) => (
                <div
                  key={idx}
                  className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div>
                    <div className="text-xs font-bold text-slate-800">
                      <MathRenderer content={f.label} />
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      <MathRenderer content={f.meaning} />
                    </div>
                  </div>
                  <div className="px-3 py-1.5 rounded-lg bg-slate-900 text-sky-300 font-mono text-xs sm:text-sm font-bold shrink-0">
                    <MathRenderer content={f.formula} math />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Theory & Model Assumptions */}
          <div className="lg:col-span-6 bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <BookOpen className="w-4 h-4 text-emerald-600" />
              <h3 className="text-sm font-bold text-slate-900">
                Cơ sở lý thuyết & Giải thích hiện tượng
              </h3>
            </div>
            <ul className="space-y-2">
              {activeExperiment.theorySummary.map((line, idx) => (
                <li key={idx} className="flex items-start gap-2 text-xs text-slate-700 leading-relaxed">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>
                    <MathRenderer content={line} />
                  </span>
                </li>
              ))}
            </ul>

            <div className="pt-3 border-t border-slate-100">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-1.5">
                Giả thiết mô hình vật lý (Physical Model Assumptions)
              </span>
              {activeExperiment.assumptions.map((asmp, i) => (
                <p key={i} className="text-xs text-slate-500 italic">
                  • <MathRenderer content={asmp} />
                </p>
              ))}
            </div>
          </div>
        </div>

        {/* Free Exploration Parameter Comparison Log inside Workspace */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4 text-sky-600" />
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Bảng so sánh cấu hình thông số (Parameter Snapshot Comparison)
                </h3>
                <p className="text-xs text-slate-500">
                  Ghi lại nhiều lần chạy với bộ thông số khác nhau để đối chiếu quy luật phụ thuộc giữa biến độc lập và biến phụ thuộc.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                onClick={() => setSnapshotRuns(DEFAULT_SNAPSHOT_RUNS)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition cursor-pointer"
                title="Khôi phục 3 cấu hình mẫu mặc định"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Khôi phục mẫu</span>
              </button>
              <button
                onClick={() => setShowSnapshotForm(prev => !prev)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{showSnapshotForm ? 'Đóng biểu mẫu' : 'Ghi nhận cấu hình mới'}</span>
              </button>
            </div>
          </div>

          {showSnapshotForm && (
            <form
              onSubmit={handleAddSnapshotRun}
              className="p-4 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 md:grid-cols-4 gap-3"
            >
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Tên lần đo / Cấu hình *
                </label>
                <input
                  type="text"
                  required
                  value={newRunLabel}
                  onChange={e => setNewRunLabel(e.target.value)}
                  placeholder="VD: Lần đo 1 (Tăng gấp đôi lực F)"
                  className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs text-slate-900"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Thông số đầu vào (Biến độc lập) *
                </label>
                <input
                  type="text"
                  required
                  value={newIndependentParams}
                  onChange={e => setNewIndependentParams(e.target.value)}
                  placeholder={`VD: ${activeExperiment.variables.independent[0] || 'v0 = 15 m/s'}`}
                  className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs text-slate-900"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Kết quả đo (Biến phụ thuộc) *
                </label>
                <input
                  type="text"
                  required
                  value={newMeasuredResult}
                  onChange={e => setNewMeasuredResult(e.target.value)}
                  placeholder={`VD: ${activeExperiment.variables.dependent[0] || 'a = 4.5 m/s²'}`}
                  className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs text-slate-900"
                />
              </div>
              <div className="flex flex-col justify-between">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Nhận xét khoa học
                  </label>
                  <input
                    type="text"
                    value={newScientificNote}
                    onChange={e => setNewScientificNote(e.target.value)}
                    placeholder="Ghi chú quy luật..."
                    className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs text-slate-900"
                  />
                </div>
                <button
                  type="submit"
                  className="mt-2 w-full py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold transition cursor-pointer"
                >
                  Lưu vào bảng so sánh
                </button>
              </div>
            </form>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 bg-slate-50/70">
                  <th className="py-2.5 px-3 font-bold">Thí nghiệm</th>
                  <th className="py-2.5 px-3 font-bold">Tên cấu hình</th>
                  <th className="py-2.5 px-3 font-bold">Biến độc lập (Input)</th>
                  <th className="py-2.5 px-3 font-bold">Kết quả đo (Output)</th>
                  <th className="py-2.5 px-3 font-bold">Nhận xét thực nghiệm</th>
                  <th className="py-2.5 px-3 font-bold text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {snapshotRuns.map(run => (
                  <tr key={run.id} className="hover:bg-slate-50/80">
                    <td className="py-2.5 px-3 font-semibold text-slate-800">
                      {run.experimentTitle}
                    </td>
                    <td className="py-2.5 px-3 font-bold text-sky-700">{run.runLabel}</td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-slate-700 tabular-nums">
                      <MathRenderer content={run.independentParams} />
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px] font-bold text-emerald-700 tabular-nums">
                      <MathRenderer content={run.measuredResult} />
                    </td>
                    <td className="py-2.5 px-3 text-slate-600">
                      <MathRenderer content={run.scientificNote} />
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <button
                        onClick={() => handleDeleteSnapshotRun(run.id)}
                        className="p-1 rounded hover:bg-rose-50 text-slate-400 hover:text-rose-600 cursor-pointer"
                        title="Xóa cấu hình này"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW 2: PHASE 3.4 KNTT 116-LESSON CURRICULUM & 3-AREA LABORATORY DASHBOARD
  // =========================================================================
  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-sky-950 rounded-3xl p-6 sm:p-8 text-white shadow-lg border border-slate-800">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2.5 max-w-3xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-sky-500/20 border border-sky-400/30 text-sky-300 text-xs font-bold">
              <Atom className="w-4 h-4" />
              <span>
                CHƯƠNG TRÌNH GDPT 2018 • 6 SÁCH VẬT LÍ KẾT NỐI TRI THỨC (116 BÀI HỌC) • LỚP 10–12
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Phòng thí nghiệm Vật lý Tương tác SmartExam
            </h1>
            <p className="text-slate-300 text-xs sm:text-sm leading-relaxed">
              Hệ thống học liệu mô phỏng chuẩn SI tổ chức theo đúng trình tự 116 bài học của 6 cuốn sách Vật lí 10, 11, 12 — bộ Kết nối tri thức với cuộc sống (85 bài SGK chính khóa + 31 bài Sách Chuyên đề học tập), tích hợp 14 phân môn thực nghiệm và 53 mục danh mục chuẩn ({IMPLEMENTED_CORE_EXPERIMENTS.length} mô phỏng cốt lõi sẵn sàng + 9 chuyên đề tương tác).
            </p>
          </div>

          {/* Search Input & Accounting Summary */}
          <div className="w-full lg:w-96 shrink-0">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Tìm theo Bài học KNTT, Chương, tên thí nghiệm, công thức..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-950/80 border border-slate-700 text-xs sm:text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-sky-400"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between text-[11px] text-slate-300 mt-2 px-1 font-medium tabular-nums gap-1">
              <span>6 Sách KNTT: 116 Bài (85 SGK + 31 CĐ)</span>
              <span>•</span>
              <span>53 Mục chuẩn ({IMPLEMENTED_CORE_EXPERIMENTS.length} TN cốt lõi + 9 CĐ)</span>
              <span>•</span>
              <span>14 Phân môn</span>
            </div>
          </div>
        </div>
      </div>

      {/* 4 Laboratory Areas Selector (Core Lab, Specialized Lab, Free Exploration, THPTQG Problem Lab) */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {LAB_AREAS.map(area => {
          const isSelected = selectedArea === area.id;
          return (
            <button
              key={area.id}
              onClick={() => {
                setSelectedArea(area.id);
                if (area.id === 'free-exploration') {
                  setSelectedStatus('implemented');
                } else {
                  setSelectedStatus('all');
                }
              }}
              className={`text-left rounded-2xl p-5 border transition cursor-pointer flex flex-col justify-between ${
                isSelected
                  ? 'bg-slate-900 text-white border-slate-900 shadow-md'
                  : 'bg-white text-slate-800 border-slate-200 hover:border-sky-400 hover:shadow-xs'
              }`}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-md ${
                      isSelected
                        ? 'bg-sky-500/20 text-sky-300 border border-sky-400/30'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {area.id === 'core' && <GraduationCap className="w-3.5 h-3.5" />}
                    {area.id === 'specialized' && <Library className="w-3.5 h-3.5" />}
                    {area.id === 'free-exploration' && <Sliders className="w-3.5 h-3.5" />}
                    <span>{area.subtitleVi}</span>
                  </span>
                  {isSelected && (
                    <span className="text-[11px] font-bold text-emerald-400">
                      Đang chọn
                    </span>
                  )}
                </div>

                <h2 className="text-base sm:text-lg font-extrabold tracking-tight">
                  {area.titleVi}
                </h2>
                <div
                  className={`text-xs font-medium ${
                    isSelected ? 'text-slate-400' : 'text-slate-500'
                  }`}
                >
                  {area.titleEn}
                </div>
                <p
                  className={`text-xs leading-relaxed ${
                    isSelected ? 'text-slate-300' : 'text-slate-600'
                  }`}
                >
                  {area.description}
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-200/20 flex items-center justify-between text-xs font-bold">
                <span className={isSelected ? 'text-sky-300' : 'text-sky-600'}>
                  {area.id === 'core' &&
                    `3 SGK Chính khóa KNTT: 85 Bài học • ${IMPLEMENTED_CORE_EXPERIMENTS.length}/44 Thí nghiệm sẵn sàng`}
                  {area.id === 'specialized' &&
                    `3 Sách Chuyên đề KNTT: 9 Chuyên đề • 31 Bài học chuyên sâu`}
                  {area.id === 'free-exploration' &&
                    `Bàn thí nghiệm Độc lập • ${IMPLEMENTED_CORE_EXPERIMENTS.length} Mô phỏng chuẩn + So sánh Đa cấu hình`}
                </span>
                <ChevronRight className="w-4 h-4 shrink-0" />
              </div>
            </button>
          );
        })}

        {/* 4th Area Card: THPTQG Problem Lab */}
        {(() => {
          const isProbSelected = selectedArea === 'thptqg-problem-lab';
          return (
            <button
              onClick={() => setSelectedArea('thptqg-problem-lab')}
              className={`text-left rounded-2xl p-5 border transition cursor-pointer flex flex-col justify-between ${
                isProbSelected
                  ? 'bg-slate-900 text-white border-slate-900 shadow-md'
                  : 'bg-white text-slate-800 border-slate-200 hover:border-amber-400 hover:shadow-xs'
              }`}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-md ${
                      isProbSelected
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-400/30'
                        : 'bg-amber-50 text-amber-800 border border-amber-200'
                    }`}
                  >
                    <Award className="w-3.5 h-3.5" />
                    <span>Phân khu D • Luyện thi THPTQG</span>
                  </span>
                  {isProbSelected && (
                    <span className="text-[11px] font-bold text-emerald-400">
                      Đang chọn
                    </span>
                  )}
                </div>

                <h2 className="text-base sm:text-lg font-extrabold tracking-tight">
                  Phòng Luyện Bài toán THPTQG
                </h2>
                <div
                  className={`text-xs font-medium ${
                    isProbSelected ? 'text-slate-400' : 'text-slate-500'
                  }`}
                >
                  THPTQG Problem Lab (Grades 10–12)
                </div>
                <p
                  className={`text-xs leading-relaxed ${
                    isProbSelected ? 'text-slate-300' : 'text-slate-600'
                  }`}
                >
                  Mô phỏng giải toán thực chiến Kỳ thi Tốt nghiệp THPT: bộ giải vi phân RK4, 10 dạng bài biến thiên, luyện tập 3 định dạng đề mới và hướng dẫn giải 8 bước.
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-200/20 flex items-center justify-between text-xs font-bold">
                <span className={isProbSelected ? 'text-amber-300' : 'text-amber-700'}>
                  Module 01: Thanh dẫn trượt trong từ trường đều • 10 Dạng bài & 3 Chế độ thi
                </span>
                <ChevronRight className="w-4 h-4 shrink-0" />
              </div>
            </button>
          );
        })()}
      </div>

      {/* =====================================================================
          AREA D: THPTQG PROBLEM LAB (REALISTIC HIGH SCHOOL EXAM PROBLEMS)
         ===================================================================== */}
      {selectedArea === 'thptqg-problem-lab' && (
        <THPTQGProblemLabView
          onOpenCanonicalExperiment={expId => {
            setActiveSpecializedTopicId(null);
            setActiveExperimentId(
              (resolveCanonicalExperimentId(expId) ?? expId) as PhysicsExperimentId
            );
          }}
        />
      )}

      {/* Multi-Dimensional KNTT Curriculum Filter Bar (Shown for Areas A, B, C) */}
      {selectedArea !== 'thptqg-problem-lab' && (
      <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-sky-600" />
            <h3 className="text-xs sm:text-sm font-bold text-slate-900">
              Bộ lọc Chương trình Vật lí Kết nối tri thức (116 Bài học • 14 Phân môn • 53 Mục chuẩn)
            </h3>
          </div>

          {/* Grade Quick Buttons */}
          <div className="flex flex-wrap items-center gap-1.5">
            {(['all', 10, 11, 12] as const).map(g => (
              <button
                key={String(g)}
                onClick={() => handleGradeChange(g)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                  selectedGrade === g
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {g === 'all' ? 'Tất cả Khối lớp (10–12)' : `Vật lí Lớp ${g}`}
              </button>
            ))}

            {(selectedGrade !== 'all' ||
              selectedKNTTCategory !== 'all' ||
              selectedCoverageStatus !== 'all' ||
              selectedStrand !== 'all' ||
              selectedSubject !== 'all' ||
              selectedTextbook !== 'all' ||
              selectedStatus !== 'all' ||
              selectedDifficulty !== 'all' ||
              searchQuery.trim() !== '') && (
              <button
                onClick={resetAllFilters}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold text-rose-600 bg-rose-50 hover:bg-rose-100 transition cursor-pointer ml-1"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Xóa bộ lọc</span>
              </button>
            )}
          </div>
        </div>

        {/* Dropdown Selectors */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* 14 KNTT Subject Categories Filter */}
          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">
              14 Phân môn Vật lí KNTT (Subject Taxonomy)
            </label>
            <select
              value={selectedKNTTCategory}
              onChange={e =>
                setSelectedKNTTCategory(e.target.value as KNTTSubjectCategoryId | 'all')
              }
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-800 cursor-pointer"
            >
              <option value="all">Tất cả 14 phân môn (53 mục chính)</option>
              {KNTT_SUBJECT_CATEGORIES.map(cat => (
                <option key={cat.id} value={cat.id}>
                  {cat.order}. {cat.titleVi} ({cat.primaryEntryCount} mục chính)
                </option>
              ))}
            </select>
          </div>

          {/* 116-Lesson Coverage Status Filter */}
          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">
              Trạng thái độ phủ 116 bài học KNTT (Coverage Status)
            </label>
            <select
              value={selectedCoverageStatus}
              onChange={e =>
                setSelectedCoverageStatus(e.target.value as KNTTLessonCoverageStatus | 'all')
              }
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-800 cursor-pointer"
            >
              <option value="all">
                Tất cả ({KNTT_COVERAGE_ACCOUNTING_SUMMARY.totalUniqueLessons} bài học KNTT)
              </option>
              <option value="FULL">
                FULL — Đã phủ đầy đủ ({KNTT_COVERAGE_ACCOUNTING_SUMMARY.coverageStatusCounts.FULL} bài)
              </option>
              <option value="PARTIAL">
                PARTIAL — Đã có mô phỏng nền ({KNTT_COVERAGE_ACCOUNTING_SUMMARY.coverageStatusCounts.PARTIAL} bài)
              </option>
              <option value="MISSING">
                MISSING — Đã đăng ký mã mới #35–#44 ({KNTT_COVERAGE_ACCOUNTING_SUMMARY.coverageStatusCounts.MISSING} bài)
              </option>
              <option value="NO_SEPARATE_LAB_REQUIRED">
                NO_SEPARATE_LAB_REQUIRED — Lý thuyết có liên kết ({KNTT_COVERAGE_ACCOUNTING_SUMMARY.coverageStatusCounts.NO_SEPARATE_LAB_REQUIRED} bài)
              </option>
            </select>
          </div>

          {/* Knowledge Strand Filter */}
          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">
              Mạch kiến thức GDPT 2018 (Knowledge Strand)
            </label>
            <select
              value={selectedStrand}
              onChange={e => setSelectedStrand(e.target.value as KnowledgeStrandId | 'all')}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-800 cursor-pointer"
            >
              <option value="all">
                Tất cả mạch kiến thức ({availableStrandsForGrade.length})
              </option>
              {availableStrandsForGrade.map(st => (
                <option key={st.id} value={st.id}>
                  [Lớp {st.grade}] {st.order}. {st.titleVi}
                </option>
              ))}
            </select>
          </div>

          {/* Implementation Status Filter */}
          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">
              Trạng thái Thí nghiệm Cốt lõi (44 Thí nghiệm)
            </label>
            <select
              value={selectedStatus}
              onChange={e => setSelectedStatus(e.target.value as ImplementationStatus | 'all')}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-800 cursor-pointer"
            >
              <option value="all">
                Tất cả 44 thí nghiệm ({IMPLEMENTED_CORE_EXPERIMENTS.length}/44 Sẵn sàng chạy)
              </option>
              <option value="implemented">
                Đã xác thực & Sẵn sàng chạy ({IMPLEMENTED_CORE_EXPERIMENTS.length} thí nghiệm #1–#44)
              </option>
              <option value="planned">
                Đã đăng ký mã quy hoạch KNTT ({ALL_44_CORE_EXPERIMENTS.length - IMPLEMENTED_CORE_EXPERIMENTS.length} thí nghiệm)
              </option>
            </select>
          </div>
        </div>

        {/* 14-Category Quick Selector Strip */}
        <div className="pt-2 border-t border-slate-100 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-sky-600" />
              <span>Hệ thống 14 Phân môn Vật lí Kết nối tri thức (Tổng 53 mục chính không trùng lặp)</span>
            </span>
            {selectedKNTTCategory !== 'all' && (
              <button
                onClick={() => setSelectedKNTTCategory('all')}
                className="text-xs font-bold text-sky-600 hover:text-sky-700 cursor-pointer"
              >
                Hiển thị tất cả 14 phân môn
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {KNTT_SUBJECT_CATEGORIES.map(cat => {
              const isSelected = selectedKNTTCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  onClick={() =>
                    setSelectedKNTTCategory(prev => (prev === cat.id ? 'all' : cat.id))
                  }
                  className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer flex items-center gap-1.5 ${
                    isSelected
                      ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-sky-300'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: cat.accentColor }}
                  />
                  <span>
                    {cat.order}. {cat.titleVi}
                  </span>
                  <span
                    className={`text-[10px] font-mono px-1.5 py-0.2 rounded ${
                      isSelected ? 'bg-white/20 text-white' : 'bg-slate-200/80 text-slate-700'
                    }`}
                  >
                    {cat.primaryEntryCount}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
      )}

      {/* =====================================================================
          AREA B: SPECIALIZED LAB (3 SÁCH CHUYÊN ĐỀ KNTT • 9 CHUYÊN ĐỀ • 31 BÀI HỌC)
         ===================================================================== */}
      {selectedArea === 'specialized' && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                Phân khu B — Lộ trình 3 Sách Chuyên đề học tập Vật lí 10, 11, 12 (Kết nối tri thức)
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Tách biệt hoàn toàn với SGK chính khóa: Hiển thị {filteredSpecializedKNTTLessons.length}/31 bài học chuyên đề thuộc 9 Chuyên đề học tập (CĐ 10.1–12.3) theo đúng thứ tự sách giáo khoa.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold shrink-0">
              <span className="px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200">
                9/9 Chuyên đề tương tác sẵn sàng
              </span>
              <span className="px-3 py-1.5 rounded-xl bg-sky-50 text-sky-800 border border-sky-200">
                31 Bài học Sách Chuyên đề KNTT
              </span>
            </div>
          </div>

          {KNTT_TEXTBOOKS.filter(
            tb =>
              tb.textbookType === 'SPECIALIZED' &&
              (selectedGrade === 'all' || tb.grade === selectedGrade)
          ).map(specBook => {
            const bookLessons = filteredSpecializedKNTTLessons.filter(
              l => l.textbookId === specBook.id
            );
            if (bookLessons.length === 0) return null;

            return (
              <div
                key={specBook.id}
                className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden space-y-5 p-5"
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded bg-slate-900 text-white text-xs font-bold">
                        Khối lớp {specBook.grade} • Sách Chuyên đề học tập
                      </span>
                      <span className="px-2.5 py-0.5 rounded bg-sky-50 text-sky-800 border border-sky-200 text-xs font-bold">
                        Kết nối tri thức với cuộc sống
                      </span>
                    </div>
                    <h3 className="text-lg font-extrabold text-slate-900">{specBook.titleVi}</h3>
                    <p className="text-xs text-slate-500">
                      {specBook.titleEn} • Hiển thị {bookLessons.length}/{specBook.totalLessons} bài học chuyên đề
                    </p>
                  </div>
                </div>

                <div className="space-y-5">
                  {specBook.chaptersOrTopics.map(unit => {
                    const unitLessons = bookLessons.filter(l => l.chapterOrTopicId === unit.id);
                    if (unitLessons.length === 0) return null;

                    const linkedSpecTopic = SPECIALIZED_LEARNING_TOPICS.find(
                      t => t.id === unit.specializedTopicCatalogId
                    );

                    return (
                      <div
                        key={unit.id}
                        className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 space-y-4"
                      >
                        {/* Specialized Topic Header */}
                        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-200/80">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="px-2.5 py-0.5 rounded bg-sky-600 text-white text-xs font-bold">
                                {unit.code} (Lớp {specBook.grade})
                              </span>
                              {linkedSpecTopic && (
                                <span className="px-2 py-0.5 rounded bg-emerald-600 text-white text-[11px] font-bold">
                                  Mã chuẩn: {linkedSpecTopic.id} • Đã xác thực tương tác
                                </span>
                              )}
                            </div>
                            <h4 className="text-base font-extrabold text-slate-900">
                              {unit.code}: {unit.titleVi}
                            </h4>
                            <div className="text-xs text-slate-500">{unit.titleEn}</div>
                          </div>

                          {linkedSpecTopic && (
                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              <button
                                onClick={() => setInspectedSpecializedTopic(linkedSpecTopic)}
                                className="px-3 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-bold transition cursor-pointer inline-flex items-center gap-1.5"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>Hồ sơ Chuyên đề</span>
                              </button>
                              <button
                                onClick={() => setActiveSpecializedTopicId(linkedSpecTopic.id)}
                                className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold transition shadow-xs cursor-pointer inline-flex items-center gap-1.5"
                              >
                                <span>Mở Phòng Chuyên đề Tương tác ({linkedSpecTopic.code})</span>
                                <ChevronRight className="w-4 h-4" />
                              </button>
                            </div>
                          )}
                        </div>

                        {/* Specialized Topic Lessons in Exact KNTT Sequence */}
                        <div className="grid grid-cols-1 gap-3">
                          {unitLessons.map(lesson => {
                            const covBadge = getCoverageStatusBadge(lesson.coverageStatus);
                            const catMeta = KNTT_SUBJECT_CATEGORIES.find(
                              c => c.id === lesson.subjectCategoryId
                            );
                            const refBadge = getTextbookRefBadge(lesson.textbookReferenceStatus);

                            return (
                              <div
                                key={lesson.id}
                                className="bg-white rounded-xl p-4 border border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:border-sky-300 transition"
                              >
                                <div className="space-y-1.5 max-w-3xl">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="px-2 py-0.5 rounded bg-slate-900 text-white font-mono text-[11px] font-bold">
                                      TT #{lesson.sequenceOrder}/116
                                    </span>
                                    <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-800 text-xs font-bold">
                                      {lesson.lessonNumberLabel}
                                    </span>
                                    <span
                                      className={`text-[10px] font-bold px-2 py-0.5 rounded border ${covBadge.cls}`}
                                    >
                                      {covBadge.shortLabel}
                                    </span>
                                    {catMeta && (
                                      <span
                                        className="text-[10px] font-bold px-2 py-0.5 rounded text-white"
                                        style={{ backgroundColor: catMeta.accentColor }}
                                      >
                                        {catMeta.titleVi}
                                      </span>
                                    )}
                                    <span
                                      className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${refBadge.cls}`}
                                    >
                                      {refBadge.label}
                                    </span>
                                  </div>

                                  <h5 className="font-bold text-slate-900 text-sm sm:text-base">
                                    {lesson.lessonNumberLabel}: {lesson.lessonTitleVi}
                                  </h5>
                                  <p className="text-xs text-slate-600 leading-relaxed">
                                    <MathRenderer content={lesson.summaryVi} />
                                  </p>
                                  {lesson.pedagogicalNotes && (
                                    <div className="text-[11px] text-sky-800 bg-sky-50/80 border border-sky-200/70 rounded-lg px-2.5 py-1">
                                      <span className="font-bold">Ghi chú học thuật: </span>
                                      <MathRenderer content={lesson.pedagogicalNotes} />
                                    </div>
                                  )}
                                </div>

                                {/* Linked Simulations & Calculators */}
                                <div className="flex flex-wrap items-center gap-2 shrink-0">
                                  {lesson.linkedExperimentIds.map(linkedId => {
                                    const specTarget = SPECIALIZED_LEARNING_TOPICS.find(
                                      t => t.id === linkedId
                                    );
                                    if (specTarget) {
                                      return (
                                        <button
                                          key={linkedId}
                                          onClick={() =>
                                            handleOpenLinkedEntry(linkedId, lesson)
                                          }
                                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold transition cursor-pointer shadow-xs"
                                        >
                                          <span>Mở {specTarget.code}: Mô phỏng Chuyên đề</span>
                                          <ChevronRight className="w-3.5 h-3.5" />
                                        </button>
                                      );
                                    }

                                    const expTarget = findExperimentOrReservedById(linkedId);
                                    if (!expTarget) return null;
                                    const isImpl = expTarget.implementationStatus === 'implemented';

                                    return (
                                      <button
                                        key={linkedId}
                                        onClick={() =>
                                          handleOpenLinkedEntry(
                                            linkedId,
                                            lesson,
                                            linkedSpecTopic?.id
                                          )
                                        }
                                        className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                                          isImpl
                                            ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs'
                                            : 'bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300'
                                        }`}
                                      >
                                        <span>
                                          {isImpl
                                            ? `Mở TN #${expTarget.number}: ${expTarget.titleVi}`
                                            : `Hồ sơ Quy hoạch #${expTarget.number}`}
                                        </span>
                                        <ChevronRight className="w-3.5 h-3.5" />
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* =====================================================================
          AREA C: FREE EXPLORATION WORKBENCH (BÀN THÍ NGHIỆM KHÁM PHÁ TỰ DO)
         ===================================================================== */}
      {selectedArea === 'free-exploration' && (
        <div className="space-y-6">
          {/* Split-Screen / Embedded Interactive Simulation + Multi-Trial Comparison Workbench */}
          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-sky-50 text-sky-800 border border-sky-200 text-xs font-bold">
                  <Sliders className="w-3.5 h-3.5" />
                  <span>BÀN THÍ NGHIỆM KHÁM PHÁ TỰ DO & ĐỐI CHIẾU ĐA CẤU HÌNH</span>
                </div>
                <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                  Khảo sát Tham số Tự do & Ghi nhận Nhiều lần chạy ({IMPLEMENTED_CORE_EXPERIMENTS.length} Mô phỏng Chuẩn SI)
                </h2>
                <p className="text-xs text-slate-600">
                  Sử dụng chung bộ giải toán lý chuẩn xác với Phòng thí nghiệm cốt lõi (không nhân bản mã nguồn hay ID thí nghiệm). Chọn mô phỏng bất kỳ để chạy trực tiếp trên bàn thí nghiệm và lưu kết quả vào bảng đối chiếu.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <select
                  value={workbenchExperiment.id}
                  onChange={e =>
                    setWorkbenchExperimentId(e.target.value as PhysicsExperimentId)
                  }
                  className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-900 cursor-pointer"
                >
                  {IMPLEMENTED_CORE_EXPERIMENTS.map(exp => (
                    <option key={exp.id} value={exp.id}>
                      [Lớp {exp.grade}] #{exp.number}. {exp.titleVi}
                    </option>
                  ))}
                </select>
                <button
                  onClick={() => setShowEmbeddedWorkbenchCanvas(prev => !prev)}
                  className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition cursor-pointer"
                >
                  {showEmbeddedWorkbenchCanvas ? 'Thu gọn khung mô phỏng' : 'Mở khung mô phỏng trực tiếp'}
                </button>
                <button
                  onClick={() => setActiveExperimentId(workbenchExperiment.id)}
                  className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold transition cursor-pointer inline-flex items-center gap-1.5"
                >
                  <span>Mở toàn màn hình #{workbenchExperiment.number}</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {showEmbeddedWorkbenchCanvas && (
              <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-slate-900 text-white text-xs font-bold">
                      Đang chạy trên Bàn khám phá: #{workbenchExperiment.number} (Lớp{' '}
                      {workbenchExperiment.grade})
                    </span>
                    <span className="font-extrabold text-sm text-slate-900">
                      {workbenchExperiment.titleVi}
                    </span>
                  </div>
                  <span className="text-xs font-mono text-slate-500">
                    ID: {workbenchExperiment.id}
                  </span>
                </div>
                {renderActiveSimulation(workbenchExperiment)}
              </div>
            )}

            {/* Multi-Trial Parameter Snapshot Comparison Table */}
            <div className="space-y-4 pt-2 border-t border-slate-100">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-sky-600 text-white flex items-center justify-center shrink-0">
                    <FileSpreadsheet className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                      Bảng Đối chiếu Đa cấu hình Thông số ({snapshotRuns.length} lần chạy)
                    </h3>
                    <p className="text-xs text-slate-600">
                      So sánh sự thay đổi của biến phụ thuộc khi điều chỉnh biến độc lập qua nhiều lần thí nghiệm liên tiếp.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    onClick={() => setSnapshotRuns(DEFAULT_SNAPSHOT_RUNS)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Khôi phục mẫu</span>
                  </button>
                  <button
                    onClick={() => setShowSnapshotForm(prev => !prev)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{showSnapshotForm ? 'Ẩn biểu mẫu' : 'Thêm cấu hình so sánh'}</span>
                  </button>
                </div>
              </div>

              {showSnapshotForm && (
                <form
                  onSubmit={handleAddSnapshotRun}
                  className="p-4 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 md:grid-cols-4 gap-3"
                >
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Tên cấu hình * ({workbenchExperiment.titleVi})
                    </label>
                    <input
                      type="text"
                      required
                      value={newRunLabel}
                      onChange={e => setNewRunLabel(e.target.value)}
                      placeholder="VD: Cấu hình D — Tăng tần số f=10Hz"
                      className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Thông số đầu vào *
                    </label>
                    <input
                      type="text"
                      required
                      value={newIndependentParams}
                      onChange={e => setNewIndependentParams(e.target.value)}
                      placeholder="VD: d = 6 cm, f = 10 Hz, v = 20 cm/s"
                      className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Kết quả đo *
                    </label>
                    <input
                      type="text"
                      required
                      value={newMeasuredResult}
                      onChange={e => setNewMeasuredResult(e.target.value)}
                      placeholder="VD: λ = 2.0 cm, 5 vân cực đại"
                      className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs text-slate-900"
                    />
                  </div>
                  <div className="flex flex-col justify-between">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Ghi chú quan sát
                      </label>
                      <input
                        type="text"
                        value={newScientificNote}
                        onChange={e => setNewScientificNote(e.target.value)}
                        placeholder="Nhận xét..."
                        className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs text-slate-900"
                      />
                    </div>
                    <button
                      type="submit"
                      className="mt-2 w-full py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold transition cursor-pointer"
                    >
                      Lưu cấu hình
                    </button>
                  </div>
                </form>
              )}

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 bg-slate-50/70">
                      <th className="py-2 px-3 font-bold">Thí nghiệm</th>
                      <th className="py-2 px-3 font-bold">Cấu hình</th>
                      <th className="py-2 px-3 font-bold">Thông số đầu vào</th>
                      <th className="py-2 px-3 font-bold">Kết quả đo</th>
                      <th className="py-2 px-3 font-bold">Ghi chú</th>
                      <th className="py-2 px-3 font-bold text-right">Mở mô phỏng</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {snapshotRuns.map(run => (
                      <tr key={run.id} className="hover:bg-slate-50/80">
                        <td className="py-2 px-3 font-semibold text-slate-800">
                          {run.experimentTitle}
                        </td>
                        <td className="py-2 px-3 font-bold text-sky-700">{run.runLabel}</td>
                        <td className="py-2 px-3 font-mono text-[11px] text-slate-700 tabular-nums">
                          <MathRenderer content={run.independentParams} />
                        </td>
                        <td className="py-2 px-3 font-mono text-[11px] font-bold text-emerald-700 tabular-nums">
                          <MathRenderer content={run.measuredResult} />
                        </td>
                        <td className="py-2 px-3 text-slate-600">
                          <MathRenderer content={run.scientificNote} />
                        </td>
                        <td className="py-2 px-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              onClick={() => {
                                setWorkbenchExperimentId(run.experimentId);
                                setShowEmbeddedWorkbenchCanvas(true);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-700 font-bold text-[11px] cursor-pointer"
                            >
                              <span>Nạp vào bàn thử</span>
                            </button>
                            <button
                              onClick={() => setActiveExperimentId(run.experimentId)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold text-[11px] cursor-pointer"
                            >
                              <span>Toàn màn hình</span>
                              <ChevronRight className="w-3 h-3" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* 44 Verified Experiments Quick Grid for Free Exploration */}
          <div className="space-y-3">
            <h3 className="text-base font-extrabold text-slate-900">
              Danh sách {IMPLEMENTED_CORE_EXPERIMENTS.length} Mô phỏng Đã Xác thực trong Phòng Khám phá Tự do ({filteredExperiments.length}/{IMPLEMENTED_CORE_EXPERIMENTS.length} phù hợp bộ lọc)
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredExperiments.map(exp => {
                const tax = CANONICAL_ENTRY_TAXONOMY_MAP[exp.id];
                const knttCat = KNTT_SUBJECT_CATEGORIES.find(
                  c => c.id === tax?.primaryCategory
                );
                return (
                  <div
                    key={exp.id}
                    className="bg-white rounded-2xl border border-slate-200 hover:border-sky-400 p-4 flex flex-col justify-between shadow-xs transition"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="px-2 py-0.5 rounded bg-slate-900 text-white text-[11px] font-bold">
                          Lớp {exp.grade} • #{exp.number}
                        </span>
                        {knttCat && (
                          <span
                            className="text-[10px] font-bold px-2 py-0.5 rounded text-white"
                            style={{ backgroundColor: knttCat.accentColor }}
                          >
                            {knttCat.titleVi}
                          </span>
                        )}
                      </div>
                      <h4 className="font-bold text-slate-900 text-sm">{exp.titleVi}</h4>
                      <p className="text-xs text-slate-600 line-clamp-2">
                        <MathRenderer content={exp.shortDescription} />
                      </p>
                    </div>
                    <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                      <button
                        onClick={() => {
                          setWorkbenchExperimentId(exp.id);
                          setShowEmbeddedWorkbenchCanvas(true);
                        }}
                        className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold cursor-pointer"
                      >
                        Nạp vào Bàn thử
                      </button>
                      <button
                        onClick={() => setActiveExperimentId(exp.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold cursor-pointer"
                      >
                        <span>Mở toàn màn hình</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          AREA A: CORE LAB (3 SGK CHÍNH KHÓA KNTT • 85 BÀI HỌC • 44 THÍ NGHIỆM)
         ===================================================================== */}
      {selectedArea === 'core' && (
        <div className="space-y-6">
          {/* Core Lab Mode Switcher: 85 KNTT Textbook Lessons vs 44 Core Experiment Cards */}
          <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                Phân khu A — Phòng Thí nghiệm Cốt lõi theo SGK Vật lí Kết nối tri thức (Lớp 10, 11, 12)
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Tổ chức theo đúng cấu trúc phân cấp: Khối lớp → Sách giáo khoa Vật lí KNTT → Chương → Bài học → Mô phỏng liên kết (85 bài học chính khóa • 44 thí nghiệm cốt lõi).
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                onClick={() => setCoreNavigationMode('kntt-lessons')}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                  coreNavigationMode === 'kntt-lessons'
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                Lộ trình 85 Bài học SGK KNTT (Chương → Bài)
              </button>
              <button
                onClick={() => setCoreNavigationMode('catalog-cards')}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                  coreNavigationMode === 'catalog-cards'
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                Danh mục 44 Thí nghiệm Cốt lõi ({IMPLEMENTED_CORE_EXPERIMENTS.length}/44 Sẵn sàng)
              </button>
            </div>
          </div>

          {coreNavigationMode === 'kntt-lessons' ? (
            <div className="space-y-6">
              {filteredMainKNTTLessons.length === 0 ? (
                <div className="bg-white rounded-2xl p-8 border border-slate-200 text-center space-y-3">
                  <p className="text-sm font-bold text-slate-700">
                    Không tìm thấy bài học SGK Kết nối tri thức nào khớp với bộ lọc hiện tại.
                  </p>
                  <button
                    onClick={resetAllFilters}
                    className="px-4 py-2 rounded-xl bg-sky-600 text-white text-xs font-bold cursor-pointer"
                  >
                    Đặt lại toàn bộ bộ lọc
                  </button>
                </div>
              ) : (
                KNTT_TEXTBOOKS.filter(
                  tb =>
                    tb.textbookType === 'MAIN' &&
                    (selectedGrade === 'all' || tb.grade === selectedGrade)
                ).map(mainBook => {
                  const bookLessons = filteredMainKNTTLessons.filter(
                    l => l.textbookId === mainBook.id
                  );
                  if (bookLessons.length === 0) return null;

                  return (
                    <div
                      key={mainBook.id}
                      className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-5"
                    >
                      {/* Main Textbook Header */}
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="px-2.5 py-0.5 rounded bg-slate-900 text-white text-xs font-bold">
                              Khối lớp {mainBook.grade} • Sách giáo khoa Chính khóa
                            </span>
                            <span className="px-2.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold">
                              Kết nối tri thức với cuộc sống
                            </span>
                          </div>
                          <h3 className="text-lg font-extrabold text-slate-900">
                            {mainBook.titleVi}
                          </h3>
                          <p className="text-xs text-slate-500">
                            {mainBook.titleEn} • Hiển thị {bookLessons.length}/
                            {mainBook.totalLessons} bài học theo đúng thứ tự Chương/Bài SGK
                          </p>
                        </div>
                      </div>

                      {/* Chapters and Lessons */}
                      <div className="space-y-5">
                        {mainBook.chaptersOrTopics.map(chapter => {
                          const chapterLessons = bookLessons.filter(
                            l => l.chapterOrTopicId === chapter.id
                          );
                          if (chapterLessons.length === 0) return null;

                          return (
                            <div
                              key={chapter.id}
                              className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 space-y-3"
                            >
                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-200/80">
                                <div>
                                  <h4 className="text-sm sm:text-base font-extrabold text-slate-900">
                                    {chapter.code}: {chapter.titleVi}
                                  </h4>
                                  <div className="text-xs text-slate-500">{chapter.titleEn}</div>
                                </div>
                                <span className="text-xs font-bold text-slate-600 bg-white px-2.5 py-1 rounded-lg border border-slate-200 shrink-0">
                                  {chapterLessons.length}/{chapter.lessonCount} bài học
                                </span>
                              </div>

                              <div className="grid grid-cols-1 gap-2.5">
                                {chapterLessons.map(lesson => {
                                  const covBadge = getCoverageStatusBadge(lesson.coverageStatus);
                                  const catMeta = KNTT_SUBJECT_CATEGORIES.find(
                                    c => c.id === lesson.subjectCategoryId
                                  );
                                  const refBadge = getTextbookRefBadge(
                                    lesson.textbookReferenceStatus
                                  );

                                  return (
                                    <div
                                      key={lesson.id}
                                      className="bg-white rounded-xl p-4 border border-slate-200 hover:border-sky-300 transition flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                                    >
                                      <div className="space-y-1.5 max-w-3xl">
                                        <div className="flex flex-wrap items-center gap-1.5">
                                          <span className="px-2 py-0.5 rounded bg-slate-900 text-white font-mono text-[11px] font-bold">
                                            TT #{lesson.sequenceOrder}/116
                                          </span>
                                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-800 text-xs font-bold">
                                            {lesson.lessonNumberLabel}
                                          </span>
                                          <span
                                            className={`text-[10px] font-bold px-2 py-0.5 rounded border ${covBadge.cls}`}
                                          >
                                            {covBadge.shortLabel}
                                          </span>
                                          {catMeta && (
                                            <span
                                              className="text-[10px] font-bold px-2 py-0.5 rounded text-white"
                                              style={{ backgroundColor: catMeta.accentColor }}
                                            >
                                              {catMeta.titleVi}
                                            </span>
                                          )}
                                          <span
                                            className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${refBadge.cls}`}
                                          >
                                            {refBadge.label}
                                          </span>
                                        </div>

                                        <h5 className="font-bold text-slate-900 text-sm sm:text-base">
                                          {lesson.lessonNumberLabel}: {lesson.lessonTitleVi}
                                        </h5>
                                        <p className="text-xs text-slate-600 leading-relaxed">
                                          <MathRenderer content={lesson.summaryVi} />
                                        </p>
                                        {lesson.pedagogicalNotes && (
                                          <div className="text-[11px] text-slate-600 bg-slate-50 border border-slate-200/80 rounded-lg px-2.5 py-1">
                                            <span className="font-bold text-slate-700">
                                              Liên kết học thuật:{' '}
                                            </span>
                                            <MathRenderer content={lesson.pedagogicalNotes} />
                                          </div>
                                        )}
                                      </div>

                                      {/* Action Buttons for Linked Canonical Experiments */}
                                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                                        {lesson.linkedExperimentIds.map(linkedId => {
                                          const specTarget = SPECIALIZED_LEARNING_TOPICS.find(
                                            t => t.id === linkedId
                                          );
                                          if (specTarget) {
                                            return (
                                              <button
                                                key={linkedId}
                                                onClick={() =>
                                                  handleOpenLinkedEntry(linkedId, lesson)
                                                }
                                                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition cursor-pointer"
                                              >
                                                <span>Mở {specTarget.code}</span>
                                                <ChevronRight className="w-3.5 h-3.5" />
                                              </button>
                                            );
                                          }

                                          const expTarget =
                                            findExperimentOrReservedById(linkedId);
                                          if (!expTarget) return null;
                                          const isImpl =
                                            expTarget.implementationStatus === 'implemented';

                                          return (
                                            <button
                                              key={linkedId}
                                              onClick={() =>
                                                handleOpenLinkedEntry(linkedId, lesson)
                                              }
                                              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                                                isImpl
                                                  ? 'bg-sky-600 hover:bg-sky-500 text-white shadow-xs'
                                                  : 'bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300'
                                              }`}
                                            >
                                              {isImpl ? (
                                                <>
                                                  <span>
                                                    Mở TN #{expTarget.number}:{' '}
                                                    {expTarget.titleVi}
                                                  </span>
                                                  <ChevronRight className="w-3.5 h-3.5" />
                                                </>
                                              ) : (
                                                <>
                                                  <Eye className="w-3.5 h-3.5" />
                                                  <span>
                                                    Quy hoạch #{expTarget.number}:{' '}
                                                    {expTarget.titleVi}
                                                  </span>
                                                </>
                                              )}
                                            </button>
                                          );
                                        })}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          ) : (
            /* 44 Core Experiment Cards View (Sorted by KNTT Lesson Sequence) */
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <h3 className="text-base font-extrabold text-slate-900">
                  Danh mục 44 Thí nghiệm Cốt lõi sắp xếp theo trình tự SGK Kết nối tri thức ({filteredExperiments.length}/44 mục phù hợp)
                </h3>
                <span className="text-xs text-slate-500">
                  {IMPLEMENTED_CORE_EXPERIMENTS.length}/44 Thí nghiệm cốt lõi đã xác thực (#1–#44)
                </span>
              </div>

              {filteredExperiments.length === 0 ? (
                <div className="bg-white rounded-2xl p-8 border border-slate-200 text-center space-y-3">
                  <p className="text-sm font-bold text-slate-700">
                    Không tìm thấy thí nghiệm nào khớp với bộ lọc hiện tại.
                  </p>
                  <button
                    onClick={resetAllFilters}
                    className="px-4 py-2 rounded-xl bg-sky-600 text-white text-xs font-bold cursor-pointer"
                  >
                    Đặt lại toàn bộ bộ lọc
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredExperiments.map(exp => {
                    const tax = CANONICAL_ENTRY_TAXONOMY_MAP[exp.id];
                    const knttCat = KNTT_SUBJECT_CATEGORIES.find(
                      c => c.id === tax?.primaryCategory
                    );
                    const strand = CURRICULUM_KNOWLEDGE_STRANDS.find(
                      s => s.id === exp.knowledgeStrand
                    );
                    const statusBadge = getStatusBadge(exp.implementationStatus);
                    const diffBadge = getDifficultyLabel(exp.difficulty);
                    const isImplemented = exp.implementationStatus === 'implemented';
                    const linkedLessons = getKNTTLessonsForCatalogEntry(exp.id);

                    return (
                      <div
                        key={exp.id}
                        className={`rounded-2xl border transition p-5 flex flex-col justify-between ${
                          isImplemented
                            ? 'bg-white border-slate-200 hover:border-sky-400 shadow-xs hover:shadow-md'
                            : 'bg-amber-50/40 border-amber-200/90 hover:border-amber-300'
                        }`}
                      >
                        <div className="space-y-2.5">
                          {/* Top Badges: Grade + KNTT Subject Category + Status */}
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5">
                              <span className="px-2 py-0.5 rounded bg-slate-900 text-white text-[11px] font-bold">
                                Lớp {exp.grade}
                              </span>
                              {knttCat && (
                                <span
                                  className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded text-white"
                                  style={{ backgroundColor: knttCat.accentColor }}
                                >
                                  <span>{knttCat.titleVi}</span>
                                </span>
                              )}
                            </div>
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded ${statusBadge.cls}`}
                            >
                              {statusBadge.label}
                            </span>
                          </div>

                          {/* Strand & Number */}
                          <div className="flex items-center justify-between text-[11px] text-slate-500 font-semibold">
                            <span className="truncate">{strand?.titleVi}</span>
                            <span className="font-mono shrink-0 ml-2">#{exp.number}</span>
                          </div>

                          <h4 className="font-bold text-slate-900 text-base leading-snug">
                            {exp.titleVi}
                          </h4>
                          <div className="text-xs font-medium text-slate-400">{exp.titleEn}</div>

                          <p className="text-xs text-slate-600 leading-relaxed">
                            <MathRenderer content={exp.shortDescription} />
                          </p>

                          {/* Formula Preview Box */}
                          {exp.keyFormulas[0] && (
                            <div className="p-2.5 rounded-xl bg-slate-900 text-sky-300 font-mono text-xs font-bold flex items-center justify-between gap-2">
                              <span className="text-slate-400 font-sans text-[11px] truncate">
                                <MathRenderer content={exp.keyFormulas[0].label} />:
                              </span>
                              <span className="shrink-0">
                                <MathRenderer content={exp.keyFormulas[0].formula} math />
                              </span>
                            </div>
                          )}

                          {/* Linked KNTT Lessons Preview */}
                          {linkedLessons.length > 0 && (
                            <div className="pt-1 space-y-1">
                              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                Bài học SGK Kết nối tri thức ({linkedLessons.length} bài):
                              </div>
                              {linkedLessons.slice(0, 3).map(ls => (
                                <div
                                  key={ls.id}
                                  className="text-[11px] text-slate-700 bg-slate-100/80 px-2.5 py-1 rounded flex items-center justify-between gap-2"
                                >
                                  <span className="font-bold text-slate-800 shrink-0">
                                    {ls.lessonNumberLabel}:
                                  </span>
                                  <span className="truncate">{ls.lessonTitleVi}</span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="mt-4 pt-3 border-t border-slate-200/60 flex items-center justify-between gap-2">
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded border ${diffBadge.cls}`}
                          >
                            {diffBadge.label}
                          </span>

                          {isImplemented ? (
                            <button
                              onClick={() => setActiveExperimentId(exp.id)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold transition shadow-xs cursor-pointer"
                            >
                              <span>Mở thí nghiệm</span>
                              <ChevronRight className="w-4 h-4" />
                            </button>
                          ) : (
                            <button
                              onClick={() => setInspectedPlannedExperiment(exp)}
                              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300 text-xs font-bold transition cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Xem hồ sơ quy hoạch</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          MODAL 1: PLANNED EXPERIMENT SPECIFICATION INSPECTOR
         ===================================================================== */}
      {inspectedPlannedExperiment && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 border border-slate-200 shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="px-2 py-0.5 rounded bg-slate-900 text-white text-xs font-bold">
                    Vật lí Lớp {inspectedPlannedExperiment.grade} • #{inspectedPlannedExperiment.number}
                  </span>
                  <span className="px-2.5 py-0.5 rounded bg-amber-100 text-amber-900 text-xs font-bold">
                    Hồ sơ quy hoạch KNTT (Planned — Triển khai ở Phase 3.5–3.7)
                  </span>
                </div>
                <h3 className="text-lg font-extrabold text-slate-900">
                  {inspectedPlannedExperiment.titleVi}
                </h3>
                <div className="text-xs text-slate-500">
                  {inspectedPlannedExperiment.titleEn} • Mã chuẩn: {inspectedPlannedExperiment.id}
                </div>
              </div>
              <button
                onClick={() => setInspectedPlannedExperiment(null)}
                className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-700 leading-relaxed">
              <MathRenderer content={inspectedPlannedExperiment.description} />
            </p>

            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-900">
                1. Yêu cầu cần đạt (Chương trình GDPT 2018 — SGK Kết nối tri thức):
              </div>
              <ul className="space-y-1 text-xs text-slate-700">
                {inspectedPlannedExperiment.learningObjectives.map((o, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-sky-600 shrink-0 mt-0.5" />
                    <span>
                      <MathRenderer content={o} />
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-900">
                2. Công thức toán lý dự kiến tích hợp vào physicsEngine.ts:
              </div>
              <div className="grid grid-cols-1 gap-2">
                {inspectedPlannedExperiment.keyFormulas.map((f, idx) => (
                  <div
                    key={idx}
                    className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <span className="font-bold text-slate-800">
                        <MathRenderer content={f.label} />:{' '}
                      </span>
                      <span className="text-slate-600">
                        <MathRenderer content={f.meaning} />
                      </span>
                    </div>
                    <span className="px-2.5 py-1 rounded bg-slate-900 text-sky-300 font-mono font-bold shrink-0">
                      <MathRenderer content={f.formula} math />
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="p-2.5 rounded-xl bg-sky-50 border border-sky-200 text-xs">
                <div className="font-bold text-sky-900 mb-1">Biến độc lập:</div>
                {inspectedPlannedExperiment.variables.independent.map((v, i) => (
                  <div key={i} className="text-slate-700">
                    • <MathRenderer content={v} />
                  </div>
                ))}
              </div>
              <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs">
                <div className="font-bold text-emerald-900 mb-1">Biến phụ thuộc:</div>
                {inspectedPlannedExperiment.variables.dependent.map((v, i) => (
                  <div key={i} className="text-slate-700">
                    • <MathRenderer content={v} />
                  </div>
                ))}
              </div>
              <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs">
                <div className="font-bold text-amber-900 mb-1">Biến kiểm soát:</div>
                {inspectedPlannedExperiment.variables.controlled.map((v, i) => (
                  <div key={i} className="text-slate-700">
                    • <MathRenderer content={v} />
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-bold text-slate-900">
                3. Đối chiếu SGK Vật lí Kết nối tri thức với cuộc sống:
              </div>
              {inspectedPlannedExperiment.textbookMappings.map(tm => {
                const curBadge = getCurriculumMappingBadge(tm.curriculumMappingStatus);
                const refBadge = getTextbookRefBadge(tm.textbookReferenceStatus);
                return (
                  <div
                    key={tm.textbookSeries}
                    className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1.5"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                      <span className="font-bold text-slate-800">
                        {getTextbookSeriesLabel(tm.textbookSeries)}:
                      </span>
                      <span className="text-slate-600">
                        {tm.chapterOrTopic} — {tm.lessonTitle}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${curBadge.cls}`}>
                        {curBadge.label}
                      </span>
                      <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${refBadge.cls}`}>
                        {refBadge.label}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
              <span className="text-[11px] text-slate-500 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                <span>Đã đăng ký mã chuẩn trong danh mục 44 thí nghiệm cốt lõi (Phase 3.4).</span>
              </span>
              <button
                onClick={() => setInspectedPlannedExperiment(null)}
                className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer"
              >
                Đóng hồ sơ
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL 2: SPECIALIZED TOPIC SPECIFICATION INSPECTOR
         ===================================================================== */}
      {inspectedSpecializedTopic && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 border border-slate-200 shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="px-2 py-0.5 rounded bg-slate-900 text-white text-xs font-bold">
                    {inspectedSpecializedTopic.code} • Vật lí Lớp {inspectedSpecializedTopic.grade}
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded text-xs font-bold ${
                      inspectedSpecializedTopic.implementationStatus === 'implemented'
                        ? 'bg-emerald-100 text-emerald-900'
                        : 'bg-amber-100 text-amber-900'
                    }`}
                  >
                    {inspectedSpecializedTopic.implementationStatus === 'implemented'
                      ? 'Chuyên đề học tập (Đã xác thực tương tác)'
                      : 'Chuyên đề học tập (Planned)'}
                  </span>
                </div>
                <h3 className="text-lg font-extrabold text-slate-900">
                  {inspectedSpecializedTopic.titleVi}
                </h3>
                <div className="text-xs text-slate-500">{inspectedSpecializedTopic.titleEn}</div>
              </div>
              <button
                onClick={() => setInspectedSpecializedTopic(null)}
                className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-700 leading-relaxed">
              <MathRenderer content={inspectedSpecializedTopic.summary} />
            </p>

            <div className="space-y-1.5">
              <div className="text-xs font-bold text-slate-900">
                Dự án học tập & Nhiệm vụ thực hành:
              </div>
              <ul className="space-y-1 text-xs text-slate-700">
                {inspectedSpecializedTopic.plannedLearningProjects.map((p, idx) => (
                  <li key={idx}>
                    • <MathRenderer content={p} />
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-bold text-slate-900">
                Đối chiếu Sách Chuyên đề học tập Vật lí {inspectedSpecializedTopic.grade}:
              </div>
              {inspectedSpecializedTopic.textbookMappings.map(tm => {
                const curBadge = getCurriculumMappingBadge(tm.curriculumMappingStatus);
                const refBadge = getTextbookRefBadge(tm.textbookReferenceStatus);
                return (
                  <div
                    key={tm.textbookSeries}
                    className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1.5"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                      <span className="font-bold text-slate-800">
                        {getTextbookSeriesLabel(tm.textbookSeries)}:
                      </span>
                      <span className="text-slate-600">{tm.lessonTitle}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${curBadge.cls}`}>
                        {curBadge.label}
                      </span>
                      <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${refBadge.cls}`}>
                        {refBadge.label}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {inspectedSpecializedTopic.relatedVerifiedExperimentIds.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-slate-100">
                <div className="text-xs font-bold text-slate-900">
                  Mở trực tiếp mô phỏng nền tảng liên quan:
                </div>
                <div className="flex flex-wrap gap-2">
                  {PHYSICS_EXPERIMENTS.filter(e =>
                    inspectedSpecializedTopic.relatedVerifiedExperimentIds.includes(e.id)
                  ).map(rel => (
                    <button
                      key={rel.id}
                      onClick={() => {
                        setInspectedSpecializedTopic(null);
                        setActiveExperimentId(rel.id);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition cursor-pointer"
                    >
                      <span>Mở #{rel.number}: {rel.titleVi}</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="pt-3 border-t border-slate-100 flex justify-end">
              <button
                onClick={() => setInspectedSpecializedTopic(null)}
                className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
