import type { InkStroke } from '../types/correction.js';

export interface QuestionHistoryStatus {
  canUndo: boolean;
  canRedo: boolean;
  undoCount: number;
  redoCount: number;
}

interface QuestionHistoryStack {
  undoStack: InkStroke[][];
  redoStack: InkStroke[][];
}

/**
 * Isolated per-question undo/redo history manager.
 *
 * Guarantees:
 * - Each `questionKey` maintains a completely independent undo/redo stack.
 * - Switching questions never mixes operation histories.
 * - Bounded memory via `maxSteps` per question (default 60) with structural sharing
 *   of immutable `InkStroke` references (zero copies during pointermove).
 */
export class InkHistoryManager {
  private readonly maxSteps: number;
  private readonly stacks = new Map<string, QuestionHistoryStack>();

  constructor(maxSteps: number = 60) {
    this.maxSteps = Math.max(5, Math.floor(maxSteps));
  }

  private getOrCreate(questionKey: string): QuestionHistoryStack {
    let stack = this.stacks.get(questionKey);
    if (!stack) {
      stack = { undoStack: [], redoStack: [] };
      this.stacks.set(questionKey, stack);
    }
    return stack;
  }

  /**
   * Records a committed user action (stroke added, erased, moved, deleted, shape added, text edited).
   * Stores a shallow snapshot of `previousStrokes` so unchanged `InkStroke` objects are shared.
   */
  recordCommit(questionKey: string, previousStrokes: InkStroke[]): void {
    if (!questionKey) return;
    const stack = this.getOrCreate(questionKey);
    stack.undoStack.push(previousStrokes.slice());
    if (stack.undoStack.length > this.maxSteps) {
      stack.undoStack.shift();
    }
    // Any new user mutation invalidates redo branch for this question only
    stack.redoStack = [];
  }

  /**
   * Pops the previous committed snapshot for `questionKey` and pushes `currentStrokes` onto redo.
   * Returns `null` if nothing to undo.
   */
  undo(questionKey: string, currentStrokes: InkStroke[]): InkStroke[] | null {
    const stack = this.stacks.get(questionKey);
    if (!stack || stack.undoStack.length === 0) return null;
    const previous = stack.undoStack.pop()!;
    stack.redoStack.push(currentStrokes.slice());
    if (stack.redoStack.length > this.maxSteps) {
      stack.redoStack.shift();
    }
    return previous;
  }

  /**
   * Pops the next snapshot from redo for `questionKey` and pushes `currentStrokes` onto undo.
   * Returns `null` if nothing to redo.
   */
  redo(questionKey: string, currentStrokes: InkStroke[]): InkStroke[] | null {
    const stack = this.stacks.get(questionKey);
    if (!stack || stack.redoStack.length === 0) return null;
    const next = stack.redoStack.pop()!;
    stack.undoStack.push(currentStrokes.slice());
    if (stack.undoStack.length > this.maxSteps) {
      stack.undoStack.shift();
    }
    return next;
  }

  getStatus(questionKey: string): QuestionHistoryStatus {
    const stack = this.stacks.get(questionKey);
    if (!stack) {
      return { canUndo: false, canRedo: false, undoCount: 0, redoCount: 0 };
    }
    return {
      canUndo: stack.undoStack.length > 0,
      canRedo: stack.redoStack.length > 0,
      undoCount: stack.undoStack.length,
      redoCount: stack.redoStack.length,
    };
  }

  clearQuestion(questionKey: string): void {
    this.stacks.delete(questionKey);
  }

  clearAll(): void {
    this.stacks.clear();
  }
}
