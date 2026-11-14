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
} from 'lucide-react';
import {
  LAB_AREAS,
  CURRICULUM_KNOWLEDGE_STRANDS,
  TEXTBOOK_SERIES_LIST,
  PHYSICS_SUBJECT_CATEGORIES,
  PHYSICS_EXPERIMENTS,
  ALL_CATALOG_EXPERIMENTS,
  SPECIALIZED_LEARNING_TOPICS,
  CATALOG_INVENTORY_SUMMARY,
  filterCatalogExperiments,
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
  const [selectedArea, setSelectedArea] = useState<LabAreaId>('core');
  const [activeExperimentId, setActiveExperimentId] = useState<PhysicsExperimentId | null>(null);
  const [activeSpecializedTopicId, setActiveSpecializedTopicId] = useState<string | null>(null);
  const [inspectedPlannedExperiment, setInspectedPlannedExperiment] =
    useState<PhysicsExperimentMeta | null>(null);
  const [inspectedSpecializedTopic, setInspectedSpecializedTopic] =
    useState<SpecializedTopicMeta | null>(null);

  // Multi-Dimensional Curriculum Filter State
  const [selectedGrade, setSelectedGrade] = useState<PhysicsGrade | 'all'>('all');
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

  const activeExperiment: PhysicsExperimentMeta | undefined = useMemo(
    () => PHYSICS_EXPERIMENTS.find(e => e.id === activeExperimentId),
    [activeExperimentId]
  );

  const activeSpecializedTopic: SpecializedTopicMeta | undefined = useMemo(
    () =>
      SPECIALIZED_LEARNING_TOPICS.find(
        t => t.id === activeSpecializedTopicId && t.implementationStatus === 'implemented'
      ),
    [activeSpecializedTopicId]
  );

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

  // Filtered experiments using the unified catalog filter engine
  const filteredExperiments = useMemo(() => {
    const effectiveStatus: ImplementationStatus | 'all' =
      selectedArea === 'free-exploration' ? 'implemented' : selectedStatus;

    return filterCatalogExperiments(ALL_CATALOG_EXPERIMENTS, {
      query: searchQuery,
      area: selectedArea,
      grade: selectedGrade,
      knowledgeStrand: selectedStrand,
      textbookSeries: selectedTextbook,
      implementationStatus: effectiveStatus,
      difficulty: selectedDifficulty,
      subjectId: selectedSubject,
    });
  }, [
    selectedArea,
    searchQuery,
    selectedGrade,
    selectedStrand,
    selectedTextbook,
    selectedStatus,
    selectedDifficulty,
    selectedSubject,
  ]);

  // Filtered specialized learning topics (for Area 2: Phòng chuyên đề)
  const filteredSpecializedTopics = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return SPECIALIZED_LEARNING_TOPICS.filter(topic => {
      if (selectedGrade !== 'all' && topic.grade !== selectedGrade) return false;
      if (selectedTextbook !== 'all') {
        const hasSeries = topic.textbookMappings.some(
          m => m.textbookSeries === selectedTextbook
        );
        if (!hasSeries) return false;
      }
      if (!q) return true;
      const inTitle =
        topic.titleVi.toLowerCase().includes(q) ||
        topic.titleEn.toLowerCase().includes(q) ||
        topic.code.toLowerCase().includes(q) ||
        topic.summary.toLowerCase().includes(q);
      const inObjectives = topic.learningObjectives.some(o => o.toLowerCase().includes(q));
      const inModels = topic.plannedInteractiveModels.some(m =>
        m.toLowerCase().includes(q)
      );
      const inTextbooks = topic.textbookMappings.some(
        tm =>
          tm.chapterOrTopic.toLowerCase().includes(q) ||
          tm.lessonTitle.toLowerCase().includes(q)
      );
      return inTitle || inObjectives || inModels || inTextbooks;
    });
  }, [searchQuery, selectedGrade, selectedTextbook]);

  const resetAllFilters = () => {
    setSelectedGrade('all');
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
    const targetExp = activeExperiment || PHYSICS_EXPERIMENTS[0];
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
          label: 'Đang quy hoạch (GDPT 2018)',
          cls: 'bg-slate-200 text-slate-700',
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
            setActiveSpecializedTopicId(null);
            setActiveExperimentId(expId);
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
            setActiveSpecializedTopicId(null);
            setActiveExperimentId(expId);
          }}
        />
      );
    }
    return (
      <Grade10SpecializedTopicsView
        topic={activeSpecializedTopic}
        onBack={() => setActiveSpecializedTopicId(null)}
        onOpenExperiment={expId => {
          setActiveSpecializedTopicId(null);
          setActiveExperimentId(expId);
        }}
      />
    );
  }

  // =========================================================================
  // VIEW 1: ACTIVE EXPERIMENT SIMULATION WORKSPACE (SHARED ENGINE)
  // =========================================================================
  if (activeExperiment) {
    const siblingExperiments = PHYSICS_EXPERIMENTS.filter(
      e => e.subjectId === activeExperiment.subjectId
    );
    const diffBadge = getDifficultyLabel(activeExperiment.difficulty);
    const currentAreaMeta = LAB_AREAS.find(a => a.id === selectedArea);

    return (
      <div className="space-y-6">
        {/* Top Workspace Header & Curriculum Breadcrumb */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-500">
                <button
                  onClick={() => setActiveExperimentId(null)}
                  className="inline-flex items-center gap-1.5 text-sky-600 hover:text-sky-700 font-bold cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>{currentAreaMeta?.titleVi || 'Danh mục Phòng thí nghiệm'}</span>
                </button>
                <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                <span className="px-2 py-0.5 rounded bg-slate-900 text-white font-bold">
                  Vật lý Lớp {activeExperiment.grade}
                </span>
                <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                <span className="text-slate-700 font-bold">
                  {activeStrandMeta?.titleVi || activeSubjectMeta?.titleVi}
                </span>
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
                {activeExperiment.description}
              </p>
            </div>

            {/* Experiment Switcher */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
              <select
                value={activeExperiment.id}
                onChange={e => setActiveExperimentId(e.target.value as PhysicsExperimentId)}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-800 cursor-pointer"
              >
                {PHYSICS_EXPERIMENTS.map(item => (
                  <option key={item.id} value={item.id}>
                    [Lớp {item.grade}] #{item.number}. {item.titleVi}
                  </option>
                ))}
              </select>
            </div>
          </div>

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
                    <span>{obj}</span>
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
                    <li key={i}>• {v}</li>
                  ))}
                </ul>
              </div>
              <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200/80">
                <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-800 mb-1.5">
                  Biến phụ thuộc (Đo đạc)
                </div>
                <ul className="space-y-1 text-xs text-slate-700">
                  {activeExperiment.variables.dependent.map((v, i) => (
                    <li key={i}>• {v}</li>
                  ))}
                </ul>
              </div>
              <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200/80">
                <div className="text-[11px] font-bold uppercase tracking-wider text-amber-900 mb-1.5">
                  Biến kiểm soát (Cố định)
                </div>
                <ul className="space-y-1 text-xs text-slate-700">
                  {activeExperiment.variables.controlled.map((v, i) => (
                    <li key={i}>• {v}</li>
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
                    <div className="text-xs font-bold text-slate-800">{f.label}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">{f.meaning}</div>
                  </div>
                  <div className="px-3 py-1.5 rounded-lg bg-slate-900 text-sky-300 font-mono text-xs sm:text-sm font-bold shrink-0">
                    {f.formula}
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
                  <span>{line}</span>
                </li>
              ))}
            </ul>

            <div className="pt-3 border-t border-slate-100">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-1.5">
                Giả thiết mô hình vật lý (Physical Model Assumptions)
              </span>
              {activeExperiment.assumptions.map((asmp, i) => (
                <p key={i} className="text-xs text-slate-500 italic">
                  • {asmp}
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
                      {run.independentParams}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px] font-bold text-emerald-700 tabular-nums">
                      {run.measuredResult}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600">{run.scientificNote}</td>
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
  // VIEW 2: PHASE 0 MULTI-AREA LABORATORY DASHBOARD & CURRICULUM NAVIGATOR
  // =========================================================================
  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-sky-950 rounded-3xl p-6 sm:p-8 text-white shadow-lg border border-slate-800">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2.5 max-w-3xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-sky-500/20 border border-sky-400/30 text-sky-300 text-xs font-bold">
              <Atom className="w-4 h-4" />
              <span>CHƯƠNG TRÌNH GDPT 2018 • VẬT LÝ LỚP 10, 11, 12 • ĐA BỘ SÁCH</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Phòng thí nghiệm Vật lý Tương tác SmartExam
            </h1>
            <p className="text-slate-300 text-xs sm:text-sm leading-relaxed">
              Hệ thống học liệu mô phỏng dùng chung một thư viện vật lý chuẩn SI cho cả 3 bộ sách giáo khoa (Kết nối tri thức với cuộc sống, Chân trời sáng tạo, Cánh Diều), tích hợp 3 phân khu: Phòng thí nghiệm cốt lõi, Phòng chuyên đề học tập và Phòng khám phá tự do.
            </p>
          </div>

          {/* Search Input */}
          <div className="w-full lg:w-96 shrink-0">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Tìm theo tên thí nghiệm, khái niệm, công thức, bài học SGK..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-950/80 border border-slate-700 text-xs sm:text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-sky-400"
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-300 mt-2 px-1 font-medium tabular-nums">
              <span>{CATALOG_INVENTORY_SUMMARY.implementedCount} Sẵn sàng + {CATALOG_INVENTORY_SUMMARY.plannedCount} Quy hoạch (Tổng {CATALOG_INVENTORY_SUMMARY.totalCount})</span>
              <span>•</span>
              <span>{CATALOG_INVENTORY_SUMMARY.knowledgeStrandsCount} Mạch kiến thức</span>
              <span>•</span>
              <span>{CATALOG_INVENTORY_SUMMARY.specializedTopicsCount} Chuyên đề</span>
            </div>
          </div>
        </div>
      </div>

      {/* 3 Laboratory Areas Selector (Section 4) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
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
                    `Lớp 10 • Lớp 11 • Lớp 12 (${CATALOG_INVENTORY_SUMMARY.implementedCount} sẵn sàng + ${CATALOG_INVENTORY_SUMMARY.plannedCount} quy hoạch = ${CATALOG_INVENTORY_SUMMARY.totalCount})`}
                  {area.id === 'specialized' &&
                    `${CATALOG_INVENTORY_SUMMARY.specializedTopicsCount} Chuyên đề học tập (CĐ 10, 11, 12)`}
                  {area.id === 'free-exploration' &&
                    `${CATALOG_INVENTORY_SUMMARY.implementedCount} Mô phỏng đã kiểm chứng + So sánh cấu hình`}
                </span>
                <ChevronRight className="w-4 h-4 shrink-0" />
              </div>
            </button>
          );
        })}
      </div>

      {/* Multi-Dimensional Curriculum Filter Bar (Section 4.3 & Section 5) */}
      <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-sky-600" />
            <h3 className="text-xs sm:text-sm font-bold text-slate-900">
              Bộ lọc Chương trình GDPT 2018 & Đối chiếu Sách giáo khoa
            </h3>
          </div>

          {/* Grade Quick Pills */}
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
                {g === 'all' ? 'Tất cả Khối lớp (10–12)' : `Vật lý Lớp ${g}`}
              </button>
            ))}

            {(selectedGrade !== 'all' ||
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
          {/* Textbook Series Filter */}
          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">
              Bộ sách giáo khoa (Textbook Series)
            </label>
            <select
              value={selectedTextbook}
              onChange={e => setSelectedTextbook(e.target.value as TextbookSeriesId | 'all')}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-800 cursor-pointer"
            >
              <option value="all">Tất cả 3 bộ sách (Dùng chung mô phỏng)</option>
              {TEXTBOOK_SERIES_LIST.map(tb => (
                <option key={tb.id} value={tb.id}>
                  {tb.titleVi} ({tb.shortCode})
                </option>
              ))}
            </select>
          </div>

          {/* Knowledge Strand Filter */}
          {selectedArea !== 'specialized' && (
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">
                Mạch kiến thức (Knowledge Strand)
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
          )}

          {/* Implementation Status Filter */}
          {selectedArea === 'core' && (
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">
                Trạng thái triển khai (Status)
              </label>
              <select
                value={selectedStatus}
                onChange={e => setSelectedStatus(e.target.value as ImplementationStatus | 'all')}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-800 cursor-pointer"
              >
                <option value="all">
                  Tất cả ({CATALOG_INVENTORY_SUMMARY.implementedCount} Đã triển khai + {CATALOG_INVENTORY_SUMMARY.plannedCount} Quy hoạch = {CATALOG_INVENTORY_SUMMARY.totalCount})
                </option>
                <option value="implemented">
                  Đã xác thực & Sẵn sàng chạy ({CATALOG_INVENTORY_SUMMARY.implementedCount})
                </option>
                <option value="planned">
                  Đang quy hoạch mở rộng GDPT 2018 ({CATALOG_INVENTORY_SUMMARY.plannedCount})
                </option>
              </select>
            </div>
          )}

          {/* Difficulty Filter */}
          {selectedArea !== 'specialized' && (
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">
                Mức độ nhận thức (Difficulty)
              </label>
              <select
                value={selectedDifficulty}
                onChange={e => setSelectedDifficulty(e.target.value as DifficultyLevel | 'all')}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-800 cursor-pointer"
              >
                <option value="all">Tất cả mức độ</option>
                <option value="introductory">Cơ bản (Introductory)</option>
                <option value="intermediate">Trung bình (Intermediate)</option>
                <option value="advanced">Vận dụng cao (Advanced)</option>
              </select>
            </div>
          )}
        </div>
      </div>

      {/* =====================================================================
          AREA 2 CONTENT: SPECIALIZED LEARNING TOPICS (PHÒNG CHUYÊN ĐỀ)
         ===================================================================== */}
      {selectedArea === 'specialized' ? (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                Hệ thống 9 Chuyên đề học tập Vật lý (Lớp 10, 11, 12 — GDPT 2018)
              </h2>
              <p className="text-xs text-slate-600">
                Hiển thị {filteredSpecializedTopics.length}/9 chuyên đề ({CATALOG_INVENTORY_SUMMARY.specializedImplementedCount} chuyên đề Lớp 10–12 đã hoàn thiện tương tác + {CATALOG_INVENTORY_SUMMARY.specializedPlannedCount} chuyên đề đang quy hoạch).
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {filteredSpecializedTopics.map(topic => {
              const relatedExps = PHYSICS_EXPERIMENTS.filter(e =>
                topic.relatedVerifiedExperimentIds.includes(e.id)
              );
              const displayedMappings =
                selectedTextbook === 'all'
                  ? topic.textbookMappings
                  : topic.textbookMappings.filter(m => m.textbookSeries === selectedTextbook);
              const isTopicImplemented = topic.implementationStatus === 'implemented';

              return (
                <div
                  key={topic.id}
                  className={`bg-white rounded-2xl border shadow-xs p-5 flex flex-col justify-between space-y-4 ${
                    isTopicImplemented
                      ? 'border-emerald-200 hover:border-sky-400'
                      : 'border-slate-200'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2.5 py-1 rounded-md bg-slate-900 text-white text-xs font-bold">
                        Vật lý Lớp {topic.grade} • {topic.code}
                      </span>
                      {isTopicImplemented ? (
                        <span className="px-2.5 py-0.5 rounded-md bg-emerald-600 text-white text-[11px] font-bold">
                          Đã xác thực • Sẵn sàng học tập
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 rounded-md bg-amber-100 text-amber-900 text-[11px] font-bold">
                          Đang quy hoạch (Planned)
                        </span>
                      )}
                    </div>

                    <div>
                      <h3 className="font-extrabold text-slate-900 text-base leading-snug">
                        {topic.titleVi}
                      </h3>
                      <div className="text-xs font-medium text-slate-400 mt-0.5">
                        {topic.titleEn}
                      </div>
                    </div>

                    <p className="text-xs text-slate-600 leading-relaxed">
                      {topic.summary}
                    </p>

                    {/* Learning Objectives */}
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1.5">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        Yêu cầu cần đạt của chuyên đề:
                      </div>
                      <ul className="space-y-1 text-xs text-slate-700">
                        {topic.learningObjectives.map((obj, idx) => (
                          <li key={idx} className="flex items-start gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5 text-sky-600 shrink-0 mt-0.5" />
                            <span>{obj}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Interactive Models */}
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        {isTopicImplemented
                          ? 'Mô hình tương tác đã tích hợp:'
                          : 'Mô hình tương tác & Dự án học tập dự kiến:'}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {topic.plannedInteractiveModels.map((m, i) => (
                          <span
                            key={i}
                            className="text-[11px] font-semibold px-2.5 py-1 rounded-md bg-sky-50 text-sky-800 border border-sky-200"
                          >
                            Mô hình: {m}
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Textbook Mappings */}
                    <div className="space-y-1.5 pt-2 border-t border-slate-100">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[11px] font-bold text-slate-500">
                          Đối chiếu sách Chuyên đề Vật lí {topic.grade}:
                        </span>
                        <span
                          className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${
                            isTopicImplemented
                              ? 'bg-sky-50 text-sky-700 border-sky-200'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                        >
                          {isTopicImplemented
                            ? 'CT: Tạm thời • SGK: Chờ xác minh trang'
                            : 'CT: Chờ rà soát • SGK: Chờ đối chiếu ấn bản'}
                        </span>
                      </div>
                      {displayedMappings.map(tm => (
                        <div
                          key={tm.textbookSeries}
                          className="text-[11px] bg-slate-50 rounded-lg px-2.5 py-1.5 border border-slate-200/70 flex items-center justify-between gap-2"
                        >
                          <span className="font-bold text-slate-700">
                            {getTextbookSeriesShortCode(tm.textbookSeries)}:
                          </span>
                          <span className="text-slate-600 truncate">{tm.lessonTitle}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Action Buttons & Related Verified Simulations */}
                  <div className="pt-3 border-t border-slate-100 space-y-2.5">
                    {isTopicImplemented && (
                      <button
                        onClick={() => setActiveSpecializedTopicId(topic.id)}
                        className="w-full py-2.5 px-4 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shadow-xs transition cursor-pointer"
                      >
                        <span>Mở chuyên đề tương tác ({topic.code})</span>
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    )}

                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-slate-600">
                        Mô phỏng nền tảng liên quan (Sẵn sàng chạy):
                      </span>
                      <button
                        onClick={() => setInspectedSpecializedTopic(topic)}
                        className="text-[11px] font-bold text-sky-600 hover:text-sky-700 cursor-pointer"
                      >
                        Chi tiết hồ sơ CĐ
                      </button>
                    </div>
                    {relatedExps.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {relatedExps.map(rel => (
                          <button
                            key={rel.id}
                            onClick={() => setActiveExperimentId(rel.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold transition cursor-pointer"
                          >
                            <span>Mở #{rel.number}: {rel.titleVi}</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        ))}
                      </div>
                    ) : (
                      <div className="text-[11px] text-slate-400 italic">
                        Sẽ phát triển mô phỏng chuyên biệt ở giai đoạn tiếp theo.
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* =====================================================================
           AREA 1 (CORE LAB) & AREA 3 (FREE EXPLORATION LAB) CONTENT
           ===================================================================== */
        <div className="space-y-6">
          {/* Free Exploration Parameter Comparison Panel (Shown prominently in Area 3) */}
          {selectedArea === 'free-exploration' && (
            <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-sky-600 text-white flex items-center justify-center shrink-0">
                    <FileSpreadsheet className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
                      Phòng Khám phá Tự do — Bảng Đối chiếu Đa cấu hình Thông số
                    </h2>
                    <p className="text-xs text-slate-600">
                      Chỉ hiển thị {CATALOG_INVENTORY_SUMMARY.implementedCount} thí nghiệm đã xác thực toán học 100%. Chọn bất kỳ mô phỏng nào bên dưới để tùy chỉnh thông số tự do và lưu kết quả vào bảng đối chiếu.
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
                      Tên cấu hình *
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
                          {run.independentParams}
                        </td>
                        <td className="py-2 px-3 font-mono text-[11px] font-bold text-emerald-700 tabular-nums">
                          {run.measuredResult}
                        </td>
                        <td className="py-2 px-3 text-slate-600">{run.scientificNote}</td>
                        <td className="py-2 px-3 text-right">
                          <button
                            onClick={() => setActiveExperimentId(run.experimentId)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-700 font-bold text-[11px] cursor-pointer"
                          >
                            <span>Chạy thử</span>
                            <ChevronRight className="w-3 h-3" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 7 Subject Category Quick Filter Cards */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-500 flex items-center gap-2">
                <Layers className="w-4 h-4 text-sky-600" />
                <span>7 Phân môn Vật lý thực nghiệm (Subject Categories)</span>
              </h2>
              {selectedSubject !== 'all' && (
                <button
                  onClick={() => setSelectedSubject('all')}
                  className="text-xs font-bold text-sky-600 hover:text-sky-700 cursor-pointer"
                >
                  Hiển thị tất cả phân môn
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {PHYSICS_SUBJECT_CATEGORIES.map(cat => {
                const isSelected = selectedSubject === cat.id;
                return (
                  <div
                    key={cat.id}
                    onClick={() =>
                      setSelectedSubject(prev => (prev === cat.id ? 'all' : cat.id))
                    }
                    className={`group rounded-2xl p-3.5 border transition cursor-pointer flex flex-col justify-between ${
                      isSelected
                        ? 'bg-slate-900 text-white border-slate-900 shadow-md'
                        : 'bg-white text-slate-800 border-slate-200 hover:border-sky-300 hover:shadow-xs'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <div
                          className="w-9 h-9 rounded-xl flex items-center justify-center text-white shadow-xs"
                          style={{ backgroundColor: cat.accentColor }}
                        >
                          {getSubjectIcon(cat.id, 'w-4 h-4')}
                        </div>
                        <span
                          className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${
                            isSelected
                              ? 'bg-white/15 text-white'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {cat.badgeText}
                        </span>
                      </div>

                      <h3 className="font-bold text-sm">
                        {cat.order}. {cat.titleVi}
                      </h3>
                      <div
                        className={`text-[11px] font-medium ${
                          isSelected ? 'text-slate-300' : 'text-slate-400'
                        }`}
                      >
                        {cat.titleEn}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Curriculum Knowledge Strands Overview Bar (when in Core Lab) */}
          {selectedArea === 'core' && (
            <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Mạch kiến thức cốt lõi GDPT 2018 ({availableStrandsForGrade.length} mạch)
                </span>
                {selectedStrand !== 'all' && (
                  <button
                    onClick={() => setSelectedStrand('all')}
                    className="text-xs font-bold text-sky-600 hover:text-sky-700 cursor-pointer"
                  >
                    Xem tất cả mạch kiến thức
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {availableStrandsForGrade.map(strand => {
                  const countImplemented = PHYSICS_EXPERIMENTS.filter(
                    e => e.knowledgeStrand === strand.id
                  ).length;
                  const countPlanned = ALL_CATALOG_EXPERIMENTS.filter(
                    e =>
                      e.knowledgeStrand === strand.id &&
                      e.implementationStatus === 'planned'
                  ).length;
                  const isActive = selectedStrand === strand.id;

                  return (
                    <button
                      key={strand.id}
                      onClick={() =>
                        setSelectedStrand(prev => (prev === strand.id ? 'all' : strand.id))
                      }
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer flex items-center gap-1.5 ${
                        isActive
                          ? 'bg-slate-900 text-white border-slate-900'
                          : countImplemented > 0
                          ? 'bg-emerald-50/60 text-slate-800 border-emerald-200 hover:bg-emerald-100/70'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      <span className="text-[10px] font-mono opacity-75">
                        K{strand.grade}.{strand.order}
                      </span>
                      <span>{strand.titleVi}</span>
                      <span
                        className={`text-[10px] px-1.5 py-0.2 rounded font-mono ${
                          isActive
                            ? 'bg-white/20 text-white'
                            : countImplemented > 0
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {countImplemented > 0 ? `${countImplemented} chạy` : `${countPlanned} quy hoạch`}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Experiment Cards List */}
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h2 className="text-base font-extrabold text-slate-900">
                {selectedArea === 'free-exploration'
                  ? `Danh sách Mô phỏng Khám phá Tự do (${filteredExperiments.length}/${CATALOG_INVENTORY_SUMMARY.implementedCount} thí nghiệm đã xác thực)`
                  : `Danh mục Thí nghiệm Vật lý (${filteredExperiments.length} mục phù hợp bộ lọc)`}
              </h2>
              <span className="text-xs text-slate-500">
                Dùng chung 1 thư viện mô phỏng cho cả 3 bộ SGK: Kết nối tri thức • Chân trời sáng tạo • Cánh Diều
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
                  const cat = PHYSICS_SUBJECT_CATEGORIES.find(c => c.id === exp.subjectId);
                  const strand = CURRICULUM_KNOWLEDGE_STRANDS.find(
                    s => s.id === exp.knowledgeStrand
                  );
                  const statusBadge = getStatusBadge(exp.implementationStatus);
                  const diffBadge = getDifficultyLabel(exp.difficulty);
                  const isImplemented = exp.implementationStatus === 'implemented';

                  const matchingTextbookMappings =
                    selectedTextbook === 'all'
                      ? exp.textbookMappings
                      : exp.textbookMappings.filter(
                          m => m.textbookSeries === selectedTextbook
                        );

                  return (
                    <div
                      key={exp.id}
                      className={`rounded-2xl border transition p-5 flex flex-col justify-between ${
                        isImplemented
                          ? 'bg-white border-slate-200 hover:border-sky-400 shadow-xs hover:shadow-md'
                          : 'bg-slate-50/90 border-slate-200/90 hover:border-slate-300'
                      }`}
                    >
                      <div className="space-y-2.5">
                        {/* Top Badges: Grade + Status */}
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <span className="px-2 py-0.5 rounded bg-slate-900 text-white text-[11px] font-bold">
                              Lớp {exp.grade}
                            </span>
                            {cat && (
                              <span
                                className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded text-white"
                                style={{ backgroundColor: cat.accentColor }}
                              >
                                {getSubjectIcon(exp.subjectId, 'w-3 h-3')}
                                <span>{cat.titleVi}</span>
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

                        <h3 className="font-bold text-slate-900 text-base leading-snug">
                          {exp.titleVi}
                        </h3>
                        <div className="text-xs font-medium text-slate-400">{exp.titleEn}</div>

                        <p className="text-xs text-slate-600 leading-relaxed">
                          {exp.shortDescription}
                        </p>

                        {/* Formula Preview Box */}
                        {exp.keyFormulas[0] && (
                          <div className="p-2.5 rounded-xl bg-slate-900 text-sky-300 font-mono text-xs font-bold flex items-center justify-between gap-2">
                            <span className="text-slate-400 font-sans text-[11px] truncate">
                              {exp.keyFormulas[0].label}:
                            </span>
                            <span className="shrink-0">{exp.keyFormulas[0].formula}</span>
                          </div>
                        )}

                        {/* Multi-Textbook Preview & Verification Badges */}
                        <div className="pt-1 space-y-1.5">
                          {matchingTextbookMappings[0] && (
                            <div className="flex flex-wrap items-center gap-1">
                              <span
                                className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${
                                  getCurriculumMappingBadge(
                                    matchingTextbookMappings[0].curriculumMappingStatus
                                  ).cls
                                }`}
                              >
                                {
                                  getCurriculumMappingBadge(
                                    matchingTextbookMappings[0].curriculumMappingStatus
                                  ).label
                                }
                              </span>
                              <span
                                className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${
                                  getTextbookRefBadge(
                                    matchingTextbookMappings[0].textbookReferenceStatus
                                  ).cls
                                }`}
                              >
                                {
                                  getTextbookRefBadge(
                                    matchingTextbookMappings[0].textbookReferenceStatus
                                  ).label
                                }
                              </span>
                            </div>
                          )}
                          {matchingTextbookMappings.slice(0, 3).map(tm => (
                            <div
                              key={tm.textbookSeries}
                              className="text-[11px] text-slate-600 bg-slate-100/80 px-2.5 py-1 rounded flex items-center justify-between gap-2"
                            >
                              <span className="font-bold text-slate-700 shrink-0">
                                {getTextbookSeriesShortCode(tm.textbookSeries)}:
                              </span>
                              <span className="truncate">{tm.lessonTitle}</span>
                            </div>
                          ))}
                        </div>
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
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold transition cursor-pointer"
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
                    Vật lý Lớp {inspectedPlannedExperiment.grade}
                  </span>
                  <span className="px-2.5 py-0.5 rounded bg-amber-100 text-amber-900 text-xs font-bold">
                    Hồ sơ quy hoạch Phase 0 (Planned — Chưa kích hoạt mô phỏng)
                  </span>
                </div>
                <h3 className="text-lg font-extrabold text-slate-900">
                  {inspectedPlannedExperiment.titleVi}
                </h3>
                <div className="text-xs text-slate-500">
                  {inspectedPlannedExperiment.titleEn} • Mã: {inspectedPlannedExperiment.id}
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
              {inspectedPlannedExperiment.description}
            </p>

            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-900">
                1. Yêu cầu cần đạt (Chương trình GDPT 2018):
              </div>
              <ul className="space-y-1 text-xs text-slate-700">
                {inspectedPlannedExperiment.learningObjectives.map((o, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-sky-600 shrink-0 mt-0.5" />
                    <span>{o}</span>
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
                      <span className="font-bold text-slate-800">{f.label}: </span>
                      <span className="text-slate-600">{f.meaning}</span>
                    </div>
                    <span className="px-2.5 py-1 rounded bg-slate-900 text-sky-300 font-mono font-bold shrink-0">
                      {f.formula}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="p-2.5 rounded-xl bg-sky-50 border border-sky-200 text-xs">
                <div className="font-bold text-sky-900 mb-1">Biến độc lập:</div>
                {inspectedPlannedExperiment.variables.independent.map((v, i) => (
                  <div key={i} className="text-slate-700">• {v}</div>
                ))}
              </div>
              <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs">
                <div className="font-bold text-emerald-900 mb-1">Biến phụ thuộc:</div>
                {inspectedPlannedExperiment.variables.dependent.map((v, i) => (
                  <div key={i} className="text-slate-700">• {v}</div>
                ))}
              </div>
              <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs">
                <div className="font-bold text-amber-900 mb-1">Biến kiểm soát:</div>
                {inspectedPlannedExperiment.variables.controlled.map((v, i) => (
                  <div key={i} className="text-slate-700">• {v}</div>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-bold text-slate-900">
                3. Đối chiếu 3 bộ sách giáo khoa (Tách biệt trạng thái Chương trình & Tham chiếu SGK):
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
                <span>Sẽ được lập trình mô phỏng ở Phase {inspectedPlannedExperiment.grade - 9}.</span>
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
                    {inspectedSpecializedTopic.code} • Vật lý Lớp {inspectedSpecializedTopic.grade}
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
              {inspectedSpecializedTopic.summary}
            </p>

            <div className="space-y-1.5">
              <div className="text-xs font-bold text-slate-900">
                Dự án học tập & Nhiệm vụ thực hành dự kiến:
              </div>
              <ul className="space-y-1 text-xs text-slate-700">
                {inspectedSpecializedTopic.plannedLearningProjects.map((p, idx) => (
                  <li key={idx}>• {p}</li>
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
