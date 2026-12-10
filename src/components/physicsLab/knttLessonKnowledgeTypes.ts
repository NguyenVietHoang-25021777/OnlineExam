/**
 * SmartExam — Physics Lesson Core Concepts & Formula Types
 * Aligned with the GDPT 2018 KNTT lesson structure in knttCurriculumData.ts
 */

export interface KNTTFormulaItem {
  name: string;
  latex: string;
  variables: string;
  unit?: string;
  note?: string;
}

export interface KNTTLessonKnowledge {
  lessonId: string;
  coreConcepts: readonly string[];
  importantFormulas: readonly KNTTFormulaItem[];
  keyNotes?: readonly string[];
}
