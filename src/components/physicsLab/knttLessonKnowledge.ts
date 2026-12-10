import { KNTT_G10_LESSON_KNOWLEDGE } from './knttLessonKnowledgeG10';
import { KNTT_G11_LESSON_KNOWLEDGE } from './knttLessonKnowledgeG11';
import { KNTT_G12_LESSON_KNOWLEDGE } from './knttLessonKnowledgeG12';
import type { KNTTFormulaItem, KNTTLessonKnowledge } from './knttLessonKnowledgeTypes';

export type { KNTTFormulaItem, KNTTLessonKnowledge };

export const ALL_KNTT_LESSON_KNOWLEDGE: readonly KNTTLessonKnowledge[] = [
  ...KNTT_G10_LESSON_KNOWLEDGE,
  ...KNTT_G11_LESSON_KNOWLEDGE,
  ...KNTT_G12_LESSON_KNOWLEDGE,
];

export const KNTT_LESSON_KNOWLEDGE_MAP: Readonly<Record<string, KNTTLessonKnowledge>> =
  ALL_KNTT_LESSON_KNOWLEDGE.reduce<Record<string, KNTTLessonKnowledge>>((acc, item) => {
    acc[item.lessonId] = item;
    return acc;
  }, {});

export function getKNTTLessonKnowledge(lessonId: string | null | undefined): KNTTLessonKnowledge | undefined {
  if (!lessonId) return undefined;
  return KNTT_LESSON_KNOWLEDGE_MAP[lessonId];
}

export function getKNTTFormulaCount(lessonId: string): number {
  return KNTT_LESSON_KNOWLEDGE_MAP[lessonId]?.importantFormulas.length ?? 0;
}

export function matchesLessonKnowledgeQuery(lessonId: string, normalizedQuery: string): boolean {
  if (!normalizedQuery) return false;
  const knowledge = KNTT_LESSON_KNOWLEDGE_MAP[lessonId];
  if (!knowledge) return false;

  if (knowledge.coreConcepts.some(c => c.toLowerCase().includes(normalizedQuery))) {
    return true;
  }
  if (
    knowledge.importantFormulas.some(
      f =>
        f.name.toLowerCase().includes(normalizedQuery) ||
        f.variables.toLowerCase().includes(normalizedQuery) ||
        f.latex.toLowerCase().includes(normalizedQuery) ||
        (f.note ?? '').toLowerCase().includes(normalizedQuery)
    )
  ) {
    return true;
  }
  if ((knowledge.keyNotes ?? []).some(n => n.toLowerCase().includes(normalizedQuery))) {
    return true;
  }
  return false;
}
