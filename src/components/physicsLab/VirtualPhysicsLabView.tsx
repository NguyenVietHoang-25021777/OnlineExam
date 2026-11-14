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
  Sparkles,
  CheckCircle2,
  ChevronRight,
  Layers,
} from 'lucide-react';
import {
  PHYSICS_SUBJECT_CATEGORIES,
  PHYSICS_EXPERIMENTS,
  PhysicsSubjectId,
  PhysicsExperimentId,
  PhysicsExperimentMeta,
} from './physicsCatalog';
import { MechanicsSimulations } from './MechanicsSimulations';
import { WavesSimulations } from './WavesSimulations';
import { ElectricFieldSimulations } from './ElectricFieldSimulations';
import { CircuitLabSimulation } from './CircuitLabSimulation';
import { ThermalSimulations } from './ThermalSimulations';
import { IdealGasSimulations } from './IdealGasSimulations';
import { MagnetismSimulations } from './MagnetismSimulations';

export const VirtualPhysicsLabView: React.FC = () => {
  const [selectedSubject, setSelectedSubject] = useState<PhysicsSubjectId | 'all'>('all');
  const [activeExperimentId, setActiveExperimentId] = useState<PhysicsExperimentId | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');

  const activeExperiment: PhysicsExperimentMeta | undefined = useMemo(
    () => PHYSICS_EXPERIMENTS.find(e => e.id === activeExperimentId),
    [activeExperimentId]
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

  const filteredExperiments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return PHYSICS_EXPERIMENTS.filter(exp => {
      const matchesSubject =
        selectedSubject === 'all' || exp.subjectId === selectedSubject;
      if (!matchesSubject) return false;
      if (!q) return true;
      return (
        exp.titleVi.toLowerCase().includes(q) ||
        exp.titleEn.toLowerCase().includes(q) ||
        exp.shortDescription.toLowerCase().includes(q) ||
        exp.tags.some(t => t.toLowerCase().includes(q))
      );
    });
  }, [selectedSubject, searchQuery]);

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

  const renderActiveSimulation = (exp: PhysicsExperimentMeta) => {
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
  // VIEW 1: ACTIVE EXPERIMENT SIMULATION WORKSPACE
  // =========================================================================
  if (activeExperiment) {
    const siblingExperiments = PHYSICS_EXPERIMENTS.filter(
      e => e.subjectId === activeExperiment.subjectId
    );

    return (
      <div className="space-y-6">
        {/* Top Workspace Header & Breadcrumb */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-500">
              <button
                onClick={() => setActiveExperimentId(null)}
                className="inline-flex items-center gap-1.5 text-sky-600 hover:text-sky-700 font-bold cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Danh mục Phòng thí nghiệm</span>
              </button>
              <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
              <span className="text-slate-700 font-bold">
                {activeSubjectMeta?.titleVi} ({activeSubjectMeta?.titleEn})
              </span>
              <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
              <span className="text-slate-900 font-semibold">
                Thí nghiệm #{activeExperiment.number}
              </span>
            </div>

            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
              {activeExperiment.number}. {activeExperiment.titleVi}
              <span className="text-sm font-medium text-slate-400 ml-2">
                ({activeExperiment.titleEn})
              </span>
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 max-w-4xl">
              {activeExperiment.shortDescription}
            </p>
          </div>

          {/* Sibling Experiment Switcher */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
            <select
              value={activeExperiment.id}
              onChange={e => setActiveExperimentId(e.target.value as PhysicsExperimentId)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-800 cursor-pointer"
            >
              {PHYSICS_EXPERIMENTS.map(item => (
                <option key={item.id} value={item.id}>
                  #{item.number}. {item.titleVi}
                </option>
              ))}
            </select>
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

        {/* Interactive Simulation Canvas + Controls + Real-Time Graphs */}
        {renderActiveSimulation(activeExperiment)}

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
      </div>
    );
  }

  // =========================================================================
  // VIEW 2: MAIN LABORATORY DASHBOARD & CATEGORY BROWSER
  // =========================================================================
  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-sky-950 rounded-3xl p-6 sm:p-8 text-white shadow-lg border border-slate-800">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2.5 max-w-3xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-sky-500/20 border border-sky-400/30 text-sky-300 text-xs font-bold">
              <Atom className="w-4 h-4" />
              <span>VIRTUAL PHYSICS LABORATORY • PHÒNG THÍ NGHIỆM VẬT LÝ ẢO</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Phòng thí nghiệm Vật lý Tương tác SmartExam
            </h1>
            <p className="text-slate-300 text-xs sm:text-sm leading-relaxed">
              Khám phá 7 chuyên đề Vật lý cốt lõi với 20 mô phỏng tương tác thời gian thực: điều chỉnh thông số đầu vào, quan sát hệ vectơ lực — điện — từ trường, đo đạc mạch điện DC và phân tích đồ thị động học chuẩn xác theo hệ đơn vị SI.
            </p>
          </div>

          {/* Search Input */}
          <div className="w-full lg:w-80 shrink-0">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Tìm thí nghiệm (VD: ném xiên, giao thoa, Ohm...)"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-950/80 border border-slate-700 text-xs sm:text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-sky-400"
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-400 mt-2 px-1">
              <span>7 Chuyên đề Vật lý</span>
              <span>•</span>
              <span>20 Thí nghiệm tương tác</span>
              <span>•</span>
              <span>Chuẩn SI</span>
            </div>
          </div>
        </div>
      </div>

      {/* 7 Subject Category Cards */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 flex items-center gap-2">
            <Layers className="w-4 h-4 text-sky-600" />
            <span>7 Chuyên đề Vật lý chính (Subject Categories)</span>
          </h2>
          {selectedSubject !== 'all' && (
            <button
              onClick={() => setSelectedSubject('all')}
              className="text-xs font-bold text-sky-600 hover:text-sky-700 cursor-pointer"
            >
              Hiển thị tất cả 20 thí nghiệm
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {PHYSICS_SUBJECT_CATEGORIES.map(cat => {
            const isSelected = selectedSubject === cat.id;
            return (
              <div
                key={cat.id}
                onClick={() =>
                  setSelectedSubject(prev => (prev === cat.id ? 'all' : cat.id))
                }
                className={`group rounded-2xl p-4 border transition cursor-pointer flex flex-col justify-between ${
                  isSelected
                    ? 'bg-slate-900 text-white border-slate-900 shadow-md'
                    : 'bg-white text-slate-800 border-slate-200 hover:border-sky-300 hover:shadow-sm'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-xs"
                      style={{ backgroundColor: cat.accentColor }}
                    >
                      {getSubjectIcon(cat.id, 'w-5 h-5')}
                    </div>
                    <span
                      className={`text-[11px] font-bold px-2.5 py-0.5 rounded-md ${
                        isSelected
                          ? 'bg-white/15 text-white'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {cat.badgeText}
                    </span>
                  </div>

                  <h3 className="font-bold text-sm sm:text-base">
                    {cat.order}. {cat.titleVi}
                  </h3>
                  <div
                    className={`text-[11px] font-medium mb-1.5 ${
                      isSelected ? 'text-slate-300' : 'text-slate-400'
                    }`}
                  >
                    {cat.titleEn}
                  </div>
                  <p
                    className={`text-xs line-clamp-2 leading-relaxed ${
                      isSelected ? 'text-slate-300' : 'text-slate-600'
                    }`}
                  >
                    {cat.description}
                  </p>
                </div>

                <div className="mt-3 pt-2.5 border-t border-slate-200/20 flex items-center justify-between text-xs font-bold">
                  <span style={{ color: isSelected ? '#38bdf8' : cat.accentColor }}>
                    {isSelected ? 'Đang lọc chuyên đề này' : 'Xem các thí nghiệm'}
                  </span>
                  <ChevronRight className="w-4 h-4" />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Experiment Cards List */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-extrabold text-slate-900">
            {selectedSubject === 'all'
              ? `Danh sách toàn bộ Thí nghiệm Vật lý (${filteredExperiments.length}/20)`
              : `Chuyên đề: ${activeSubjectMeta?.titleVi} (${filteredExperiments.length} thí nghiệm)`}
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredExperiments.map(exp => {
            const cat = PHYSICS_SUBJECT_CATEGORIES.find(c => c.id === exp.subjectId);
            return (
              <div
                key={exp.id}
                className="bg-white rounded-2xl border border-slate-200 hover:border-sky-400 shadow-xs hover:shadow-md transition p-5 flex flex-col justify-between"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-0.5 rounded-md text-white"
                      style={{ backgroundColor: cat?.accentColor || '#0284c7' }}
                    >
                      {getSubjectIcon(exp.subjectId, 'w-3.5 h-3.5')}
                      <span>{cat?.titleVi}</span>
                    </span>
                    <span className="text-xs font-mono font-bold text-slate-400">
                      Thí nghiệm #{exp.number}
                    </span>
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
                    <div className="p-2.5 rounded-xl bg-slate-900 text-sky-300 font-mono text-xs font-bold flex items-center justify-between">
                      <span className="text-slate-400 font-sans text-[11px]">
                        {exp.keyFormulas[0].label}:
                      </span>
                      <span>{exp.keyFormulas[0].formula}</span>
                    </div>
                  )}
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                  <div className="flex flex-wrap gap-1">
                    {exp.tags.slice(0, 2).map((tg, i) => (
                      <span
                        key={i}
                        className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-600"
                      >
                        {tg}
                      </span>
                    ))}
                  </div>

                  <button
                    onClick={() => setActiveExperimentId(exp.id)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold transition shadow-xs cursor-pointer"
                  >
                    <span>Mở thí nghiệm</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
