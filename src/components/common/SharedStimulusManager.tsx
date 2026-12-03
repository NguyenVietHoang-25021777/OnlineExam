import React, { useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Edit2,
  Eye,
  GitMerge,
  Link2,
  Plus,
  Scissors,
  Table2,
  Trash2,
  Unlink,
  X,
} from 'lucide-react';
import {
  QuestionDiagram,
  SharedStimulusGroup,
  SharedStimulusTable,
} from '../../types';
import {
  createManualStimulusGroup,
  deleteStimulusGroupKeepQuestions,
  linkQuestionToGroup,
  mergeStimulusGroups,
  splitStimulusGroup,
  StimulusLinkableQuestion,
  unlinkQuestionFromGroup,
  updateStimulusGroup,
} from '../../utils/sharedStimulus';
import { MathRenderer } from './MathRenderer';
import { DiagramRenderer } from './DiagramRenderer';
import { PasteableQuestionTextarea } from './PasteableQuestionFields';
import { SharedStimulusCard } from './SharedStimulusCard';

export interface StimulusManagedQuestionItem extends StimulusLinkableQuestion {
  questionText?: string;
  content?: string;
  options?: Array<{
    id: string;
    label?: string;
    text?: string;
    content?: string;
    diagrams?: QuestionDiagram[];
  }>;
}

interface SharedStimulusManagerProps<T extends StimulusManagedQuestionItem> {
  stimulusGroups: SharedStimulusGroup[];
  questions: T[];
  onChange: (nextGroups: SharedStimulusGroup[], nextQuestions: T[]) => void;
  compact?: boolean;
}

