import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  FileDown,
  Info,
  Loader2,
  Printer,
  RefreshCw,
  X,
} from 'lucide-react';
import type {
  CorrectionResolvedQuestion,
  HydratedQuestionAnnotation,
  InkStroke,
  PaperBackgroundStyle,
} from '../../types/correction';
import type { QuestionAutosaveState } from '../../utils/correctionAutosave';
import {
  assessExportIntegrity,
  type CorrectionPdfExportConfig,
  createDefaultPdfExportConfig,
  prepareExportQuestions,
  validatePdfExportConfig,
} from '../../utils/correctionPdfExport';

export interface CorrectionPdfExportModalProps {
  isOpen: boolean;
  examTitle: string;
  subjectName?: string;
  reconciledItems: readonly CorrectionResolvedQuestion[];
  strokesByKey: Readonly<Record<string, InkStroke[]>>;
  heightsByKey: Readonly<Record<string, number>>;
  annotationsByKey: Readonly<Record<string, HydratedQuestionAnnotation>>;
  saveStatesByKey: Readonly<Record<string, QuestionAutosaveState>>;
  defaultPaperStyle: PaperBackgroundStyle;
  isPreparingExport: boolean;
  onRetryFailedSaves?: () => void;
  onConfirmExport: (config: CorrectionPdfExportConfig) => void;
  onClose: () => void;
}

