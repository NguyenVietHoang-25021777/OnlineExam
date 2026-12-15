import React from 'react';
import { BookMarked, Check } from 'lucide-react';
import type { Topic } from '../../types';

interface ChapterFilterBarProps {
  chapters: Topic[];
  value: string;
  onChange: (nextChapterId: string) => void;
  chapterCounts?: Record<string, number>;
  totalCount?: number;
  label?: string;
  allLabel?: string;
  className?: string;
}

export const ChapterFilterBar: React.FC<ChapterFilterBarProps> = ({
  chapters,
  value,
  onChange,
  chapterCounts,
  totalCount,
  label = 'Chương học:',
  allLabel = 'Tất cả chương',
  className = '',
}) => {
  if (chapters.length === 0) return null;

  return (
    <div
      role="group"
      aria-label="Lọc theo chương học"
      className={`flex flex-wrap items-center gap-2 ${className}`.trim()}
    >
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 whitespace-nowrap shrink-0 mr-0.5">
        <BookMarked className="w-3.5 h-3.5 text-teal-600 shrink-0" />
        <span>{label}</span>
      </span>

      <button
        type="button"
        aria-pressed={value === 'all'}
        onClick={() => onChange('all')}
        className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-500/40 ${
          value === 'all'
            ? 'bg-slate-900 border-slate-900 text-white shadow-xs'
            : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100 hover:border-slate-300'
        }`}
      >
        {value === 'all' && <Check className="w-3.5 h-3.5 shrink-0" />}
        <span>{allLabel}</span>
        {typeof totalCount === 'number' && (
          <span
            className={`text-[11px] font-bold tabular-nums ${
              value === 'all' ? 'text-slate-300' : 'text-slate-400'
            }`}
          >
            ({totalCount})
          </span>
        )}
      </button>

      {chapters.map(chapter => {
        const isSelected = value === chapter.id;
        const count = chapterCounts ? chapterCounts[chapter.id] : undefined;
        return (
          <button
            key={chapter.id}
            type="button"
            aria-pressed={isSelected}
            onClick={() => onChange(chapter.id)}
            title={chapter.name}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 max-w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40 ${
              isSelected
                ? 'bg-teal-600 border-teal-600 text-white shadow-xs'
                : 'bg-white border-slate-200 text-slate-700 hover:border-teal-300 hover:bg-teal-50/60 hover:text-teal-900'
            }`}
          >
            {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
            <span className="truncate">{chapter.name}</span>
            {typeof count === 'number' && (
              <span
                className={`text-[11px] font-bold tabular-nums shrink-0 ${
                  isSelected ? 'text-teal-100' : 'text-slate-400'
                }`}
              >
                ({count})
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};
