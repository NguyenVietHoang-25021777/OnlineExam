import React, { useState } from 'react';
import { Layers, FileText, Sparkles } from 'lucide-react';
import {
  Examination,
  Subject,
  Topic,
  Skill,
  ClassRoom,
  Question,
  ExamGeneratorCriteria,
  Student
} from '../../types';
import { ExamManagement } from '../exams/ExamManagement';
import { HomeworkManagement } from '../homework/HomeworkManagement';

interface AssignmentsExamsViewProps {
  teacherId: string;
  examinations: Examination[];
  subjects: Subject[];
  topics: Topic[];
  skills: Skill[];
  classes: ClassRoom[];
  students: Student[];
  bankQuestions: Question[];
  onCreateExam: (data: any) => Promise<void>;
  onUpdateExam: (id: string, updates: any) => Promise<void>;
  onDeleteExam: (id: string) => Promise<void>;
  onDuplicateExam: (original: Examination) => Promise<void>;
  onGenerateExam: (criteria: ExamGeneratorCriteria) => Promise<void>;
  onSeedSampleData: () => Promise<void>;
  onStartDocToExamReview?: (data: any) => void;
  isGenerating?: boolean;
  isSeeding?: boolean;
  showToast: (msg: string, type?: 'success' | 'error') => void;
  defaultSubTab?: 'exams' | 'homework';
}

export const AssignmentsExamsView: React.FC<AssignmentsExamsViewProps> = ({
  teacherId,
  examinations,
  subjects,
  topics,
  skills,
  classes,
  students,
  bankQuestions,
  onCreateExam,
  onUpdateExam,
  onDeleteExam,
  onDuplicateExam,
  onGenerateExam,
  onSeedSampleData,
  onStartDocToExamReview,
  isGenerating,
  isSeeding,
  showToast,
  defaultSubTab = 'exams'
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'exams' | 'homework'>(defaultSubTab);

  return (
    <div className="space-y-6">
      {/* Subtab Switcher */}
      <div className="bg-white p-1.5 rounded-2xl border border-slate-200/80 shadow-xs inline-flex gap-1.5">
        <button
          onClick={() => setActiveSubTab('exams')}
          className={`px-5 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all ${
            activeSubTab === 'exams'
              ? 'bg-indigo-600 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>Kỳ Thi & Đề Kiểm Tra ({examinations.length})</span>
        </button>

        <button
          onClick={() => setActiveSubTab('homework')}
          className={`px-5 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all ${
            activeSubTab === 'homework'
              ? 'bg-indigo-600 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>Bài Tập Về Nhà</span>
        </button>
      </div>

      {/* Render Active View */}
      {activeSubTab === 'exams' ? (
        <ExamManagement
          teacherId={teacherId}
          examinations={examinations}
          subjects={subjects}
          topics={topics}
          skills={skills}
          classes={classes}
          students={students}
          bankQuestions={bankQuestions}
          onCreateExam={onCreateExam}
          onUpdateExam={onUpdateExam}
          onDeleteExam={onDeleteExam}
          onDuplicateExam={onDuplicateExam}
          onGenerateExam={onGenerateExam}
          onSeedSampleData={onSeedSampleData}
          onStartDocToExamReview={onStartDocToExamReview}
          isGenerating={isGenerating}
          isSeeding={isSeeding}
          showToast={showToast}
        />
      ) : (
        <HomeworkManagement
          teacherId={teacherId}
          classes={classes}
          subjects={subjects}
          students={students}
          showToast={showToast}
        />
      )}
    </div>
  );
};