export function SharedStimulusManager<T extends StimulusManagedQuestionItem>({
  stimulusGroups,
  questions,
  onChange,
  compact = false,
}: SharedStimulusManagerProps<T>) {
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<Partial<SharedStimulusGroup>>({});
  const [previewGroupId, setPreviewGroupId] = useState<string | null>(null);
  const [previewQuestionIdx, setPreviewQuestionIdx] = useState<number>(0);
  const [deleteConfirmGroupId, setDeleteConfirmGroupId] = useState<string | null>(null);
  const [mergeTargetByGroup, setMergeTargetByGroup] = useState<Record<string, string>>({});
  const [splitQuestionByGroup, setSplitQuestionByGroup] = useState<Record<string, string>>({});
  const [addQuestionByGroup, setAddQuestionByGroup] = useState<Record<string, string>>({});

  const getQId = (q: T, idx: number) => q.tempId || q.id || `q_${idx + 1}`;
  const getQStem = (q: T) => q.questionText || q.content || '';

  const questionMetaMap = new Map<string, { index: number; question: T }>();
  questions.forEach((q, idx) => {
    questionMetaMap.set(getQId(q, idx), { index: idx, question: q });
  });

  const needsReviewCount = stimulusGroups.filter(g => g.needsReview).length;

  const startEditing = (group: SharedStimulusGroup) => {
    setEditingGroupId(group.id);
    setEditDraft({
      title: group.title,
      introDirective: group.introDirective || '',
      content: group.content,
      diagrams: group.diagrams ? JSON.parse(JSON.stringify(group.diagrams)) : [],
      images: group.images ? [...group.images] : [],
      tables: group.tables ? JSON.parse(JSON.stringify(group.tables)) : [],
      needsReview: group.needsReview,
    });
  };

  const cancelEditing = () => {
    setEditingGroupId(null);
    setEditDraft({});
  };

  const saveEditing = () => {
    if (!editingGroupId) return;
    const nextGroups = updateStimulusGroup(stimulusGroups, editingGroupId, {
      title: String(editDraft.title || '').trim() || 'Nhóm dữ kiện dùng chung',
      introDirective: String(editDraft.introDirective || '').trim() || undefined,
      content: String(editDraft.content || ''),
      diagrams: editDraft.diagrams || [],
      images: editDraft.images || [],
      tables: (editDraft.tables || []).filter(
        t => (t.headers && t.headers.some(h => h.trim())) || (t.rows && t.rows.length > 0)
      ),
      needsReview: false,
      reviewReason: undefined,
    });
    onChange(nextGroups, questions);
    setEditingGroupId(null);
    setEditDraft({});
  };

  const handleConfirmReviewed = (groupId: string) => {
    const nextGroups = updateStimulusGroup(stimulusGroups, groupId, {
      needsReview: false,
      reviewReason: undefined,
      confidenceScore: 1,
    });
    onChange(nextGroups, questions);
  };

  const handleCreateGroup = () => {
    const res = createManualStimulusGroup(stimulusGroups, questions, {
      title: `Dữ kiện dùng chung ${String(stimulusGroups.length + 1).padStart(2, '0')}`,
      content: '',
    });
    onChange(res.stimulusGroups, res.questions);
    const created = res.stimulusGroups.find(g => g.id === res.createdGroupId);
    if (created) {
      startEditing(created);
    }
  };

  const handleLinkQuestion = (groupId: string, qId: string) => {
    if (!qId) return;
    const res = linkQuestionToGroup(stimulusGroups, questions, qId, groupId);
    onChange(res.stimulusGroups, res.questions);
    setAddQuestionByGroup(prev => ({ ...prev, [groupId]: '' }));
  };

  const handleUnlinkQuestion = (qId: string) => {
    const res = unlinkQuestionFromGroup(stimulusGroups, questions, qId);
    onChange(res.stimulusGroups, res.questions);
  };

  const handleMerge = (sourceGroupId: string) => {
    const targetGroupId = mergeTargetByGroup[sourceGroupId];
    if (!targetGroupId || targetGroupId === sourceGroupId) return;
    const res = mergeStimulusGroups(stimulusGroups, questions, sourceGroupId, targetGroupId);
    onChange(res.stimulusGroups, res.questions);
    setMergeTargetByGroup(prev => ({ ...prev, [sourceGroupId]: '' }));
  };

  const handleSplit = (groupId: string) => {
    const splitFromQId = splitQuestionByGroup[groupId];
    if (!splitFromQId) return;
    const res = splitStimulusGroup(stimulusGroups, questions, groupId, splitFromQId);
    onChange(res.stimulusGroups, res.questions);
    setSplitQuestionByGroup(prev => ({ ...prev, [groupId]: '' }));
  };

  const handleConfirmDeleteKeepQuestions = (groupId: string) => {
    const res = deleteStimulusGroupKeepQuestions(stimulusGroups, questions, groupId);
    onChange(res.stimulusGroups, res.questions);
    setDeleteConfirmGroupId(null);
    if (editingGroupId === groupId) cancelEditing();
  };

  // Structured Table Editor Helpers
  const handleAddTable = () => {
    const current = editDraft.tables || [];
    const newTable: SharedStimulusTable = {
      id: `tbl_${Date.now()}_${current.length + 1}`,
      caption: `Bảng ${current.length + 1}`,
      headers: ['Đại lượng', 'Giá trị', 'Đơn vị'],
      rows: [
        ['', '', ''],
        ['', '', ''],
      ],
    };
    setEditDraft(prev => ({ ...prev, tables: [...current, newTable] }));
  };

  const updateTable = (tableIdx: number, updater: (t: SharedStimulusTable) => SharedStimulusTable) => {
    setEditDraft(prev => {
      const next = [...(prev.tables || [])];
      if (next[tableIdx]) {
        next[tableIdx] = updater(next[tableIdx]);
      }
      return { ...prev, tables: next };
    });
  };

  const removeTable = (tableIdx: number) => {
    setEditDraft(prev => ({
      ...prev,
      tables: (prev.tables || []).filter((_, i) => i !== tableIdx),
    }));
  };

  const previewGroup = previewGroupId
    ? stimulusGroups.find(g => g.id === previewGroupId) || null
    : null;
  const previewLinkedQuestions = previewGroup
    ? previewGroup.linkedQuestionIds
        .map(id => questionMetaMap.get(id))
        .filter((x): x is { index: number; question: T } => Boolean(x))
    : [];
  const safePreviewQuestionIdx =
    previewLinkedQuestions.length > 0
      ? Math.min(previewQuestionIdx, previewLinkedQuestions.length - 1)
      : 0;

  return (
    <div
      className={`rounded-2xl border border-indigo-200/80 bg-indigo-50/35 ${
        compact ? 'p-3.5 space-y-3' : 'p-5 space-y-4'
      }`}
    >
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
            <BookOpen className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center flex-wrap gap-2">
              <h3 className="font-bold text-sm text-slate-900">
                Nhóm Dữ Kiện Dùng Chung ({stimulusGroups.length})
              </h3>
              {needsReviewCount > 0 && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200 flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3" />
                  <span>{needsReviewCount} nhóm cần kiểm tra</span>
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-600">
              Lưu trữ 1 lần cho đoạn văn, bảng số liệu, hình vẽ hoặc thí nghiệm dùng chung cho nhiều câu hỏi (tự động giữ liền khối khi xáo trộn đề).
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleCreateGroup}
          className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Tạo nhóm dữ kiện chung</span>
        </button>
      </div>

      {/* Empty State */}
      {stimulusGroups.length === 0 ? (
        <div className="p-4 rounded-xl bg-white/80 border border-dashed border-indigo-200 text-xs text-slate-500 flex flex-wrap items-center justify-between gap-2">
          <span>
            Chưa có nhóm dữ kiện dùng chung nào. Tất cả các câu hỏi hiện đang là{' '}
            <strong className="text-slate-700">câu hỏi độc lập</strong>.
          </span>
        </div>
      ) : (
        <div className="space-y-3">
          {stimulusGroups.map(group => {
            const isEditing = editingGroupId === group.id;
            const linkedItems = (group.linkedQuestionIds || [])
              .map(id => ({ id, meta: questionMetaMap.get(id) }))
              .filter(
                (x): x is { id: string; meta: { index: number; question: T } } => Boolean(x.meta)
              );
            const otherGroups = stimulusGroups.filter(g => g.id !== group.id);
            const unlinkedOrOtherQuestions = questions
              .map((q, idx) => ({ id: getQId(q, idx), index: idx, question: q }))
              .filter(item => item.question.stimulusGroupId !== group.id);

            return (
              <div
                key={group.id}
                className={`rounded-2xl bg-white border transition-all ${
                  group.needsReview
                    ? 'border-amber-300 ring-1 ring-amber-200'
                    : 'border-indigo-200/80 shadow-2xs'
                } p-4 space-y-3`}
              >
                {/* Review Warning Banner */}
                {group.needsReview && !isEditing && (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 space-y-2">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                        <div>
                          <div className="font-bold">Cần giáo viên kiểm tra nhóm dữ kiện này</div>
                          <p className="text-[11px] text-amber-900 mt-0.5">
                            {group.reviewReason ||
                              'Đoạn dẫn không rõ phạm vi câu hỏi hoặc dữ kiện nằm qua trang mới.'}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleConfirmReviewed(group.id)}
                        className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Xác nhận đúng</span>
                      </button>
                    </div>
                    {group.sourceExcerpt && (
                      <details className="text-[11px]">
                        <summary className="cursor-pointer font-semibold text-amber-800 hover:underline">
                          Xem trích đoạn gốc từ tài liệu
                        </summary>
                        <pre className="mt-1.5 p-2 rounded-lg bg-white border border-amber-200/80 whitespace-pre-wrap font-sans text-slate-700 max-h-36 overflow-y-auto">
                          {group.sourceExcerpt}
                        </pre>
                      </details>
                    )}
                  </div>
                )}

                {isEditing ? (
                  /* Inline Editor */
                  <div className="space-y-3 text-xs">
                    <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                      <span className="font-bold text-indigo-700 text-sm">
                        Chỉnh sửa Nhóm Dữ Kiện Dùng Chung
                      </span>
                      <span className="text-[11px] text-slate-400">
                        Mọi thay đổi áp dụng đồng bộ cho tất cả câu hỏi liên kết
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">
                          Tiêu đề nhóm dữ kiện:
                        </label>
                        <input
                          type="text"
                          value={editDraft.title || ''}
                          onChange={e =>
                            setEditDraft(prev => ({ ...prev, title: e.target.value }))
                          }
                          placeholder="VD: Dữ kiện dùng chung cho Câu 1 – Câu 2"
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">
                          Câu dẫn mở đầu (tùy chọn):
                        </label>
                        <input
                          type="text"
                          value={editDraft.introDirective || ''}
                          onChange={e =>
                            setEditDraft(prev => ({ ...prev, introDirective: e.target.value }))
                          }
                          placeholder="VD: Dùng thông tin sau cho câu 1 và câu 2."
                          className="w-full px-3 py-2 rounded-xl border border-slate-300"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        Nội dung dữ kiện dùng chung (hỗ trợ LaTeX $...$ và nhấn Ctrl+V để dán ảnh/đồ thị):
                      </label>
                      <PasteableQuestionTextarea
                        rows={4}
                        value={editDraft.content || ''}
                        onChange={val => setEditDraft(prev => ({ ...prev, content: val }))}
                        diagrams={editDraft.diagrams}
                        images={editDraft.images}
                        onMediaChange={(nextDiagrams, nextImageUrls) =>
                          setEditDraft(prev => ({
                            ...prev,
                            diagrams: nextDiagrams,
                            images: nextImageUrls,
                          }))
                        }
                        placeholder="Nhập đoạn văn, mô tả thí nghiệm, thông số vật lý hoặc nhấn Ctrl+V để dán ảnh chụp đồ thị/hình vẽ..."
                        className="w-full p-2.5 rounded-xl border border-slate-300 font-mono text-xs"
                      />
                    </div>

                    {/* Shared Diagrams & Images */}
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-[11px] font-bold text-slate-600 mb-2">
                        Hình vẽ / Đồ thị / Ảnh chụp dùng chung cho nhóm:
                      </div>
                      <DiagramRenderer
                        diagrams={editDraft.diagrams}
                        images={editDraft.images}
                        editable
                        compact
                        onChange={(nextDiagrams, nextImageUrls) =>
                          setEditDraft(prev => ({
                            ...prev,
                            diagrams: nextDiagrams,
                            images: nextImageUrls,
                          }))
                        }
                      />
                    </div>

                    {/* Structured Tables Editor */}
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-slate-700 flex items-center gap-1.5">
                          <Table2 className="w-3.5 h-3.5 text-indigo-600" />
                          <span>Bảng số liệu dùng chung ({(editDraft.tables || []).length})</span>
                        </span>
                        <button
                          type="button"
                          onClick={handleAddTable}
                          className="px-2.5 py-1 rounded-lg bg-white border border-indigo-200 text-indigo-700 font-bold text-[11px] hover:bg-indigo-50 flex items-center gap-1 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                          <span>Thêm bảng số liệu</span>
                        </button>
                      </div>

                      {(editDraft.tables || []).map((tbl, tIdx) => (
                        <div
                          key={tbl.id || tIdx}
                          className="p-2.5 rounded-xl bg-white border border-slate-200 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <input
                              type="text"
                              value={tbl.caption || ''}
                              onChange={e =>
                                updateTable(tIdx, cur => ({ ...cur, caption: e.target.value }))
                              }
                              placeholder="Tên bảng (VD: Bảng số liệu thí nghiệm)"
                              className="flex-1 px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-semibold"
                            />
                            <button
                              type="button"
                              onClick={() => removeTable(tIdx)}
                              className="p-1 text-slate-400 hover:text-rose-600 rounded cursor-pointer"
                              title="Xóa bảng này"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div className="overflow-x-auto">
                            <table className="w-full border-collapse text-xs">
                              <thead>
                                <tr>
                                  {tbl.headers.map((h, cIdx) => (
                                    <th key={cIdx} className="p-1 border border-slate-200 bg-slate-50">
                                      <input
                                        type="text"
                                        value={h}
                                        onChange={e =>
                                          updateTable(tIdx, cur => {
                                            const headers = [...cur.headers];
                                            headers[cIdx] = e.target.value;
                                            return { ...cur, headers };
                                          })
                                        }
                                        placeholder={`Cột ${cIdx + 1}`}
                                        className="w-full px-1.5 py-1 rounded border border-slate-200 bg-white font-bold text-xs"
                                      />
                                    </th>
                                  ))}
                                </tr>
                              </thead>
                              <tbody>
                                {tbl.rows.map((row, rIdx) => (
                                  <tr key={rIdx}>
                                    {tbl.headers.map((_, cIdx) => (
                                      <td key={cIdx} className="p-1 border border-slate-200">
                                        <input
                                          type="text"
                                          value={row[cIdx] || ''}
                                          onChange={e =>
                                            updateTable(tIdx, cur => {
                                              const rows = cur.rows.map(r => [...r]);
                                              while (rows[rIdx].length < cur.headers.length) {
                                                rows[rIdx].push('');
                                              }
                                              rows[rIdx][cIdx] = e.target.value;
                                              return { ...cur, rows };
                                            })
                                          }
                                          className="w-full px-1.5 py-1 rounded border border-slate-200 text-xs"
                                        />
                                      </td>
                                    ))}
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 text-[11px]">
                            <button
                              type="button"
                              onClick={() =>
                                updateTable(tIdx, cur => ({
                                  ...cur,
                                  rows: [...cur.rows, cur.headers.map(() => '')],
                                }))
                              }
                              className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold cursor-pointer"
                            >
                              + Thêm dòng
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                updateTable(tIdx, cur => ({
                                  ...cur,
                                  headers: [...cur.headers, `Cột ${cur.headers.length + 1}`],
                                  rows: cur.rows.map(r => [...r, '']),
                                }))
                              }
                              className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold cursor-pointer"
                            >
                              + Thêm cột
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={cancelEditing}
                        className="px-3 py-1.5 rounded-lg border border-slate-300 text-slate-600 font-semibold hover:bg-slate-100 cursor-pointer"
                      >
                        Hủy
                      </button>
                      <button
                        type="button"
                        onClick={saveEditing}
                        className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold shadow-2xs cursor-pointer"
                      >
                        Lưu nhóm dữ kiện
                      </button>
                    </div>
                  </div>
                ) : (
                  /* Read / Manage Card */
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center flex-wrap gap-1.5">
                          <span className="px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-800 text-[10px] font-extrabold uppercase">
                            Dữ kiện chung
                          </span>
                          <h4 className="font-bold text-slate-900 text-sm">{group.title}</h4>
                          {group.sourcePages && group.sourcePages.length > 0 && (
                            <span className="text-[10px] text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md">
                              Trang {group.sourcePages.join(', ')}
                            </span>
                          )}
                        </div>
                        {group.introDirective && (
                          <p className="text-[11px] italic text-indigo-800 mt-0.5">
                            &ldquo;{group.introDirective}&rdquo;
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setPreviewGroupId(group.id);
                            setPreviewQuestionIdx(0);
                          }}
                          title="Xem trước như học sinh"
                          className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Xem trước</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => startEditing(group)}
                          title="Chỉnh sửa dữ kiện dùng chung"
                          className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                          <span>Sửa</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteConfirmGroupId(group.id)}
                          title="Xóa nhóm dữ kiện (giữ nguyên các câu hỏi)"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Preview snippet */}
                    <SharedStimulusCard
                      group={group}
                      displayQuestionNumbers={linkedItems.map(item => item.meta.index + 1)}
                      collapsible={false}
                      compact
                    />

                    {/* Linked Questions & Group Actions Bar */}
                    <div className="pt-2 border-t border-slate-100 space-y-2.5 text-xs">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold text-slate-600 flex items-center gap-1 mr-1">
                          <Link2 className="w-3.5 h-3.5 text-indigo-600" />
                          <span>Câu hỏi liên kết ({linkedItems.length}):</span>
                        </span>

                        {linkedItems.length === 0 ? (
                          <span className="text-[11px] text-amber-700 italic">
                            Chưa gắn câu hỏi nào
                          </span>
                        ) : (
                          linkedItems.map(item => (
                            <span
                              key={item.id}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-800 font-bold text-[11px]"
                            >
                              <span>Câu {item.meta.index + 1}</span>
                              <button
                                type="button"
                                onClick={() => handleUnlinkQuestion(item.id)}
                                title={`Tách Câu ${item.meta.index + 1} thành câu hỏi độc lập`}
                                className="text-indigo-400 hover:text-rose-600 cursor-pointer"
                              >
                                <Unlink className="w-3 h-3" />
                              </button>
                            </span>
                          ))
                        )}
                      </div>

                      {/* Controls: Add Question / Split Group / Merge Group */}
                      <div className="flex flex-wrap items-center gap-2">
                        {/* Add/Move question into this group */}
                        {unlinkedOrOtherQuestions.length > 0 && (
                          <div className="flex items-center gap-1">
                            <select
                              value={addQuestionByGroup[group.id] || ''}
                              onChange={e =>
                                setAddQuestionByGroup(prev => ({
                                  ...prev,
                                  [group.id]: e.target.value,
                                }))
                              }
                              className="px-2 py-1 rounded-lg border border-slate-200 bg-slate-50 text-[11px] max-w-[190px]"
                            >
                              <option value="">+ Gắn thêm câu hỏi...</option>
                              {unlinkedOrOtherQuestions.map(item => (
                                <option key={item.id} value={item.id}>
                                  Câu {item.index + 1}: {getQStem(item.question).slice(0, 35)}
                                </option>
                              ))}
                            </select>
                            {addQuestionByGroup[group.id] && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleLinkQuestion(group.id, addQuestionByGroup[group.id])
                                }
                                className="px-2 py-1 rounded-lg bg-indigo-600 text-white text-[11px] font-bold cursor-pointer"
                              >
                                Gắn
                              </button>
                            )}
                          </div>
                        )}

                        {/* Split Group if >= 2 linked questions */}
                        {linkedItems.length >= 2 && (
                          <div className="flex items-center gap-1">
                            <select
                              value={splitQuestionByGroup[group.id] || ''}
                              onChange={e =>
                                setSplitQuestionByGroup(prev => ({
                                  ...prev,
                                  [group.id]: e.target.value,
                                }))
                              }
                              className="px-2 py-1 rounded-lg border border-slate-200 bg-slate-50 text-[11px]"
                            >
                              <option value="">Tách nhóm từ...</option>
                              {linkedItems.slice(1).map(item => (
                                <option key={item.id} value={item.id}>
                                  Từ Câu {item.meta.index + 1}
                                </option>
                              ))}
                            </select>
                            {splitQuestionByGroup[group.id] && (
                              <button
                                type="button"
                                onClick={() => handleSplit(group.id)}
                                className="px-2 py-1 rounded-lg bg-amber-600 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                              >
                                <Scissors className="w-3 h-3" />
                                <span>Tách</span>
                              </button>
                            )}
                          </div>
                        )}

                        {/* Merge Group into another group */}
                        {otherGroups.length > 0 && (
                          <div className="flex items-center gap-1">
                            <select
                              value={mergeTargetByGroup[group.id] || ''}
                              onChange={e =>
                                setMergeTargetByGroup(prev => ({
                                  ...prev,
                                  [group.id]: e.target.value,
                                }))
                              }
                              className="px-2 py-1 rounded-lg border border-slate-200 bg-slate-50 text-[11px] max-w-[180px]"
                            >
                              <option value="">Gộp vào nhóm khác...</option>
                              {otherGroups.map(og => (
                                <option key={og.id} value={og.id}>
                                  Gộp vào: {og.title}
                                </option>
                              ))}
                            </select>
                            {mergeTargetByGroup[group.id] && (
                              <button
                                type="button"
                                onClick={() => handleMerge(group.id)}
                                className="px-2 py-1 rounded-lg bg-slate-800 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                              >
                                <GitMerge className="w-3 h-3" />
                                <span>Gộp</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Safe Delete Group Confirmation Dialog (NEVER deletes questions!) */}
      {deleteConfirmGroupId && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-bold text-sm text-slate-900">
                  Xóa nhóm dữ kiện dùng chung?
                </h4>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  Các câu hỏi đang liên kết với nhóm dữ kiện này sẽ{' '}
                  <strong>KHÔNG bị xóa</strong>. Toàn bộ nội dung, phương án và đáp án của từng câu hỏi sẽ được giữ nguyên dưới dạng{' '}
                  <strong>câu hỏi độc lập</strong>.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setDeleteConfirmGroupId(null)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                onClick={() => handleConfirmDeleteKeepQuestions(deleteConfirmGroupId)}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
              >
                Xóa nhóm &amp; Giữ câu hỏi độc lập
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Student Preview Modal for a Complete Shared Stimulus Group */}
      {previewGroup && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[88vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-indigo-300">
                  Xem trước giao diện học sinh làm bài
                </div>
                <h4 className="font-bold text-sm">{previewGroup.title}</h4>
              </div>
              <button
                type="button"
                onClick={() => setPreviewGroupId(null)}
                className="p-1 text-slate-400 hover:text-white rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              {/* Switcher between linked questions */}
              {previewLinkedQuestions.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {previewLinkedQuestions.map((item, idx) => (
                    <button
                      key={getQId(item.question, item.index)}
                      type="button"
                      onClick={() => setPreviewQuestionIdx(idx)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                        idx === safePreviewQuestionIdx
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      Câu {item.index + 1}
                    </button>
                  ))}
                </div>
              )}

              <SharedStimulusCard
                group={previewGroup}
                questionPositionInGroup={
                  previewLinkedQuestions.length > 0 ? safePreviewQuestionIdx + 1 : undefined
                }
                totalQuestionsInGroup={previewLinkedQuestions.length}
                displayQuestionNumbers={previewLinkedQuestions.map(i => i.index + 1)}
                collapsible
              />

              {previewLinkedQuestions[safePreviewQuestionIdx] ? (
                <div className="p-4 rounded-2xl border border-slate-200 bg-white space-y-3">
                  <div className="text-xs font-bold text-indigo-700">
                    Câu {previewLinkedQuestions[safePreviewQuestionIdx].index + 1}
                  </div>
                  <div className="text-sm text-slate-900 leading-relaxed">
                    <MathRenderer
                      content={getQStem(previewLinkedQuestions[safePreviewQuestionIdx].question)}
                    />
                  </div>
                  <DiagramRenderer
                    diagrams={previewLinkedQuestions[safePreviewQuestionIdx].question.diagrams}
                    images={previewLinkedQuestions[safePreviewQuestionIdx].question.images}
                    compact
                  />
                  {previewLinkedQuestions[safePreviewQuestionIdx].question.options &&
                    previewLinkedQuestions[safePreviewQuestionIdx].question.options!.length > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                        {previewLinkedQuestions[safePreviewQuestionIdx].question.options!.map(opt => (
                          <div
                            key={opt.id}
                            className="p-2.5 rounded-xl border border-slate-200 bg-slate-50/70 text-xs text-slate-800 flex items-start gap-2"
                          >
                            <span className="font-bold text-slate-700 shrink-0">
                              {opt.label || opt.id}.
                            </span>
                            <div className="flex-1 min-w-0">
                              <MathRenderer content={opt.text || opt.content || ''} />
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                </div>
              ) : (
                <div className="p-4 rounded-xl bg-slate-50 text-xs text-slate-500 text-center">
                  Nhóm này chưa liên kết câu hỏi nào.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
