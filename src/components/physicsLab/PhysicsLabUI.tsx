import React, { useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { MathRenderer } from '../common/MathRenderer';

// ============================================================================
// SHARED MINIMALIST PHYSICS LAB DESIGN SYSTEM
// ============================================================================

export interface LabTabItem<T extends string = string> {
  id: T;
  label: string;
  icon?: React.ReactNode;
  badge?: string | number;
}

export interface LabCompactHeaderProps {
  title: string;
  description?: string;
  breadcrumb?: React.ReactNode;
  onBack?: () => void;
  backLabel?: string;
  rightAction?: React.ReactNode;
}

export const LabCompactHeader: React.FC<LabCompactHeaderProps> = ({
  title,
  description,
  breadcrumb,
  onBack,
  backLabel = 'Quay lại',
  rightAction,
}) => {
  return (
    <div className="bg-white rounded-xl border border-slate-200 px-4 py-3.5 sm:px-5 sm:py-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="min-w-0 space-y-1">
          {(onBack || breadcrumb) && (
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
              {onBack && (
                <button
                  type="button"
                  onClick={onBack}
                  className="inline-flex items-center gap-1 text-sky-700 hover:text-sky-800 font-semibold cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>{backLabel}</span>
                </button>
              )}
              {onBack && breadcrumb && <ChevronRight className="w-3.5 h-3.5 text-slate-300" />}
              {breadcrumb}
            </div>
          )}
          <h2 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight leading-snug">
            {title}
          </h2>
          {description && (
            <p className="text-xs text-slate-600 line-clamp-2 max-w-3xl leading-relaxed">
              <MathRenderer content={description} />
            </p>
          )}
        </div>
        {rightAction && <div className="shrink-0 flex items-center gap-2">{rightAction}</div>}
      </div>
    </div>
  );
};

export function LabSegmentedTabs<T extends string>({
  tabs,
  activeTab,
  onChange,
  className = '',
}: {
  tabs: LabTabItem<T>[];
  activeTab: T;
  onChange: (id: T) => void;
  className?: string;
}) {
  return (
    <div
      role="tablist"
      className={`inline-flex flex-wrap sm:flex-nowrap w-full sm:w-auto items-center gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200/80 ${className}`}
    >
      {tabs.map(tab => {
        const isActive = tab.id === activeTab;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(tab.id)}
            className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
              isActive
                ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/60 border border-transparent'
            }`}
          >
            {tab.icon && <span className="shrink-0">{tab.icon}</span>}
            <span>{tab.label}</span>
            {tab.badge !== undefined && (
              <span
                className={`text-[10px] font-mono px-1.5 py-0.2 rounded-md ${
                  isActive ? 'bg-sky-50 text-sky-700' : 'bg-slate-200/80 text-slate-600'
                }`}
              >
                {tab.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export interface LabCollapsibleSectionProps {
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  badge?: string | number;
  defaultOpen?: boolean;
  children: React.ReactNode;
  className?: string;
}

export const LabCollapsibleSection: React.FC<LabCollapsibleSectionProps> = ({
  title,
  subtitle,
  icon,
  badge,
  defaultOpen = false,
  children,
  className = '',
}) => {
  const [isOpen, setIsOpen] = useState<boolean>(defaultOpen);

  return (
    <div className={`bg-white rounded-xl border border-slate-200 overflow-hidden ${className}`}>
      <button
        type="button"
        onClick={() => setIsOpen(prev => !prev)}
        aria-expanded={isOpen}
        className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50/80 transition cursor-pointer"
      >
        <div className="flex items-center gap-2 min-w-0">
          {icon && <span className="text-slate-500 shrink-0">{icon}</span>}
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-xs sm:text-sm font-semibold text-slate-900 truncate">
                {title}
              </span>
              {badge !== undefined && (
                <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200 shrink-0">
                  {badge}
                </span>
              )}
            </div>
            {subtitle && !isOpen && (
              <p className="text-[11px] text-slate-500 truncate mt-0.5">{subtitle}</p>
            )}
          </div>
        </div>
        <ChevronDown
          className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-150 ${
            isOpen ? 'rotate-180 text-slate-700' : ''
          }`}
        />
      </button>
      {isOpen && (
        <div className="px-4 pb-4 pt-3 border-t border-slate-100 space-y-3">{children}</div>
      )}
    </div>
  );
};

export interface LabMetricCardProps {
  label: React.ReactNode;
  value: string;
  sublabel?: React.ReactNode;
  accent?: 'slate' | 'sky' | 'emerald' | 'amber' | 'rose';
}

const ACCENT_MAP: Record<NonNullable<LabMetricCardProps['accent']>, string> = {
  slate: 'bg-slate-50/70 border-slate-200 text-slate-900',
  sky: 'bg-sky-50/50 border-sky-200/80 text-sky-950',
  emerald: 'bg-emerald-50/50 border-emerald-200/80 text-emerald-950',
  amber: 'bg-amber-50/50 border-amber-200/80 text-amber-950',
  rose: 'bg-rose-50/50 border-rose-200/80 text-rose-950',
};

export const LabMetricCard: React.FC<LabMetricCardProps> = ({
  label,
  value,
  sublabel,
  accent = 'slate',
}) => {
  return (
    <div className={`rounded-xl border px-3.5 py-2.5 ${ACCENT_MAP[accent]}`}>
      <div className="text-[11px] font-medium text-slate-600 leading-snug">{label}</div>
      <div className="text-base sm:text-lg font-bold font-mono tabular-nums mt-0.5">{value}</div>
      {sublabel && <div className="text-[11px] text-slate-500 mt-0.5 leading-snug">{sublabel}</div>}
    </div>
  );
};

export interface LabStepItem {
  stepNumber: number;
  titleVi: string;
  contentVi: string;
  formulaLatex?: string;
}

export const LabStepAccordionList: React.FC<{
  steps: LabStepItem[];
  defaultOpenStep?: number;
}> = ({ steps, defaultOpenStep = 1 }) => {
  const [openSteps, setOpenSteps] = useState<Record<number, boolean>>({
    [defaultOpenStep]: true,
  });

  const allExpanded = steps.length > 0 && steps.every(s => openSteps[s.stepNumber]);

  const toggleStep = (num: number) => {
    setOpenSteps(prev => ({ ...prev, [num]: !prev[num] }));
  };

  const expandAll = () => {
    const next: Record<number, boolean> = {};
    steps.forEach(s => {
      next[s.stepNumber] = true;
    });
    setOpenSteps(next);
  };

  const collapseAll = () => {
    setOpenSteps({ [defaultOpenStep]: true });
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-slate-500">
          Nhấn vào từng bước để xem chi tiết ({steps.length} bước)
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={allExpanded ? collapseAll : expandAll}
            className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
          >
            {allExpanded ? 'Thu gọn về Bước 1' : `Mở tất cả ${steps.length} bước`}
          </button>
        </div>
      </div>

      <div className="space-y-2">
        {steps.map(st => {
          const isOpen = Boolean(openSteps[st.stepNumber]);
          return (
            <div
              key={st.stepNumber}
              className="rounded-xl border border-slate-200 bg-white overflow-hidden"
            >
              <button
                type="button"
                onClick={() => toggleStep(st.stepNumber)}
                aria-expanded={isOpen}
                className="w-full px-3.5 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 transition cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-6 h-6 rounded-full text-xs font-mono font-bold flex items-center justify-center shrink-0 ${
                      isOpen
                        ? 'bg-sky-600 text-white'
                        : 'bg-slate-100 text-slate-600 border border-slate-200'
                    }`}
                  >
                    {st.stepNumber}
                  </span>
                  <span className="text-xs sm:text-sm font-semibold text-slate-900 truncate">
                    {st.titleVi}
                  </span>
                </div>
                <ChevronDown
                  className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                    isOpen ? 'rotate-180 text-slate-700' : ''
                  }`}
                />
              </button>
              {isOpen && (
                <div className="px-4 pb-3.5 pt-2.5 border-t border-slate-100 bg-slate-50/40 space-y-2">
                  <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                    <MathRenderer content={st.contentVi} />
                  </p>
                  {st.formulaLatex && (
                    <div className="p-2.5 rounded-lg bg-white border border-slate-200 text-xs overflow-x-auto">
                      <MathRenderer content={`$$${st.formulaLatex}$$`} block />
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export interface LabQuestionStepperProps {
  total: number;
  currentIndex: number;
  onChangeIndex: (index: number) => void;
  statusMap?: Record<number, 'correct' | 'incorrect' | 'answered' | undefined>;
}

export const LabQuestionStepper: React.FC<LabQuestionStepperProps> = ({
  total,
  currentIndex,
  onChangeIndex,
  statusMap = {},
}) => {
  if (total <= 1) return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
      <div className="flex flex-wrap items-center gap-1.5">
        {Array.from({ length: total }, (_, idx) => {
          const isCurrent = idx === currentIndex;
          const st = statusMap[idx];
          let cls = 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200';
          if (isCurrent) {
            cls = 'bg-slate-900 text-white border-slate-900';
          } else if (st === 'correct') {
            cls = 'bg-emerald-50 text-emerald-700 border-emerald-300';
          } else if (st === 'incorrect') {
            cls = 'bg-rose-50 text-rose-700 border-rose-300';
          } else if (st === 'answered') {
            cls = 'bg-sky-50 text-sky-700 border-sky-300';
          }
          return (
            <button
              key={idx}
              type="button"
              onClick={() => onChangeIndex(idx)}
              className={`min-w-8 h-8 px-2 rounded-lg border text-xs font-mono font-bold transition cursor-pointer inline-flex items-center justify-center gap-1 ${cls}`}
            >
              <span>Câu {idx + 1}</span>
              {!isCurrent && st === 'correct' && <CheckCircle2 className="w-3 h-3" />}
              {!isCurrent && st === 'incorrect' && <XCircle className="w-3 h-3" />}
            </button>
          );
        })}
      </div>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onChangeIndex(Math.max(0, currentIndex - 1))}
          disabled={currentIndex === 0}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 text-xs font-semibold text-slate-700 cursor-pointer"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          <span>Trước</span>
        </button>
        <span className="text-xs font-mono text-slate-500 px-1">
          {currentIndex + 1}/{total}
        </span>
        <button
          type="button"
          onClick={() => onChangeIndex(Math.min(total - 1, currentIndex + 1))}
          disabled={currentIndex >= total - 1}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 text-xs font-semibold text-slate-700 cursor-pointer"
        >
          <span>Sau</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
