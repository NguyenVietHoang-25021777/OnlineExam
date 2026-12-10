import React, { useState, useMemo, useEffect } from 'react';
import {
  Atom,
  Search,
  BookOpen,
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  GraduationCap,
  Sliders,
  Library,
  Wrench,
  Target,
  FileSpreadsheet,
  Plus,
  Trash2,
  Filter,
  RotateCcw,
  Eye,
  X,
  Award,
  Play,
  Compass,
  HelpCircle,
  ListChecks,
} from 'lucide-react';
import {
  CURRICULUM_KNOWLEDGE_STRANDS,
  TEXTBOOK_SERIES_LIST,
  PHYSICS_EXPERIMENTS,
  ALL_44_CORE_EXPERIMENTS,
  IMPLEMENTED_CORE_EXPERIMENTS,
  SPECIALIZED_LEARNING_TOPICS,
  KNTT_TEXTBOOKS,
  KNTT_CURRICULUM_LESSONS,
  KNTT_SUBJECT_CATEGORIES,
  KNTT_COVERAGE_ACCOUNTING_SUMMARY,
  CANONICAL_ENTRY_TAXONOMY_MAP,
  getKNTTLessonsForCatalogEntry,
  getKNTTSequenceOrderForEntry,
  filterCatalogExperiments,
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
import {
  LabCollapsibleSection,
  LabCompactHeader,
  LabQuestionStepper,
  LabSegmentedTabs,
  LabStepAccordionList,
  LabStepItem,
} from './PhysicsLabUI';
import { LessonKnowledgeContent, LessonKnowledgeModal } from './LessonKnowledgePanel';
import { getKNTTFormulaCount, matchesLessonKnowledgeQuery } from './knttLessonKnowledge';

type ExperimentWorkspaceTabId = 'simulation' | 'knowledge' | 'explore' | 'practice' | 'solution';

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

interface ExperimentPracticeCard {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

function buildExperimentPracticeQuestions(exp: PhysicsExperimentMeta): ExperimentPracticeCard[] {
  const questions: ExperimentPracticeCard[] = [];

  if (exp.variables.independent.length > 0 && exp.variables.dependent.length > 0) {
    const ind0 = exp.variables.independent[0];
    const dep0 = exp.variables.dependent[0];
    const ctrl0 = exp.variables.controlled[0] || 'Nhiệt độ phòng chuẩn';
    questions.push({
      id: `${exp.id}-q-var`,
      prompt: `Trong thí nghiệm "${exp.titleVi}", đại lượng nào là biến độc lập (do học sinh trực tiếp điều chỉnh)?`,
      options: [
        ind0,
        dep0,
        ctrl0,
        'Sai số ngẫu nhiên của phép đo',
      ],
      correctIndex: 0,
      explanation: `Biến độc lập được điều chỉnh trực tiếp trong mô phỏng là: ${ind0}. Biến phụ thuộc đo được là: ${dep0}.`,
    });
  }

  if (exp.keyFormulas.length > 0) {
    const f0 = exp.keyFormulas[0];
    const otherFormula =
      exp.keyFormulas[1]?.label || 'Định luật bảo toàn điện tích';
    questions.push({
      id: `${exp.id}-q-formula`,
      prompt: `Công thức $${f0.formula}$ trong thí nghiệm này biểu thị mối liên hệ vật lý nào?`,
      options: [
        `${f0.label} — ${f0.meaning}`,
        `${otherFormula} — dùng để đo sai số hệ thống`,
        'Hệ thức quy đổi đơn vị thời gian sang mét',
        'Điều kiện cân bằng tĩnh khi tất cả đại lượng bằng 0',
      ],
      correctIndex: 0,
      explanation: `Hệ thức $${f0.formula}$ mô tả: ${f0.label} (${f0.meaning}).`,
    });
  }

  if (exp.learningObjectives.length > 0) {
    const obj0 = exp.learningObjectives[0];
    questions.push({
      id: `${exp.id}-q-obj`,
      prompt: `Mục tiêu trọng tâm khi thực hành mô phỏng "${exp.titleVi}" là gì?`,
      options: [
        obj0,
        'Thay đổi ngẫu nhiên tất cả các biến cùng lúc mà không cố định biến kiểm soát',
        'Chỉ ghi nhận giá trị mặc định mà không đối chiếu quy luật vật lý',
        'Bỏ qua đơn vị SI khi đọc kết quả đo',
      ],
      correctIndex: 0,
      explanation: `Yêu cầu cần đạt trọng tâm: ${obj0}`,
    });
  }

  return questions;
}

export const VirtualPhysicsLabView: React.FC = () => {
  // Navigation & Area State
  const [selectedArea, setSelectedArea] = useState<LabAreaId | 'thptqg-problem-lab'>('core');
  const [coreNavigationMode, setCoreNavigationMode] = useState<'kntt-lessons' | 'catalog-cards'>(
    'kntt-lessons'
  );
  const [activeExperimentId, setActiveExperimentId] = useState<PhysicsExperimentId | null>(null);
  const [activeWorkspaceTab, setActiveWorkspaceTab] =
    useState<ExperimentWorkspaceTabId>('simulation');
  const [activeSpecializedTopicId, setActiveSpecializedTopicId] = useState<string | null>(null);
  const [activeLessonContextId, setActiveLessonContextId] = useState<string | null>(null);
  const [returnToSpecializedTopicId, setReturnToSpecializedTopicId] = useState<string | null>(null);
  const [inspectedPlannedExperiment, setInspectedPlannedExperiment] =
    useState<PhysicsExperimentMeta | null>(null);
  const [inspectedSpecializedTopic, setInspectedSpecializedTopic] =
    useState<SpecializedTopicMeta | null>(null);
  const [inspectedKnowledgeLesson, setInspectedKnowledgeLesson] =
    useState<KNTTCurriculumLesson | null>(null);

  // Collapsible Chapters & Advanced Filter Disclosure
  const [showAdvancedFilters, setShowAdvancedFilters] = useState<boolean>(false);
  const [openChapterIds, setOpenChapterIds] = useState<Record<string, boolean>>({});

  // Practice State for Core Experiment Workspace
  const [practiceIndex, setPracticeIndex] = useState<number>(0);
  const [practiceSelections, setPracticeSelections] = useState<Record<string, number>>({});

  // Free Exploration Embedded Workbench Simulation State
  const [workbenchExperimentId, setWorkbenchExperimentId] =
    useState<PhysicsExperimentId>('exp_4_oblique_projectile');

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

  // Reset experiment workspace tab to Simulation whenever switching experiments
  useEffect(() => {
    setActiveWorkspaceTab('simulation');
    setPracticeIndex(0);
    setPracticeSelections({});
  }, [activeExperimentId]);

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

  const getTextbookSeriesLabel = (seriesId: TextbookSeriesId): string => {
    const found = TEXTBOOK_SERIES_LIST.find(t => t.id === seriesId);
    return found ? found.titleVi : seriesId;
  };

  const availableStrandsForGrade = useMemo(() => {
    if (selectedGrade === 'all') return CURRICULUM_KNOWLEDGE_STRANDS;
    return CURRICULUM_KNOWLEDGE_STRANDS.filter(s => s.grade === selectedGrade);
  }, [selectedGrade]);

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
      return inTitle || inLinkedId || matchesLessonKnowledgeQuery(lesson.id, q);
    });
  }, [searchQuery, selectedGrade, selectedKNTTCategory, selectedCoverageStatus]);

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
      return inTitle || inLinkedId || matchesLessonKnowledgeQuery(lesson.id, q);
    });
  }, [searchQuery, selectedGrade, selectedKNTTCategory, selectedCoverageStatus]);

  const hasActiveFilters =
    selectedGrade !== 'all' ||
    selectedKNTTCategory !== 'all' ||
    selectedCoverageStatus !== 'all' ||
    selectedStrand !== 'all' ||
    selectedSubject !== 'all' ||
    selectedTextbook !== 'all' ||
    selectedStatus !== 'all' ||
    selectedDifficulty !== 'all' ||
    searchQuery.trim() !== '';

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

  const toggleChapter = (chapterId: string, defaultOpen: boolean) => {
    setOpenChapterIds(prev => {
      const current = prev[chapterId] ?? defaultOpen;
      return { ...prev, [chapterId]: !current };
    });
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
      scientificNote: newScientificNote.trim() || 'Ghi nhận trực tiếp từ mô phỏng tương tác.',
      timestamp: new Date().toLocaleTimeString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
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

  const handleOpenLinkedEntry = (
    entryId: string,
    lessonContext?: KNTTCurriculumLesson,
    fromSpecializedTopicId?: string
  ) => {
    if (lessonContext) {
      setActiveLessonContextId(lessonContext.id);
    }
    setReturnToSpecializedTopicId(fromSpecializedTopicId || null);

    const specTopic = SPECIALIZED_LEARNING_TOPICS.find(t => t.id === entryId);
    if (specTopic) {
      setActiveExperimentId(null);
      setActiveSpecializedTopicId(specTopic.id);
      return;
    }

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

  const renderSnapshotComparisonTable = (compact = false) => (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-500">
          Ghi lại nhiều lần chạy để đối chiếu quy luật giữa biến độc lập và kết quả đo.
        </p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSnapshotRuns(DEFAULT_SNAPSHOT_RUNS)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Mẫu chuẩn</span>
          </button>
          <button
            type="button"
            onClick={() => setShowSnapshotForm(prev => !prev)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{showSnapshotForm ? 'Đóng biểu mẫu' : 'Ghi nhận lần đo'}</span>
          </button>
        </div>
      </div>

      {showSnapshotForm && (
        <form
          onSubmit={handleAddSnapshotRun}
          className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 md:grid-cols-4 gap-2.5"
        >
          <input
            type="text"
            required
            value={newRunLabel}
            onChange={e => setNewRunLabel(e.target.value)}
            placeholder="Tên lần đo (VD: Lần 1 — góc 45°)"
            className="px-3 py-2 rounded-lg bg-white border border-slate-200 text-xs text-slate-900"
          />
          <input
            type="text"
            required
            value={newIndependentParams}
            onChange={e => setNewIndependentParams(e.target.value)}
            placeholder="Thông số đầu vào *"
            className="px-3 py-2 rounded-lg bg-white border border-slate-200 text-xs text-slate-900"
          />
          <input
            type="text"
            required
            value={newMeasuredResult}
            onChange={e => setNewMeasuredResult(e.target.value)}
            placeholder="Kết quả đo *"
            className="px-3 py-2 rounded-lg bg-white border border-slate-200 text-xs text-slate-900"
          />
          <div className="flex gap-2">
            <input
              type="text"
              value={newScientificNote}
              onChange={e => setNewScientificNote(e.target.value)}
              placeholder="Ghi chú..."
              className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-white border border-slate-200 text-xs text-slate-900"
            />
            <button
              type="submit"
              className="px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer shrink-0"
            >
              Lưu
            </button>
          </div>
        </form>
      )}

      <div className="overflow-x-auto rounded-xl border border-slate-200">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
              <th className="py-2 px-3 font-semibold">Thí nghiệm</th>
              <th className="py-2 px-3 font-semibold">Lần đo</th>
              <th className="py-2 px-3 font-semibold">Đầu vào</th>
              <th className="py-2 px-3 font-semibold">Kết quả</th>
              {!compact && <th className="py-2 px-3 font-semibold">Ghi chú</th>}
              <th className="py-2 px-3 font-semibold text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {snapshotRuns.map(run => (
              <tr key={run.id} className="hover:bg-slate-50/70">
                <td className="py-2 px-3 font-medium text-slate-800">{run.experimentTitle}</td>
                <td className="py-2 px-3 font-semibold text-sky-700">{run.runLabel}</td>
                <td className="py-2 px-3 font-mono text-[11px] text-slate-700">
                  <MathRenderer content={run.independentParams} />
                </td>
                <td className="py-2 px-3 font-mono text-[11px] font-semibold text-emerald-700">
                  <MathRenderer content={run.measuredResult} />
                </td>
                {!compact && (
                  <td className="py-2 px-3 text-slate-600">
                    <MathRenderer content={run.scientificNote} />
                  </td>
                )}
                <td className="py-2 px-3 text-right whitespace-nowrap">
                  {selectedArea === 'free-exploration' && !activeExperiment ? (
                    <button
                      type="button"
                      onClick={() => setWorkbenchExperimentId(run.experimentId)}
                      className="px-2 py-1 rounded-md bg-sky-50 hover:bg-sky-100 text-sky-700 font-semibold text-[11px] cursor-pointer mr-1"
                    >
                      Nạp
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => handleDeleteSnapshotRun(run.id)}
                    className="p-1 rounded hover:bg-rose-50 text-slate-400 hover:text-rose-600 cursor-pointer"
                    title="Xóa lần đo này"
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
  );

  // =========================================================================
  // VIEW 0: ACTIVE SPECIALIZED LEARNING TOPIC WORKSPACE (GRADES 10, 11 & 12)
  // =========================================================================
  if (activeSpecializedTopic && !activeExperiment) {
    const handleOpenExpFromSpec = (expId: PhysicsExperimentId) => {
      setReturnToSpecializedTopicId(activeSpecializedTopic.id);
      setActiveSpecializedTopicId(null);
      setActiveExperimentId(resolveCanonicalExperimentId(expId) ?? expId);
    };

    if (activeSpecializedTopic.grade === 12) {
      return (
        <Grade12SpecializedTopicsView
          topic={activeSpecializedTopic}
          onBack={() => setActiveSpecializedTopicId(null)}
          onOpenExperiment={handleOpenExpFromSpec}
        />
      );
    }
    if (activeSpecializedTopic.grade === 11) {
      return (
        <Grade11SpecializedTopicsView
          topic={activeSpecializedTopic}
          onBack={() => setActiveSpecializedTopicId(null)}
          onOpenExperiment={handleOpenExpFromSpec}
        />
      );
    }
    return (
      <Grade10SpecializedTopicsView
        topic={activeSpecializedTopic}
        onBack={() => setActiveSpecializedTopicId(null)}
        onOpenExperiment={handleOpenExpFromSpec}
      />
    );
  }

  // =========================================================================
  // VIEW 1: STANDARD EXPERIMENT WORKSPACE (4 CONSISTENT TABS, SIMULATION FIRST)
  // =========================================================================
  if (activeExperiment) {
    const linkedKNTTLessons = getKNTTLessonsForCatalogEntry(activeExperiment.id);
    const activeTax = CANONICAL_ENTRY_TAXONOMY_MAP[activeExperiment.id];
    const primaryKNTTCat = KNTT_SUBJECT_CATEGORIES.find(c => c.id === activeTax?.primaryCategory);
    const siblingExperiments = IMPLEMENTED_CORE_EXPERIMENTS.filter(
      e => e.subjectId === activeExperiment.subjectId
    );
    const practiceCards = buildExperimentPracticeQuestions(activeExperiment);
    const activePracticeCard = practiceCards[practiceIndex] || practiceCards[0];

    const guidedSteps: LabStepItem[] = [
      {
        stepNumber: 1,
        titleVi: 'Mục tiêu thí nghiệm & Hiện tượng quan sát',
        contentVi: activeExperiment.learningObjectives.join(' • '),
      },
      {
        stepNumber: 2,
        titleVi: 'Xác định biến độc lập, biến phụ thuộc và biến kiểm soát',
        contentVi: `Điều chỉnh: ${activeExperiment.variables.independent.join(', ')}. Đo đạc: ${activeExperiment.variables.dependent.join(', ')}. Giữ cố định: ${activeExperiment.variables.controlled.join(', ')}.`,
      },
      {
        stepNumber: 3,
        titleVi: 'Hệ công thức vật lý chuẩn SI',
        contentVi: activeExperiment.keyFormulas
          .map(f => `${f.label}: ${f.meaning}`)
          .join(' • '),
        formulaLatex: activeExperiment.keyFormulas.map(f => f.formula).join(',\\quad '),
      },
      {
        stepNumber: 4,
        titleVi: 'Cơ sở lý thuyết & Giải thích bản chất',
        contentVi: activeExperiment.theorySummary.join(' '),
      },
      {
        stepNumber: 5,
        titleVi: 'Điều kiện áp dụng & Giả thiết mô hình',
        contentVi: activeExperiment.assumptions.join(' • '),
      },
    ];

    const practiceStatusMap: Record<number, 'correct' | 'incorrect' | undefined> = {};
    practiceCards.forEach((card, idx) => {
      const sel = practiceSelections[card.id];
      if (sel !== undefined) {
        practiceStatusMap[idx] = sel === card.correctIndex ? 'correct' : 'incorrect';
      }
    });

    return (
      <div className="space-y-4">
        {/* A. Compact Header */}
        <LabCompactHeader
          title={`#${activeExperiment.number}. ${activeExperiment.titleVi}`}
          description={activeExperiment.shortDescription}
          onBack={() => {
            if (returnToSpecializedTopicId) {
              const retId = returnToSpecializedTopicId;
              setReturnToSpecializedTopicId(null);
              setActiveExperimentId(null);
              setActiveSpecializedTopicId(retId);
            } else {
              setActiveExperimentId(null);
            }
          }}
          backLabel={returnToSpecializedTopicId ? 'Chuyên đề' : 'Phòng thí nghiệm'}
          breadcrumb={
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">
                Lớp {activeExperiment.grade}
              </span>
              {primaryKNTTCat && (
                <span className="px-2 py-0.5 rounded bg-sky-50 text-sky-700 border border-sky-200/80 font-semibold">
                  {primaryKNTTCat.titleVi}
                </span>
              )}
              {activeLessonContext && (
                <span className="text-slate-500 hidden sm:inline">
                  · {activeLessonContext.lessonNumberLabel}
                </span>
              )}
            </div>
          }
          rightAction={
            <select
              aria-label="Chuyển nhanh thí nghiệm"
              value={activeExperiment.id}
              onChange={e => setActiveExperimentId(e.target.value as PhysicsExperimentId)}
              className="w-full sm:w-56 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-800 cursor-pointer"
            >
              {IMPLEMENTED_CORE_EXPERIMENTS.map(item => (
                <option key={item.id} value={item.id}>
                  [L{item.grade}] #{item.number}. {item.titleVi}
                </option>
              ))}
            </select>
          }
        />

        {/* B. Standard Workspace Navigation Tabs */}
        <LabSegmentedTabs<ExperimentWorkspaceTabId>
          activeTab={activeWorkspaceTab}
          onChange={setActiveWorkspaceTab}
          tabs={[
            { id: 'simulation', label: 'Mô phỏng', icon: <Play className="w-3.5 h-3.5" /> },
            {
              id: 'knowledge',
              label: 'Kiến thức SGK',
              icon: <BookOpen className="w-3.5 h-3.5" />,
              badge: linkedKNTTLessons.length > 0 ? linkedKNTTLessons.length : undefined,
            },
            { id: 'explore', label: 'Khám phá', icon: <Compass className="w-3.5 h-3.5" /> },
            {
              id: 'practice',
              label: 'Luyện tập',
              icon: <HelpCircle className="w-3.5 h-3.5" />,
              badge: practiceCards.length,
            },
            { id: 'solution', label: 'Hướng dẫn giải', icon: <ListChecks className="w-3.5 h-3.5" /> },
          ]}
        />

        {/* TAB 1: SIMULATION (DEFAULT, HIGHEST VISUAL PRIORITY) */}
        {activeWorkspaceTab === 'simulation' && (
          <div className="space-y-4">
            {/* Main Interactive Simulation */}
            <div>{renderActiveSimulation(activeExperiment)}</div>

            {/* Progressive Disclosure: Formulas & Curriculum Mapping */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              <LabCollapsibleSection
                title="Công thức toán lý trọng tâm"
                subtitle={`${activeExperiment.keyFormulas.length} công thức chuẩn SI`}
                icon={<Calculator className="w-4 h-4" />}
                badge={activeExperiment.keyFormulas.length}
              >
                <div className="space-y-2">
                  {activeExperiment.keyFormulas.map((f, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-lg bg-slate-50 border border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-800">
                          <MathRenderer content={f.label} />
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          <MathRenderer content={f.meaning} />
                        </div>
                      </div>
                      <div className="px-2.5 py-1 rounded-md bg-white border border-slate-200 text-slate-900 font-mono text-xs font-bold shrink-0">
                        <MathRenderer content={f.formula} math />
                      </div>
                    </div>
                  ))}
                </div>
              </LabCollapsibleSection>

              <LabCollapsibleSection
                title="Đối chiếu SGK & Thí nghiệm cùng chủ đề"
                subtitle={
                  linkedKNTTLessons.length > 0
                    ? `${linkedKNTTLessons.length} bài học KNTT · ${siblingExperiments.length} thí nghiệm liên quan`
                    : `${activeExperiment.textbookMappings.length} bộ sách giáo khoa`
                }
                icon={<BookOpen className="w-4 h-4" />}
              >
                {linkedKNTTLessons.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-semibold text-slate-500">
                      Bài học SGK Kết nối tri thức liên kết:
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {linkedKNTTLessons.map(lesson => (
                        <button
                          key={lesson.id}
                          type="button"
                          onClick={() => setActiveLessonContextId(lesson.id)}
                          className={`px-2.5 py-1 rounded-lg border text-xs transition cursor-pointer ${
                            activeLessonContext?.id === lesson.id
                              ? 'bg-slate-900 text-white border-slate-900 font-semibold'
                              : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-sky-300'
                          }`}
                        >
                          Lớp {lesson.grade} · {lesson.lessonNumberLabel}: {lesson.lessonTitleVi}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {siblingExperiments.length > 1 && (
                  <div className="space-y-1.5 pt-2 border-t border-slate-100">
                    <div className="text-[11px] font-semibold text-slate-500">
                      Thí nghiệm cùng phân môn:
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {siblingExperiments.map(sib => (
                        <button
                          key={sib.id}
                          type="button"
                          onClick={() => setActiveExperimentId(sib.id)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition cursor-pointer ${
                            sib.id === activeExperiment.id
                              ? 'bg-sky-600 text-white border-sky-600'
                              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          #{sib.number}. {sib.titleVi}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-slate-100">
                  {activeExperiment.textbookMappings.map(tm => (
                    <div
                      key={tm.textbookSeries}
                      className="p-2.5 rounded-lg bg-slate-50 border border-slate-200/80 text-[11px]"
                    >
                      <div className="font-semibold text-slate-800">
                        {getTextbookSeriesLabel(tm.textbookSeries)} (Lớp {tm.grade})
                      </div>
                      <div className="text-slate-600 mt-0.5">{tm.lessonTitle}</div>
                    </div>
                  ))}
                </div>
              </LabCollapsibleSection>
            </div>
          </div>
        )}

        {/* TAB 2: KNTT TEXTBOOK KNOWLEDGE & KEY FORMULAS */}
        {activeWorkspaceTab === 'knowledge' && (
          <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 space-y-5">
            {linkedKNTTLessons.length > 0 ? (
              <>
                <div className="space-y-3 pb-4 border-b border-slate-200/80">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs text-slate-500">
                        Vật lí {(activeLessonContext || linkedKNTTLessons[0]).grade} ·{' '}
                        {(activeLessonContext || linkedKNTTLessons[0]).textbookType === 'MAIN'
                          ? 'SGK Kết nối tri thức'
                          : 'Chuyên đề học tập KNTT'}{' '}
                        · {(activeLessonContext || linkedKNTTLessons[0]).chapterOrTopicCode}:{' '}
                        {(activeLessonContext || linkedKNTTLessons[0]).chapterOrTopicTitleVi}
                      </div>
                      <h3 className="text-base font-bold text-slate-900 mt-0.5">
                        {(activeLessonContext || linkedKNTTLessons[0]).lessonNumberLabel}:{' '}
                        {(activeLessonContext || linkedKNTTLessons[0]).lessonTitleVi}
                      </h3>
                    </div>
                  </div>

                  {linkedKNTTLessons.length > 1 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs text-slate-500 mr-1">Bài học liên kết:</span>
                      {linkedKNTTLessons.map(lesson => {
                        const isSelected =
                          (activeLessonContext || linkedKNTTLessons[0]).id === lesson.id;
                        return (
                          <button
                            key={lesson.id}
                            type="button"
                            onClick={() => setActiveLessonContextId(lesson.id)}
                            className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                              isSelected
                                ? 'bg-slate-900 text-white'
                                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                            }`}
                          >
                            {lesson.lessonNumberLabel}: {lesson.lessonTitleVi}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <LessonKnowledgeContent
                  lesson={activeLessonContext || linkedKNTTLessons[0]}
                  showLinkedActions={false}
                />
              </>
            ) : (
              <div className="space-y-4">
                <h3 className="text-sm font-bold text-slate-900">
                  Kiến thức & Công thức trọng tâm
                </h3>
                <ul className="space-y-2 text-sm text-slate-700">
                  {activeExperiment.theorySummary.map((line, idx) => (
                    <li key={idx}>
                      • <MathRenderer content={line} />
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: EXPLORE (VARIABLES, EQUIPMENT & MULTI-TRIAL SNAPSHOT COMPARISON) */}
        {activeWorkspaceTab === 'explore' && (
          <div className="space-y-4">
            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
              <div className="flex items-center gap-2">
                <Target className="w-4 h-4 text-sky-600" />
                <h3 className="text-sm font-bold text-slate-900">Hệ biến số khảo sát</h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3 rounded-xl bg-sky-50/50 border border-sky-200/70">
                  <div className="text-[11px] font-semibold text-sky-800 mb-1">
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
                <div className="p-3 rounded-xl bg-emerald-50/50 border border-emerald-200/70">
                  <div className="text-[11px] font-semibold text-emerald-800 mb-1">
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
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[11px] font-semibold text-slate-700 mb-1">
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

            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-sky-600" />
                <h3 className="text-sm font-bold text-slate-900">
                  So sánh nhiều lần chạy ({snapshotRuns.length})
                </h3>
              </div>
              {renderSnapshotComparisonTable()}
            </div>

            <LabCollapsibleSection
              title="Dụng cụ thí nghiệm ảo & Khái niệm"
              icon={<Wrench className="w-4 h-4" />}
              badge={activeExperiment.requiredEquipment.length}
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {activeExperiment.requiredEquipment.map((eq, i) => (
                  <div
                    key={i}
                    className="px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700"
                  >
                    {i + 1}. {eq}
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-100">
                {activeExperiment.physicsConcepts.map((c, i) => (
                  <span
                    key={i}
                    className="text-[11px] px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200"
                  >
                    {c}
                  </span>
                ))}
              </div>
            </LabCollapsibleSection>
          </div>
        )}

        {/* TAB 3: PRACTICE (ONE QUESTION AT A TIME) */}
        {activeWorkspaceTab === 'practice' && (
          <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 space-y-4">
            <LabQuestionStepper
              total={practiceCards.length}
              currentIndex={practiceIndex}
              onChangeIndex={setPracticeIndex}
              statusMap={practiceStatusMap}
            />

            {activePracticeCard && (
              <div className="space-y-3">
                <div className="text-sm font-semibold text-slate-900 leading-relaxed">
                  <MathRenderer content={activePracticeCard.prompt} />
                </div>
                <div className="grid grid-cols-1 gap-2">
                  {activePracticeCard.options.map((opt, oIdx) => {
                    const chosen = practiceSelections[activePracticeCard.id];
                    const isAnswered = chosen !== undefined;
                    const isRight = oIdx === activePracticeCard.correctIndex;
                    const isSelected = chosen === oIdx;
                    let cls = 'bg-white border-slate-200 text-slate-800 hover:border-sky-400';
                    if (isAnswered) {
                      if (isRight) cls = 'bg-emerald-50 border-emerald-400 text-emerald-950 font-semibold';
                      else if (isSelected) cls = 'bg-rose-50 border-rose-400 text-rose-950';
                    }
                    return (
                      <button
                        key={oIdx}
                        type="button"
                        onClick={() =>
                          setPracticeSelections(prev => ({
                            ...prev,
                            [activePracticeCard.id]: oIdx,
                          }))
                        }
                        className={`p-3 rounded-xl border text-left text-xs sm:text-sm transition cursor-pointer flex items-start gap-2.5 ${cls}`}
                      >
                        <span className="w-6 h-6 rounded-full bg-slate-100 border border-slate-200 font-mono text-xs font-bold flex items-center justify-center shrink-0">
                          {String.fromCharCode(65 + oIdx)}
                        </span>
                        <span className="pt-0.5">
                          <MathRenderer content={opt} />
                        </span>
                      </button>
                    );
                  })}
                </div>

                {practiceSelections[activePracticeCard.id] !== undefined && (
                  <div
                    className={`p-3 rounded-xl border text-xs leading-relaxed ${
                      practiceSelections[activePracticeCard.id] === activePracticeCard.correctIndex
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                        : 'bg-rose-50 border-rose-200 text-rose-950'
                    }`}
                  >
                    <MathRenderer content={activePracticeCard.explanation} />
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB 4: GUIDED SOLUTION (SEQUENTIAL EXPANDABLE STEPS) */}
        {activeWorkspaceTab === 'solution' && (
          <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5">
            <LabStepAccordionList steps={guidedSteps} defaultOpenStep={1} />
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // VIEW 2: SIMPLIFIED PHYSICS LAB HUB (4 AREAS, CLEAN LIGHT DESIGN)
  // =========================================================================
  return (
    <div className="space-y-4">
      {/* Compact Light Top Header */}
      <div className="bg-white rounded-xl border border-slate-200 px-4 py-4 sm:px-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-sky-50 border border-sky-200 text-sky-700 flex items-center justify-center shrink-0">
              <Atom className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
                Phòng thí nghiệm Vật lý ảo
              </h1>
              <p className="text-xs text-slate-500">
                GDPT 2018 · Kết nối tri thức (Lớp 10–12) · {IMPLEMENTED_CORE_EXPERIMENTS.length} mô phỏng & 9 chuyên đề
              </p>
            </div>
          </div>

          {selectedArea !== 'thptqg-problem-lab' && (
            <div className="relative w-full md:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Tìm bài học, công thức, thí nghiệm..."
                className="w-full pl-9 pr-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-sky-400"
              />
            </div>
          )}
        </div>

        {/* Clean 4-Area Segmented Navigation */}
        <LabSegmentedTabs<LabAreaId | 'thptqg-problem-lab'>
          activeTab={selectedArea}
          onChange={areaId => {
            setSelectedArea(areaId);
            if (areaId === 'free-exploration') {
              setSelectedStatus('implemented');
            } else {
              setSelectedStatus('all');
            }
          }}
          tabs={[
            {
              id: 'core',
              label: 'Cốt lõi (SGK)',
              icon: <GraduationCap className="w-3.5 h-3.5" />,
            },
            {
              id: 'specialized',
              label: 'Chuyên đề',
              icon: <Library className="w-3.5 h-3.5" />,
            },
            {
              id: 'free-exploration',
              label: 'Khám phá tự do',
              icon: <Sliders className="w-3.5 h-3.5" />,
            },
            {
              id: 'thptqg-problem-lab',
              label: 'Luyện bài THPTQG',
              icon: <Award className="w-3.5 h-3.5" />,
            },
          ]}
        />
      </div>

      {/* AREA D: THPTQG PROBLEM LAB */}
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

      {/* COMPACT FILTER BAR (AREAS A, B, C) */}
      {selectedArea !== 'thptqg-problem-lab' && (
        <div className="bg-white rounded-xl border border-slate-200 px-4 py-3 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            {/* Grade Pills */}
            <div className="flex flex-wrap items-center gap-1.5">
              {(['all', 10, 11, 12] as const).map(g => (
                <button
                  key={String(g)}
                  type="button"
                  onClick={() => handleGradeChange(g)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    selectedGrade === g
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {g === 'all' ? 'Tất cả' : `Lớp ${g}`}
                </button>
              ))}
            </div>

            {/* Category Dropdown + Advanced Filter Toggle */}
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Chọn phân môn"
                value={selectedKNTTCategory}
                onChange={e =>
                  setSelectedKNTTCategory(e.target.value as KNTTSubjectCategoryId | 'all')
                }
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 cursor-pointer max-w-[220px]"
              >
                <option value="all">Tất cả 14 phân môn</option>
                {KNTT_SUBJECT_CATEGORIES.map(cat => (
                  <option key={cat.id} value={cat.id}>
                    {cat.order}. {cat.titleVi}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setShowAdvancedFilters(prev => !prev)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition cursor-pointer ${
                  showAdvancedFilters
                    ? 'bg-sky-50 text-sky-700 border-sky-200'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <Filter className="w-3.5 h-3.5" />
                <span>Lọc nâng cao</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform ${
                    showAdvancedFilters ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Đặt lại</span>
                </button>
              )}
            </div>
          </div>

          {/* Progressive Disclosure: Advanced Filters */}
          {showAdvancedFilters && (
            <div className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                  Độ phủ bài học KNTT
                </label>
                <select
                  value={selectedCoverageStatus}
                  onChange={e =>
                    setSelectedCoverageStatus(e.target.value as KNTTLessonCoverageStatus | 'all')
                  }
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-800 cursor-pointer"
                >
                  <option value="all">
                    Tất cả ({KNTT_COVERAGE_ACCOUNTING_SUMMARY.totalUniqueLessons} bài)
                  </option>
                  <option value="FULL">
                    Đủ mô phỏng ({KNTT_COVERAGE_ACCOUNTING_SUMMARY.coverageStatusCounts.FULL})
                  </option>
                  <option value="PARTIAL">
                    Mô phỏng nền ({KNTT_COVERAGE_ACCOUNTING_SUMMARY.coverageStatusCounts.PARTIAL})
                  </option>
                  <option value="MISSING">
                    Quy hoạch ({KNTT_COVERAGE_ACCOUNTING_SUMMARY.coverageStatusCounts.MISSING})
                  </option>
                  <option value="NO_SEPARATE_LAB_REQUIRED">
                    Lý thuyết liên kết (
                    {KNTT_COVERAGE_ACCOUNTING_SUMMARY.coverageStatusCounts.NO_SEPARATE_LAB_REQUIRED}
                    )
                  </option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                  Mạch kiến thức GDPT 2018
                </label>
                <select
                  value={selectedStrand}
                  onChange={e => setSelectedStrand(e.target.value as KnowledgeStrandId | 'all')}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-800 cursor-pointer"
                >
                  <option value="all">Tất cả mạch ({availableStrandsForGrade.length})</option>
                  {availableStrandsForGrade.map(st => (
                    <option key={st.id} value={st.id}>
                      [Lớp {st.grade}] {st.titleVi}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                  Trạng thái thí nghiệm
                </label>
                <select
                  value={selectedStatus}
                  onChange={e => setSelectedStatus(e.target.value as ImplementationStatus | 'all')}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-800 cursor-pointer"
                >
                  <option value="all">Tất cả ({ALL_44_CORE_EXPERIMENTS.length})</option>
                  <option value="implemented">
                    Sẵn sàng chạy ({IMPLEMENTED_CORE_EXPERIMENTS.length})
                  </option>
                  <option value="planned">
                    Quy hoạch ({ALL_44_CORE_EXPERIMENTS.length - IMPLEMENTED_CORE_EXPERIMENTS.length})
                  </option>
                </select>
              </div>
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          AREA A: CORE LAB (COMPACT HIERARCHY & CLEAN CARDS)
         ===================================================================== */}
      {selectedArea === 'core' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 border border-slate-200/80">
              <button
                type="button"
                onClick={() => setCoreNavigationMode('kntt-lessons')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition cursor-pointer ${
                  coreNavigationMode === 'kntt-lessons'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Theo bài học SGK ({filteredMainKNTTLessons.length})
              </button>
              <button
                type="button"
                onClick={() => setCoreNavigationMode('catalog-cards')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition cursor-pointer ${
                  coreNavigationMode === 'catalog-cards'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Theo thí nghiệm ({filteredExperiments.length})
              </button>
            </div>
            <span className="text-xs text-slate-500">
              {IMPLEMENTED_CORE_EXPERIMENTS.length}/{ALL_44_CORE_EXPERIMENTS.length} thí nghiệm sẵn sàng
            </span>
          </div>

          {coreNavigationMode === 'kntt-lessons' ? (
            filteredMainKNTTLessons.length === 0 ? (
              <div className="bg-white rounded-xl p-8 border border-slate-200 text-center space-y-2.5">
                <p className="text-sm font-semibold text-slate-700">
                  Không tìm thấy bài học phù hợp.
                </p>
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="px-3.5 py-1.5 rounded-lg bg-sky-600 text-white text-xs font-semibold cursor-pointer"
                >
                  Xóa bộ lọc
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {KNTT_TEXTBOOKS.filter(
                  tb =>
                    tb.textbookType === 'MAIN' &&
                    (selectedGrade === 'all' || tb.grade === selectedGrade)
                ).map((mainBook, bookIdx) => {
                  const bookLessons = filteredMainKNTTLessons.filter(
                    l => l.textbookId === mainBook.id
                  );
                  if (bookLessons.length === 0) return null;

                  return (
                    <div
                      key={mainBook.id}
                      className="bg-white rounded-xl border border-slate-200 overflow-hidden"
                    >
                      <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/60 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded bg-slate-900 text-white text-[11px] font-bold">
                            Lớp {mainBook.grade}
                          </span>
                          <h3 className="text-sm font-bold text-slate-900">{mainBook.titleVi}</h3>
                        </div>
                        <span className="text-xs text-slate-500 font-medium">
                          {bookLessons.length} bài
                        </span>
                      </div>

                      <div className="divide-y divide-slate-100">
                        {mainBook.chaptersOrTopics.map((chapter, chapIdx) => {
                          const chapterLessons = bookLessons.filter(
                            l => l.chapterOrTopicId === chapter.id
                          );
                          if (chapterLessons.length === 0) return null;

                          const defaultOpen =
                            hasActiveFilters || (bookIdx === 0 && chapIdx === 0);
                          const isOpen = openChapterIds[chapter.id] ?? defaultOpen;

                          return (
                            <div key={chapter.id}>
                              <button
                                type="button"
                                onClick={() => toggleChapter(chapter.id, defaultOpen)}
                                className="w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 transition cursor-pointer"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <ChevronDown
                                    className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                                      isOpen ? 'rotate-0' : '-rotate-90'
                                    }`}
                                  />
                                  <span className="text-xs sm:text-sm font-semibold text-slate-800 truncate">
                                    {chapter.code}: {chapter.titleVi}
                                  </span>
                                </div>
                                <span className="text-[11px] text-slate-500 shrink-0">
                                  {chapterLessons.length} bài
                                </span>
                              </button>

                              {isOpen && (
                                <div className="px-4 pb-3 space-y-2 bg-slate-50/30">
                                  {chapterLessons.map(lesson => (
                                    <div
                                      key={lesson.id}
                                      className="bg-white rounded-lg px-3.5 py-2.5 border border-slate-200/80 hover:border-sky-300 transition flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                                    >
                                      <div className="min-w-0">
                                        <div className="text-xs sm:text-sm font-semibold text-slate-900">
                                          <span className="text-slate-500 mr-1.5">
                                            {lesson.lessonNumberLabel}:
                                          </span>
                                          {lesson.lessonTitleVi}
                                        </div>
                                        <p className="text-xs text-slate-500 line-clamp-1 mt-0.5">
                                          <MathRenderer content={lesson.summaryVi} />
                                        </p>
                                      </div>

                                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                                        {(() => {
                                          const formulaCount = getKNTTFormulaCount(lesson.id);
                                          return (
                                            <button
                                              type="button"
                                              onClick={() => setInspectedKnowledgeLesson(lesson)}
                                              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                                            >
                                              <BookOpen className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                                              <span>
                                                {formulaCount > 0
                                                  ? `Kiến thức & ${formulaCount} CT`
                                                  : 'Kiến thức cơ bản'}
                                              </span>
                                            </button>
                                          );
                                        })()}
                                        {lesson.linkedExperimentIds.map(linkedId => {
                                          const specTarget = SPECIALIZED_LEARNING_TOPICS.find(
                                            t => t.id === linkedId
                                          );
                                          if (specTarget) {
                                            return (
                                              <button
                                                key={linkedId}
                                                type="button"
                                                onClick={() =>
                                                  handleOpenLinkedEntry(linkedId, lesson)
                                                }
                                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold cursor-pointer"
                                              >
                                                <span>{specTarget.code}</span>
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
                                              type="button"
                                              onClick={() =>
                                                handleOpenLinkedEntry(linkedId, lesson)
                                              }
                                              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                                                isImpl
                                                  ? 'bg-sky-600 hover:bg-sky-700 text-white'
                                                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200'
                                              }`}
                                            >
                                              <span>
                                                {isImpl
                                                  ? `Mở TN #${expTarget.number}`
                                                  : `Hồ sơ #${expTarget.number}`}
                                              </span>
                                              <ChevronRight className="w-3.5 h-3.5" />
                                            </button>
                                          );
                                        })}
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          ) : filteredExperiments.length === 0 ? (
            <div className="bg-white rounded-xl p-8 border border-slate-200 text-center space-y-2.5">
              <p className="text-sm font-semibold text-slate-700">
                Không tìm thấy thí nghiệm phù hợp.
              </p>
              <button
                type="button"
                onClick={resetAllFilters}
                className="px-3.5 py-1.5 rounded-lg bg-sky-600 text-white text-xs font-semibold cursor-pointer"
              >
                Xóa bộ lọc
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredExperiments.map(exp => {
                const tax = CANONICAL_ENTRY_TAXONOMY_MAP[exp.id];
                const knttCat = KNTT_SUBJECT_CATEGORIES.find(c => c.id === tax?.primaryCategory);
                const isImpl = exp.implementationStatus === 'implemented';

                return (
                  <div
                    key={exp.id}
                    className="bg-white rounded-xl border border-slate-200 hover:border-sky-300 transition p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-semibold text-slate-600">
                          Lớp {exp.grade} · #{exp.number}
                        </span>
                        {knttCat && (
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-medium truncate max-w-[160px]">
                            {knttCat.titleVi}
                          </span>
                        )}
                      </div>
                      <h4 className="font-bold text-slate-900 text-sm leading-snug">
                        {exp.titleVi}
                      </h4>
                      <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                        <MathRenderer content={exp.shortDescription} />
                      </p>
                    </div>

                    <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between">
                      <span
                        className={`text-[11px] font-medium ${
                          isImpl ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {isImpl ? 'Sẵn sàng' : 'Quy hoạch'}
                      </span>
                      {isImpl ? (
                        <button
                          type="button"
                          onClick={() => setActiveExperimentId(exp.id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold cursor-pointer"
                        >
                          <span>Mở thí nghiệm</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setInspectedPlannedExperiment(exp)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Xem hồ sơ</span>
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

      {/* =====================================================================
          AREA B: SPECIALIZED LAB (UNIFIED MINIMALIST DESIGN SYSTEM)
         ===================================================================== */}
      {selectedArea === 'specialized' && (
        <div className="space-y-4">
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
                className="bg-white rounded-xl border border-slate-200 overflow-hidden"
              >
                <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/60 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-slate-900 text-white text-[11px] font-bold">
                      Lớp {specBook.grade}
                    </span>
                    <h3 className="text-sm font-bold text-slate-900">{specBook.titleVi}</h3>
                  </div>
                  <span className="text-xs text-slate-500">{bookLessons.length} bài</span>
                </div>

                <div className="p-4 grid grid-cols-1 md:grid-cols-3 gap-3">
                  {specBook.chaptersOrTopics.map(unit => {
                    const unitLessons = bookLessons.filter(l => l.chapterOrTopicId === unit.id);
                    if (unitLessons.length === 0) return null;
                    const linkedSpecTopic = SPECIALIZED_LEARNING_TOPICS.find(
                      t => t.id === unit.specializedTopicCatalogId
                    );

                    return (
                      <div
                        key={unit.id}
                        className="rounded-xl border border-slate-200 p-4 flex flex-col justify-between gap-3 hover:border-sky-300 transition"
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="px-2 py-0.5 rounded bg-sky-50 text-sky-700 border border-sky-200 text-[11px] font-semibold">
                              {unit.code}
                            </span>
                            <span className="text-[11px] text-slate-500">
                              {unitLessons.length} bài học
                            </span>
                          </div>
                          <h4 className="text-sm font-bold text-slate-900 leading-snug">
                            {unit.titleVi}
                          </h4>
                          <ul className="space-y-1 text-xs text-slate-600">
                            {unitLessons.map(ls => {
                              const formulaCount = getKNTTFormulaCount(ls.id);
                              return (
                                <li key={ls.id}>
                                  <button
                                    type="button"
                                    onClick={() => setInspectedKnowledgeLesson(ls)}
                                    className="w-full text-left py-1 px-2 -mx-2 rounded-md hover:bg-slate-100/80 hover:text-sky-700 transition-colors flex items-center justify-between gap-2 cursor-pointer group"
                                  >
                                    <span className="truncate">
                                      {ls.lessonNumberLabel}: {ls.lessonTitleVi}
                                    </span>
                                    <span className="text-[11px] text-slate-400 group-hover:text-sky-600 shrink-0 tabular-nums">
                                      {formulaCount > 0 ? `${formulaCount} CT` : 'Lí thuyết'}
                                    </span>
                                  </button>
                                </li>
                              );
                            })}
                          </ul>
                        </div>

                        {linkedSpecTopic && (
                          <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => setInspectedSpecializedTopic(linkedSpecTopic)}
                              className="text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                            >
                              Chi tiết
                            </button>
                            <button
                              type="button"
                              onClick={() => setActiveSpecializedTopicId(linkedSpecTopic.id)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold cursor-pointer"
                            >
                              <span>Mở chuyên đề</span>
                              <ChevronRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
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
          AREA C: FREE EXPLORATION (SIMULATION FIRST + COLLAPSIBLE MULTI-TRIAL)
         ===================================================================== */}
      {selectedArea === 'free-exploration' && (
        <div className="space-y-4">
          {/* Compact Experiment Selector & Fullscreen Action */}
          <div className="bg-white rounded-xl border border-slate-200 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span className="text-xs font-semibold text-slate-500 shrink-0">Mô phỏng:</span>
              <select
                aria-label="Chọn mô phỏng khám phá tự do"
                value={workbenchExperiment.id}
                onChange={e => setWorkbenchExperimentId(e.target.value as PhysicsExperimentId)}
                className="flex-1 sm:flex-initial rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-900 cursor-pointer max-w-md"
              >
                {IMPLEMENTED_CORE_EXPERIMENTS.map(exp => (
                  <option key={exp.id} value={exp.id}>
                    [Lớp {exp.grade}] #{exp.number}. {exp.titleVi}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={() => setActiveExperimentId(workbenchExperiment.id)}
              className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold cursor-pointer shrink-0"
            >
              <span>Mở không gian đầy đủ</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Primary Simulation Viewport */}
          <div>{renderActiveSimulation(workbenchExperiment)}</div>

          {/* Multi-Trial Comparison (Collapsible, Open by default for Free Exploration) */}
          <LabCollapsibleSection
            title="Bảng so sánh nhiều lần chạy"
            subtitle="Ghi nhận và đối chiếu các bộ thông số thử nghiệm"
            icon={<FileSpreadsheet className="w-4 h-4" />}
            badge={snapshotRuns.length}
            defaultOpen={true}
          >
            {renderSnapshotComparisonTable(true)}
          </LabCollapsibleSection>

          {/* Collapsible Quick Catalog Picker (Avoids 44-card wall below workbench) */}
          <LabCollapsibleSection
            title={`Chọn nhanh từ ${filteredExperiments.length} mô phỏng`}
            subtitle="Mở danh sách mô phỏng để nạp vào bàn khám phá"
            icon={<Sliders className="w-4 h-4" />}
            badge={filteredExperiments.length}
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {filteredExperiments.map(exp => (
                <button
                  key={exp.id}
                  type="button"
                  onClick={() => setWorkbenchExperimentId(exp.id)}
                  className={`p-3 rounded-lg border text-left transition cursor-pointer ${
                    exp.id === workbenchExperiment.id
                      ? 'bg-sky-50 border-sky-400'
                      : 'bg-white border-slate-200 hover:border-sky-300'
                  }`}
                >
                  <div className="text-[11px] text-slate-500 font-medium">
                    Lớp {exp.grade} · #{exp.number}
                  </div>
                  <div className="text-xs font-semibold text-slate-900 mt-0.5 line-clamp-1">
                    {exp.titleVi}
                  </div>
                </button>
              ))}
            </div>
          </LabCollapsibleSection>
        </div>
      )}

      {/* =====================================================================
          MODAL 1: PLANNED EXPERIMENT INSPECTOR
         ===================================================================== */}
      {inspectedPlannedExperiment && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-xl w-full max-h-[85vh] overflow-y-auto p-5 border border-slate-200 shadow-lg space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <div className="text-[11px] font-semibold text-amber-700">
                  Lớp {inspectedPlannedExperiment.grade} · #{inspectedPlannedExperiment.number} · Quy hoạch
                </div>
                <h3 className="text-base font-bold text-slate-900 mt-0.5">
                  {inspectedPlannedExperiment.titleVi}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setInspectedPlannedExperiment(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              <MathRenderer content={inspectedPlannedExperiment.description} />
            </p>
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-slate-900">Yêu cầu cần đạt:</div>
              <ul className="space-y-1 text-xs text-slate-700">
                {inspectedPlannedExperiment.learningObjectives.map((o, idx) => (
                  <li key={idx} className="flex items-start gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-sky-600 shrink-0 mt-0.5" />
                    <span>
                      <MathRenderer content={o} />
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="pt-2 border-t border-slate-100 flex justify-end">
              <button
                type="button"
                onClick={() => setInspectedPlannedExperiment(null)}
                className="px-3.5 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL 2: SPECIALIZED TOPIC INSPECTOR
         ===================================================================== */}
      {inspectedSpecializedTopic && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-xl w-full max-h-[85vh] overflow-y-auto p-5 border border-slate-200 shadow-lg space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <div className="text-[11px] font-semibold text-sky-700">
                  {inspectedSpecializedTopic.code} · Vật lí Lớp {inspectedSpecializedTopic.grade}
                </div>
                <h3 className="text-base font-bold text-slate-900 mt-0.5">
                  {inspectedSpecializedTopic.titleVi}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setInspectedSpecializedTopic(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              <MathRenderer content={inspectedSpecializedTopic.summary} />
            </p>
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-slate-900">Nhiệm vụ thực hành:</div>
              <ul className="space-y-1 text-xs text-slate-700">
                {inspectedSpecializedTopic.plannedLearningProjects.map((p, idx) => (
                  <li key={idx}>
                    • <MathRenderer content={p} />
                  </li>
                ))}
              </ul>
            </div>
            <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  const id = inspectedSpecializedTopic.id;
                  setInspectedSpecializedTopic(null);
                  setActiveSpecializedTopicId(id);
                }}
                className="px-3.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold cursor-pointer"
              >
                Mở chuyên đề
              </button>
              <button
                type="button"
                onClick={() => setInspectedSpecializedTopic(null)}
                className="px-3.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL 3: KNTT LESSON CORE KNOWLEDGE & IMPORTANT FORMULAS
         ===================================================================== */}
      <LessonKnowledgeModal
        lesson={inspectedKnowledgeLesson}
        onClose={() => setInspectedKnowledgeLesson(null)}
        onOpenLinkedEntry={handleOpenLinkedEntry}
      />
    </div>
  );
};
