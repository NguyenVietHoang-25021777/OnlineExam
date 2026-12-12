import React from 'react';
import { BookOpen, Check, GraduationCap, LayoutGrid } from 'lucide-react';
import type { PracticeCategory } from '../../types';

export type PracticeCategoryFilterValue = 'all' | PracticeCategory;

export interface PracticeCategoryCounts {
  all: number;
  classroom_topic: number;
  thptqg: number;
}

interface PracticeCategoryFilterBarProps {
  value: PracticeCategoryFilterValue;
  onChange: (next: PracticeCategoryFilterValue) => void;
  counts: PracticeCategoryCounts;
  allLabel?: string;
  classroomLabel?: string;
  classroomHint?: string;
  thptqgLabel?: string;
  thptqgHint?: string;
}

export const PracticeCategoryFilterBar: React.FC<PracticeCategoryFilterBarProps> = ({
  value,
  onChange,
  counts,
  allLabel = 'Tất cả phân loại',
  classroomLabel = 'Đề ôn tập trên lớp',
  classroomHint = 'Theo chương & chuyên đề bài học',
  thptqgLabel = 'Đề thi THPTQG',
  thptqgHint = 'Đề thi thử & luyện đề tổng hợp',
}) => {
  return (
    <div
      role="group"
      aria-label="Phân loại đề ôn tập trên lớp và đề thi THPTQG"
      className="grid grid-cols-1 md:grid-cols-[auto_1fr_1fr] gap-2.5"
    >
      {/* Compact "All" selector */}
      <button
        type="button"
        aria-pressed={value === 'all'}
        onClick={() => onChange('all')}
        className={`flex items-center justify-between md:justify-center gap-2.5 px-4 py-3 rounded-xl border text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-500/40 whitespace-nowrap shrink-0 ${
          value === 'all'
            ? 'bg-slate-900 border-slate-900 text-white shadow-xs'
            : 'bg-slate-50/80 border-slate-200 text-slate-700 hover:bg-slate-100 hover:border-slate-300'
        }`}
      >
        <div className="flex items-center gap-2">
          <LayoutGrid
            className={`w-4 h-4 shrink-0 ${
              value === 'all' ? 'text-slate-200' : 'text-slate-500'
            }`}
          />
          <span className="text-xs font-bold">{allLabel}</span>
        </div>
        <span
          className={`text-xs font-bold tabular-nums ${
            value === 'all' ? 'text-slate-300' : 'text-slate-500'
          }`}
        >
          {counts.all}
        </span>
      </button>

      {/* Classroom Topic Option */}
      <button
        type="button"
        aria-pressed={value === 'classroom_topic'}
        onClick={() => onChange('classroom_topic')}
        className={`flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl border text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40 ${
          value === 'classroom_topic'
            ? 'bg-teal-50/90 border-teal-500 text-teal-950 shadow-xs ring-1 ring-teal-500/20'
            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-slate-300'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
              value === 'classroom_topic'
                ? 'bg-teal-600 text-white'
                : 'bg-teal-50 text-teal-700 border border-teal-200/70'
            }`}
          >
            <BookOpen className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-xs sm:text-sm font-bold truncate">{classroomLabel}</span>
              {value === 'classroom_topic' && (
                <Check className="w-3.5 h-3.5 text-teal-700 shrink-0" />
              )}
            </div>
            <p
              className={`text-[11px] truncate ${
                value === 'classroom_topic' ? 'text-teal-800/80' : 'text-slate-500'
              }`}
            >
              {classroomHint}
            </p>
          </div>
        </div>
        <span
          className={`text-sm font-bold tabular-nums shrink-0 ${
            value === 'classroom_topic' ? 'text-teal-800' : 'text-slate-500'
          }`}
        >
          {counts.classroom_topic}
        </span>
      </button>

      {/* THPTQG Option */}
      <button
        type="button"
        aria-pressed={value === 'thptqg'}
        onClick={() => onChange('thptqg')}
        className={`flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl border text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-500/40 ${
          value === 'thptqg'
            ? 'bg-purple-50/90 border-purple-500 text-purple-950 shadow-xs ring-1 ring-purple-500/20'
            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-slate-300'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
              value === 'thptqg'
                ? 'bg-purple-600 text-white'
                : 'bg-purple-50 text-purple-700 border border-purple-200/70'
            }`}
          >
            <GraduationCap className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-xs sm:text-sm font-bold truncate">{thptqgLabel}</span>
              {value === 'thptqg' && (
                <Check className="w-3.5 h-3.5 text-purple-700 shrink-0" />
              )}
            </div>
            <p
              className={`text-[11px] truncate ${
                value === 'thptqg' ? 'text-purple-800/80' : 'text-slate-500'
              }`}
            >
              {thptqgHint}
            </p>
          </div>
        </div>
        <span
          className={`text-sm font-bold tabular-nums shrink-0 ${
            value === 'thptqg' ? 'text-purple-800' : 'text-slate-500'
          }`}
        >
          {counts.thptqg}
        </span>
      </button>
    </div>
  );
};