export const CorrectionPdfExportModal: React.FC<CorrectionPdfExportModalProps> = ({
  isOpen,
  examTitle,
  subjectName,
  reconciledItems,
  strokesByKey,
  heightsByKey,
  annotationsByKey,
  saveStatesByKey,
  defaultPaperStyle,
  isPreparingExport,
  onRetryFailedSaves,
  onConfirmExport,
  onClose,
}) => {
  const allQuestionKeys = useMemo(
    () => reconciledItems.map((it) => it.questionKey),
    [reconciledItems]
  );

  const [config, setConfig] = useState<CorrectionPdfExportConfig>(() =>
    createDefaultPdfExportConfig(examTitle, allQuestionKeys)
  );

  // Reset defaults cleanly each time modal opens for an exam
  useEffect(() => {
    if (!isOpen) return;
    setConfig(createDefaultPdfExportConfig(examTitle, allQuestionKeys));
  }, [isOpen, examTitle, allQuestionKeys]);

  // Close on Escape unless export preparation is actively running
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isPreparingExport) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isPreparingExport, onClose]);

  const selectedKeySet = useMemo(
    () => new Set(config.selectedQuestionKeys),
    [config.selectedQuestionKeys]
  );

  const questionKeysWithSolutions = useMemo(() => {
    return reconciledItems
      .filter((it) => {
        const strokes = strokesByKey[it.questionKey] || annotationsByKey[it.questionKey]?.strokes;
        return Array.isArray(strokes) && strokes.length > 0;
      })
      .map((it) => it.questionKey);
  }, [reconciledItems, strokesByKey, annotationsByKey]);

  const validation = useMemo(
    () => validatePdfExportConfig(config, allQuestionKeys),
    [config, allQuestionKeys]
  );

  const preparedPreview = useMemo(
    () =>
      prepareExportQuestions({
        reconciledItems,
        config,
        strokesByKey,
        heightsByKey,
        annotationsByKey,
        defaultPaperStyle,
      }),
    [
      reconciledItems,
      config,
      strokesByKey,
      heightsByKey,
      annotationsByKey,
      defaultPaperStyle,
    ]
  );

  const integrity = useMemo(
    () =>
      assessExportIntegrity({
        preparedQuestions: preparedPreview,
        annotationsByKey,
        saveStatesByKey,
        includeHandwriting: config.includeHandwriting,
      }),
    [preparedPreview, annotationsByKey, saveStatesByKey, config.includeHandwriting]
  );

  if (!isOpen) return null;

  const toggleQuestionKey = (qKey: string) => {
    setConfig((prev) => {
      const nextSet = new Set(prev.selectedQuestionKeys);
      if (nextSet.has(qKey)) {
        nextSet.delete(qKey);
      } else {
        nextSet.add(qKey);
      }
      // Keep original question order regardless of click order
      const ordered = allQuestionKeys.filter((k) => nextSet.has(k));
      return { ...prev, scope: 'selected', selectedQuestionKeys: ordered };
    });
  };

  const canSubmit = validation.valid && integrity.canProceed && !isPreparingExport;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="correction-pdf-export-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-[2px]"
      onClick={() => {
        if (!isPreparingExport) onClose();
      }}
    >
      <div
        className="w-full max-w-xl max-h-[90vh] flex flex-col rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200/90 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
              <FileDown className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2
                id="correction-pdf-export-title"
                className="text-sm font-semibold text-slate-900"
              >
                Xuất PDF bài chữa đề
              </h2>
              <p className="text-[11px] text-slate-500 truncate">
                {subjectName ? `${subjectName} · ` : ''}
                {reconciledItems.length} câu hỏi · Khổ A4 chuẩn vector
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={isPreparingExport}
            onClick={onClose}
            aria-label="Đóng hộp thoại xuất PDF"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 disabled:opacity-40 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5 text-xs">
          {/* Document Title */}
          <div className="space-y-1.5">
            <label
              htmlFor="pdf-export-doc-title"
              className="block font-semibold text-slate-800"
            >
              Tiêu đề tài liệu (tùy chọn)
            </label>
            <input
              id="pdf-export-doc-title"
              type="text"
              maxLength={240}
              value={config.documentTitle}
              onChange={(e) =>
                setConfig((prev) => ({ ...prev, documentTitle: e.target.value }))
              }
              placeholder="Ví dụ: Bài chữa đề kiểm tra giữa kỳ..."
              className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400"
            />
          </div>

          {/* Question Scope */}
          <div className="space-y-2.5">
            <div className="font-semibold text-slate-800">Phạm vi câu hỏi</div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setConfig((prev) => ({ ...prev, scope: 'all' }))}
                aria-pressed={config.scope === 'all'}
                className={`px-3 py-2 rounded-lg border text-left transition cursor-pointer ${
                  config.scope === 'all'
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <div className="font-semibold">Tất cả câu hỏi</div>
                <div
                  className={`text-[11px] mt-0.5 tabular-nums ${
                    config.scope === 'all' ? 'text-slate-300' : 'text-slate-500'
                  }`}
                >
                  {reconciledItems.length} câu theo thứ tự đề gốc
                </div>
              </button>

              <button
                type="button"
                onClick={() =>
                  setConfig((prev) => ({
                    ...prev,
                    scope: 'selected',
                    selectedQuestionKeys:
                      prev.selectedQuestionKeys.length > 0
                        ? prev.selectedQuestionKeys
                        : allQuestionKeys.slice(),
                  }))
                }
                aria-pressed={config.scope === 'selected'}
                className={`px-3 py-2 rounded-lg border text-left transition cursor-pointer ${
                  config.scope === 'selected'
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <div className="font-semibold">Chọn câu hỏi cụ thể</div>
                <div
                  className={`text-[11px] mt-0.5 tabular-nums ${
                    config.scope === 'selected' ? 'text-slate-300' : 'text-slate-500'
                  }`}
                >
                  Đã chọn {config.selectedQuestionKeys.length} / {reconciledItems.length} câu
                </div>
              </button>
            </div>

            {config.scope === 'selected' && (
              <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-500">
                    Thứ tự xuất luôn giữ theo đề gốc
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setConfig((prev) => ({
                          ...prev,
                          selectedQuestionKeys: allQuestionKeys.slice(),
                        }))
                      }
                      className="px-2 py-1 rounded-md bg-white border border-slate-200 text-[11px] font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                    >
                      Chọn tất cả
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setConfig((prev) => ({
                          ...prev,
                          selectedQuestionKeys: questionKeysWithSolutions.slice(),
                        }))
                      }
                      className="px-2 py-1 rounded-md bg-white border border-slate-200 text-[11px] font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                    >
                      Chỉ câu có bài giải ({questionKeysWithSolutions.length})
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setConfig((prev) => ({
                          ...prev,
                          selectedQuestionKeys: [],
                        }))
                      }
                      className="px-2 py-1 rounded-md bg-white border border-slate-200 text-[11px] font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
                    >
                      Bỏ chọn
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto pr-1">
                  {reconciledItems.map((it) => {
                    const checked = selectedKeySet.has(it.questionKey);
                    const strokeCount = (
                      strokesByKey[it.questionKey] ||
                      annotationsByKey[it.questionKey]?.strokes ||
                      []
                    ).length;

                    return (
                      <button
                        key={it.questionKey}
                        type="button"
                        onClick={() => toggleQuestionKey(it.questionKey)}
                        aria-pressed={checked}
                        title={
                          strokeCount > 0
                            ? `Câu ${it.displayNumber} (${strokeCount} nét viết)`
                            : `Câu ${it.displayNumber} (chưa có nét viết)`
                        }
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-medium tabular-nums transition cursor-pointer ${
                          checked
                            ? 'bg-slate-900 border-slate-900 text-white'
                            : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                        }`}
                      >
                        {checked && <Check className="w-3 h-3 shrink-0" />}
                        <span>Câu {it.displayNumber}</span>
                        {strokeCount > 0 && (
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              checked ? 'bg-emerald-400' : 'bg-blue-500'
                            }`}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Content Options */}
          <div className="space-y-2">
            <div className="font-semibold text-slate-800">Nội dung xuất</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <label className="flex items-start gap-2.5 p-2.5 rounded-lg border border-slate-200 hover:bg-slate-50/70 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.includeOriginalQuestions}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      includeOriginalQuestions: e.target.checked,
                    }))
                  }
                  className="mt-0.5 rounded accent-slate-900 cursor-pointer"
                />
                <span>
                  <span className="block font-medium text-slate-800">Bao gồm đề bài gốc</span>
                  <span className="block text-[11px] text-slate-500">
                    Đề bài, công thức, hình vẽ, dữ kiện chung
                  </span>
                </span>
              </label>

              <label className="flex items-start gap-2.5 p-2.5 rounded-lg border border-slate-200 hover:bg-slate-50/70 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.includeHandwriting}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      includeHandwriting: e.target.checked,
                    }))
                  }
                  className="mt-0.5 rounded accent-slate-900 cursor-pointer"
                />
                <span>
                  <span className="block font-medium text-slate-800">
                    Bao gồm bài giải viết tay
                  </span>
                  <span className="block text-[11px] text-slate-500">
                    Nét bút, dạ quang, hình khối, ghi chú chữ
                  </span>
                </span>
              </label>
            </div>
          </div>

          {/* Page Layout Options */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div className="space-y-1.5">
              <div className="font-semibold text-slate-800">Khổ giấy & hướng trang</div>
              <div className="flex items-center gap-1.5">
                <span className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-700 font-semibold">
                  A4
                </span>
                <div className="inline-flex flex-1 rounded-lg border border-slate-200 bg-slate-100/70 p-0.5">
                  <button
                    type="button"
                    onClick={() => setConfig((prev) => ({ ...prev, orientation: 'portrait' }))}
                    aria-pressed={config.orientation === 'portrait'}
                    className={`flex-1 py-1 rounded-md font-medium transition cursor-pointer ${
                      config.orientation === 'portrait'
                        ? 'bg-white text-slate-900 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Dọc
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfig((prev) => ({ ...prev, orientation: 'landscape' }))}
                    aria-pressed={config.orientation === 'landscape'}
                    className={`flex-1 py-1 rounded-md font-medium transition cursor-pointer ${
                      config.orientation === 'landscape'
                        ? 'bg-white text-slate-900 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Ngang
                  </button>
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="font-semibold text-slate-800">Đánh số trang</div>
              <label className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 cursor-pointer hover:bg-slate-50/70">
                <input
                  type="checkbox"
                  checked={config.includePageNumbers}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      includePageNumbers: e.target.checked,
                    }))
                  }
                  className="rounded accent-slate-900 cursor-pointer"
                />
                <span className="text-slate-700 font-medium">
                  Hiển thị số trang (Trang X / Y)
                </span>
              </label>
            </div>
          </div>

          {/* Non-blocking hidden strokes informational notice */}
          {integrity.hiddenStrokeQuestionNumbers.length > 0 && (
            <div className="p-3 rounded-xl border border-blue-200 bg-blue-50/80 text-blue-900 flex items-start gap-2.5">
              <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
              <div className="space-y-0.5 leading-relaxed">
                <p className="font-medium">
                  Một số câu có nét viết ẩn phía dưới. PDF sẽ tự động hiển thị đầy đủ các nét này.
                </p>
                <p className="text-[11px] text-blue-800 tabular-nums">
                  Áp dụng cho: Câu {integrity.hiddenStrokeQuestionNumbers.join(', ')} (không làm thay đổi chiều cao vùng viết đang lưu).
                </p>
              </div>
            </div>
          )}

          {/* Blocking integrity warning (incomplete chunks / failed saves / invalid strokes) */}
          {!integrity.canProceed && integrity.blockingReason && (
            <div className="p-3 rounded-xl border border-red-200 bg-red-50 text-red-900 space-y-2">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <div className="space-y-0.5 leading-relaxed">
                  <p className="font-semibold">Không thể xuất PDF khi dữ liệu chưa toàn vẹn</p>
                  <p className="text-[11px] text-red-800">{integrity.blockingReason}</p>
                </div>
              </div>
              {integrity.failedSaveQuestions.length > 0 && onRetryFailedSaves && (
                <button
                  type="button"
                  onClick={onRetryFailedSaves}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white border border-red-300 text-[11px] font-semibold text-red-800 hover:bg-red-100/70 transition cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Thử lại lưu các câu bị lỗi</span>
                </button>
              )}
            </div>
          )}

          {/* Config validation errors */}
          {!validation.valid && (
            <div className="p-2.5 rounded-lg border border-amber-200 bg-amber-50 text-amber-900 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>{validation.errors[0]}</span>
            </div>
          )}

          {/* Native print-to-PDF workflow explanation */}
          <div className="p-3 rounded-xl border border-slate-200/90 bg-slate-50 text-[11px] text-slate-600 leading-relaxed flex items-start gap-2">
            <Printer className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
            <p>
              Trình duyệt sẽ mở <strong className="text-slate-800">hộp thoại In</strong> với bản dàn trang A4 chuẩn vector. Hãy chọn máy in{' '}
              <strong className="text-slate-800">Lưu dưới dạng PDF (Save as PDF)</strong> và giữ tỉ lệ{' '}
              <strong className="text-slate-800">100%</strong> để đảm bảo đúng căn lề và phân trang.
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-200/90 bg-slate-50/60 flex items-center justify-between gap-3">
          <span className="text-[11px] text-slate-500 tabular-nums">
            Sẽ xuất {preparedPreview.length} câu hỏi
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isPreparingExport}
              onClick={onClose}
              className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 transition cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="button"
              disabled={!canSubmit}
              onClick={() => onConfirmExport(config)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
            >
              {isPreparingExport ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Đang chuẩn bị trang in…</span>
                </>
              ) : (
                <>
                  <Printer className="w-3.5 h-3.5" />
                  <span>Mở bản in / Lưu PDF</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
