import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ClipboardPaste,
  Code2,
  Eye,
  Image as ImageIcon,
  Loader2,
  Maximize2,
  Plus,
  RefreshCw,
  RotateCcw,
  Trash2,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { QuestionDiagram } from '../../types';
import {
  renderTikzOrPgfplotsToSvg,
  sanitizeSvgContent,
  svgToDataUrl,
} from '../../utils/tikzRenderer';
import { getAuthenticatedFileUrl } from '../../services/dbService';
import { isSafeImageUrl } from '../../utils/clipboardImage';
import { useQuestionImagePaste } from '../../hooks/useQuestionImagePaste';

export interface DiagramRendererProps {
  diagrams?: QuestionDiagram[];
  images?: string[];
  editable?: boolean;
  compact?: boolean;
  /** Compact inline variant tailored for individual answer options (A/B/C/D, a/b/c/d) */
  variant?: 'default' | 'option';
  /** Show TikZ/PGFPlots button in editable mode (defaults to true for default variant, false for option variant) */
  allowTikz?: boolean;
  /** Print-optimized read-only mode: eager image loading, sync decoding, no interactive zoom/source buttons */
  printMode?: boolean;
  /** Optional map of preloaded refreshed signed image URLs keyed by original imageUrl or storagePath */
  resolvedUrlOverrides?: Readonly<Record<string, string>>;
  teacherId?: string;
  onChange?: (nextDiagrams: QuestionDiagram[], nextImageUrls: string[]) => void;
  className?: string;
}

export function buildEffectiveDiagrams(
  diagrams?: QuestionDiagram[],
  images?: string[]
): QuestionDiagram[] {
  const list: QuestionDiagram[] = Array.isArray(diagrams) ? [...diagrams] : [];
  const existingUrls = new Set(
    list
      .map((d) => d.imageUrl || (d.svgContent ? svgToDataUrl(d.svgContent) : ''))
      .filter(Boolean)
  );

  if (Array.isArray(images)) {
    images.forEach((url, idx) => {
      if (!url || typeof url !== 'string') return;
      if (existingUrls.has(url)) return;
      // Avoid duplicating data:image/svg+xml if list already has rendered TikZ/PGFPlots
      if (url.startsWith('data:image/svg+xml') && list.some((d) => Boolean(d.svgContent))) {
        return;
      }
      list.push({
        id: `legacy_img_${idx}`,
        sourceType: 'uploaded_image',
        imageUrl: url,
        caption: `Hình minh họa ${list.length + 1}`,
        status: 'rendered',
      });
    });
  }

  return list;
}

export function computeImageUrlsFromDiagrams(diagrams: QuestionDiagram[]): string[] {
  const urls: string[] = [];
  for (const d of diagrams) {
    if (d.imageUrl) {
      urls.push(d.imageUrl);
    } else if (d.svgContent) {
      urls.push(svgToDataUrl(d.svgContent));
    }
  }
  return urls;
}

function getDisplayCaption(caption?: string): string | undefined {
  const trimmed = typeof caption === 'string' ? caption.trim() : '';
  if (!trimmed) return undefined;
  if (trimmed.toLowerCase() === 'ảnh dán từ clipboard') return undefined;
  return trimmed;
}

function getSourceBadge(sourceType: QuestionDiagram['sourceType']): {
  label: string;
  badgeClass: string;
} {
  switch (sourceType) {
    case 'tikz':
      return {
        label: 'TikZ Hình học',
        badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
      };
    case 'pgfplots':
      return {
        label: 'PGFPlots Đồ thị',
        badgeClass: 'bg-purple-50 text-purple-700 border-purple-200',
      };
    case 'includegraphics':
      return {
        label: 'Ảnh LaTeX (\\includegraphics)',
        badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
      };
    case 'pdf_crop':
      return {
        label: 'Hình gốc trích xuất từ tài liệu',
        badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      };
    case 'svg':
      return {
        label: 'Vector SVG',
        badgeClass: 'bg-teal-50 text-teal-700 border-teal-200',
      };
    case 'uploaded_image':
    default:
      return {
        label: 'Hình minh họa',
        badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
      };
  }
}

function getImageHeightClass(
  displaySize: QuestionDiagram['displaySize'],
  compact: boolean,
  isOptionVariant: boolean
): string {
  if (isOptionVariant) {
    if (displaySize === 'sm') return 'max-h-24';
    if (displaySize === 'lg') return 'max-h-56';
    return 'max-h-36';
  }
  if (displaySize === 'sm') return compact ? 'max-h-32' : 'max-h-44';
  if (displaySize === 'lg') return compact ? 'max-h-72' : 'max-h-[420px]';
  return compact ? 'max-h-48' : 'max-h-72';
}

interface SafeDiagramImageProps {
  diagram: QuestionDiagram;
  className: string;
  alt: string;
  printMode?: boolean;
  overrideUrl?: string;
}

/**
 * Renders a validated image URL with automatic signed-URL refresh fallback
 * when a stored private storagePath exists and the cached signed URL expires.
 */
const SafeDiagramImage: React.FC<SafeDiagramImageProps> = ({
  diagram,
  className,
  alt,
  printMode = false,
  overrideUrl,
}) => {
  const initialSrc = overrideUrl || diagram.imageUrl || '';
  const [resolvedSrc, setResolvedSrc] = useState<string>(initialSrc);
  const [attemptedRefresh, setAttemptedRefresh] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const activeRequestIdRef = useRef(0);

  useEffect(() => {
    activeRequestIdRef.current += 1;
    setResolvedSrc(overrideUrl || diagram.imageUrl || '');
    setAttemptedRefresh(false);
    setLoadFailed(false);
    return () => {
      activeRequestIdRef.current += 1;
    };
  }, [diagram.imageUrl, diagram.storagePath, overrideUrl]);

  if (!isSafeImageUrl(resolvedSrc)) {
    return (
      <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-center gap-1.5">
        <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
        <span>Đường dẫn hình ảnh không hợp lệ.</span>
      </div>
    );
  }

  if (loadFailed) {
    return (
      <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-500 flex items-center gap-1.5">
        <ImageIcon className="w-4 h-4 shrink-0 text-slate-400" />
        <span>
          {printMode
            ? `Không thể tải hình ảnh minh họa${getDisplayCaption(diagram.caption) ? ` (${getDisplayCaption(diagram.caption)})` : ''}.`
            : 'Không thể hiển thị hình ảnh. Vui lòng tải lại hoặc thay ảnh khác.'}
        </span>
      </div>
    );
  }

  const handleError = async () => {
    if (!attemptedRefresh && diagram.storagePath) {
      const reqId = ++activeRequestIdRef.current;
      setAttemptedRefresh(true);
      try {
        const freshUrl = await getAuthenticatedFileUrl(diagram.storagePath);
        if (activeRequestIdRef.current !== reqId) return;
        if (freshUrl && isSafeImageUrl(freshUrl) && freshUrl !== resolvedSrc) {
          setResolvedSrc(freshUrl);
          return;
        }
      } catch {
        if (activeRequestIdRef.current !== reqId) return;
        // Fall through to error fallback
      }
    }
    setLoadFailed(true);
  };

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      loading={printMode ? 'eager' : 'lazy'}
      decoding={printMode ? 'sync' : 'async'}
      onError={handleError}
      className={className}
    />
  );
};

export interface PasteUploadStatusBadgeProps {
  isUploading: boolean;
  uploadProgress: number;
  uploadError: string | null;
  canRetry: boolean;
  onRetry: () => void;
  onClearError: () => void;
  compact?: boolean;
}

export const PasteUploadStatusBadge: React.FC<PasteUploadStatusBadgeProps> = ({
  isUploading,
  uploadProgress,
  uploadError,
  canRetry,
  onRetry,
  onClearError,
  compact = false,
}) => {
  if (!isUploading && !uploadError) return null;

  return (
    <div className="space-y-1.5">
      {isUploading && (
        <div
          className={`rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-800 flex items-center gap-2 ${
            compact ? 'px-2.5 py-1.5 text-[11px]' : 'px-3 py-2 text-xs'
          }`}
        >
          <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-600 shrink-0" />
          <span className="font-semibold">
            Đang tải ảnh lên kho lưu trữ... {uploadProgress > 0 ? `${uploadProgress}%` : ''}
          </span>
          <div className="flex-1 h-1.5 bg-indigo-200/70 rounded-full overflow-hidden max-w-[140px] ml-auto">
            <div
              className="h-full bg-indigo-600 transition-all duration-150"
              style={{ width: `${Math.max(10, uploadProgress)}%` }}
            />
          </div>
        </div>
      )}

      {uploadError && (
        <div
          className={`rounded-xl bg-rose-50 border border-rose-200 text-rose-700 flex flex-wrap items-center justify-between gap-2 ${
            compact ? 'px-2.5 py-1.5 text-[11px]' : 'px-3 py-2 text-xs'
          }`}
        >
          <span className="flex items-center gap-1.5 min-w-0">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-rose-600" />
            <span className="break-words">{uploadError}</span>
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            {canRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold transition-colors"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Thử lại</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClearError}
              className="text-rose-500 hover:text-rose-700 font-bold px-1"
              title="Đóng thông báo"
            >
              ✕
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export const DiagramRenderer: React.FC<DiagramRendererProps> = ({
  diagrams,
  images,
  editable = false,
  compact = false,
  variant = 'default',
  allowTikz,
  printMode = false,
  resolvedUrlOverrides,
  teacherId = 'teacher_user',
  onChange,
  className = '',
}) => {
  const effectiveEditable = printMode ? false : editable;
  const isOptionVariant = variant === 'option';
  const showTikzButton = allowTikz ?? !isOptionVariant;

  const effectiveDiagrams = useMemo(
    () => buildEffectiveDiagrams(diagrams, images),
    [diagrams, images]
  );
  const effectiveDiagramsRef = useRef(effectiveDiagrams);
  effectiveDiagramsRef.current = effectiveDiagrams;

  const [zoomedDiagram, setZoomedDiagram] = useState<QuestionDiagram | null>(null);
  const [zoomScale, setZoomScale] = useState<number>(1.25);
  const [editingTikzId, setEditingTikzId] = useState<string | null>(null);
  const [editingTikzCode, setEditingTikzCode] = useState<string>('');
  const [showRawSourceId, setShowRawSourceId] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pendingReplaceIdRef = useRef<string | null>(null);

  const emitUpdate = (nextList: QuestionDiagram[]) => {
    if (!onChange) return;
    onChange(nextList, computeImageUrlsFromDiagrams(nextList));
  };

  const {
    isUploading,
    uploadProgress,
    uploadingTargetId,
    uploadError,
    canRetry,
    uploadFiles,
    handlePaste,
    retryFailedUpload,
    clearError,
  } = useQuestionImagePaste({
    teacherId,
    allowSvg: true,
    onUploaded: (createdDiagrams, replaceId) => {
      const current = [...effectiveDiagramsRef.current];
      if (replaceId && createdDiagrams.length > 0) {
        const idx = current.findIndex((d) => d.id === replaceId);
        if (idx !== -1) {
          const replacement = createdDiagrams[0];
          current[idx] = {
            ...current[idx],
            imageUrl: replacement.imageUrl,
            fileId: replacement.fileId,
            storagePath: replacement.storagePath,
            referencedPath: replacement.referencedPath,
            svgContent: undefined,
            status: 'rendered',
            warning: undefined,
          };
          emitUpdate(current);
          return;
        }
      }
      emitUpdate([...current, ...createdDiagrams]);
    },
  });

  if (effectiveDiagrams.length === 0 && !effectiveEditable) {
    return null;
  }

  const triggerImageUpload = (targetDiagramId: string | null) => {
    pendingReplaceIdRef.current = targetDiagramId;
    clearError();
    if (fileInputRef.current) {
      fileInputRef.current.multiple = !targetDiagramId;
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const targetId = pendingReplaceIdRef.current;
    pendingReplaceIdRef.current = null;
    await uploadFiles(files, { replaceDiagramId: targetId, source: 'file' });
  };

  const handleDragOver = (e: React.DragEvent) => {
    if (!editable) return;
    e.preventDefault();
    e.stopPropagation();
    if (!isDragOver) setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    if (!editable) return;
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  };

  const handleDrop = async (e: React.DragEvent) => {
    if (!editable) return;
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    const droppedFiles = Array.from(e.dataTransfer?.files || []).filter((f) =>
      f.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|svg)$/i.test(f.name)
    );
    if (droppedFiles.length > 0) {
      await uploadFiles(droppedFiles, { replaceDiagramId: null, source: 'drop' });
    }
  };

  const handleAddTikzDiagram = () => {
    const sampleTikz = `\\begin{tikzpicture}
\\coordinate (A) at (0,0);
\\coordinate (B) at (4,0);
\\coordinate (C) at (1.5,2.6);
\\draw[thick] (A) -- (B) -- (C) -- cycle;
\\fill (A) circle (2pt) node[below left]{$A$};
\\fill (B) circle (2pt) node[below right]{$B$};
\\fill (C) circle (2pt) node[above]{$C$};
\\end{tikzpicture}`;
    const res = renderTikzOrPgfplotsToSvg(sampleTikz);
    const newId = `diag_tikz_${Date.now()}`;
    const newDiagram: QuestionDiagram = {
      id: newId,
      sourceType: res.sourceType,
      svgContent: res.svgContent,
      rawSource: sampleTikz,
      caption: 'Hình học TikZ / Đồ thị PGFPlots',
      status: res.status,
      warning: res.warning,
    };
    const nextList = [...effectiveDiagrams, newDiagram];
    emitUpdate(nextList);
    setEditingTikzId(newId);
    setEditingTikzCode(sampleTikz);
  };

  const handleSaveTikzEdit = (diagramId: string) => {
    const res = renderTikzOrPgfplotsToSvg(editingTikzCode);
    const nextList = effectiveDiagrams.map((d) =>
      d.id === diagramId
        ? {
            ...d,
            sourceType: res.sourceType,
            svgContent: res.svgContent,
            ...(res.status === 'rendered'
              ? { imageUrl: undefined, fileId: undefined, storagePath: undefined }
              : {}),
            rawSource: editingTikzCode,
            status: res.status,
            warning: res.warning,
          }
        : d
    );
    emitUpdate(nextList);
    if (res.status === 'rendered') {
      setEditingTikzId(null);
    }
  };

  const handleChangeDisplaySize = (
    diagramId: string,
    size: 'sm' | 'md' | 'lg'
  ) => {
    const nextList = effectiveDiagrams.map((d) =>
      d.id === diagramId ? { ...d, displaySize: size } : d
    );
    emitUpdate(nextList);
  };

  const handleRemoveDiagram = (diagramId: string) => {
    const nextList = effectiveDiagrams.filter((d) => d.id !== diagramId);
    emitUpdate(nextList);
  };

  return (
    <div className={`${isOptionVariant ? 'space-y-2' : 'space-y-3'} ${className}`}>
      <input
        ref={fileInputRef}
        type="file"
        accept=".png,.jpg,.jpeg,.webp,.gif,.svg,image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
        multiple={!pendingReplaceIdRef.current}
        className="hidden"
        onChange={handleFileChange}
      />

      <PasteUploadStatusBadge
        isUploading={isUploading}
        uploadProgress={uploadProgress}
        uploadError={uploadError}
        canRetry={canRetry}
        onRetry={retryFailedUpload}
        onClearError={clearError}
        compact={isOptionVariant || compact}
      />

      {effectiveDiagrams.length > 0 && (
        <div
          className={`grid gap-2.5 ${
            isOptionVariant
              ? effectiveDiagrams.length > 1
                ? 'grid-cols-2'
                : 'grid-cols-1'
              : effectiveDiagrams.length > 1 && !compact
              ? 'grid-cols-1 md:grid-cols-2'
              : 'grid-cols-1'
          }`}
        >
          {effectiveDiagrams.map((diag, idx) => {
            const badge = getSourceBadge(diag.sourceType);
            const displayCaption = getDisplayCaption(diag.caption);
            const isEditingThisTikz = editingTikzId === diag.id;
            const isShowingRaw = showRawSourceId === diag.id;
            const isUploadingThis = uploadingTargetId === diag.id;
            const heightCls = getImageHeightClass(
              diag.displaySize,
              compact,
              isOptionVariant
            );

            return (
              <div
                key={diag.id || idx}
                className={`rounded-xl border bg-white overflow-hidden transition-all ${
                  diag.status === 'rendered'
                    ? 'border-slate-200/90 shadow-2xs'
                    : 'border-amber-300 bg-amber-50/30'
                }`}
              >
                {/* Header bar (simplified in option variant when read-only; caption-only in printMode) */}
                {printMode
                  ? displayCaption && (
                      <div className="px-3 py-1 bg-slate-50/70 border-b border-slate-100 text-[11px] font-medium text-slate-600">
                        {displayCaption}
                      </div>
                    )
                  : (!isOptionVariant || effectiveEditable) && (
                      <div className="px-3 py-1.5 bg-slate-50/80 border-b border-slate-100 flex flex-wrap items-center justify-between gap-1.5">
                        <div className="flex items-center gap-1.5 min-w-0">
                          {!isOptionVariant && (
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${badge.badgeClass}`}
                            >
                              {badge.label}
                            </span>
                          )}
                          {displayCaption && (
                            <span className="text-[11px] font-medium text-slate-600 truncate">
                              {displayCaption}
                            </span>
                          )}
                          {diag.referencedPath && diag.sourceType === 'includegraphics' && (
                            <code className="text-[10px] px-1.5 py-0.5 rounded bg-slate-200/70 text-slate-700 font-mono">
                              {diag.referencedPath}
                            </code>
                          )}
                        </div>

                        <div className="flex items-center gap-1">
                          {effectiveEditable && diag.status === 'rendered' && diag.imageUrl && (
                            <div
                              className="inline-flex items-center rounded-md border border-slate-200 bg-white overflow-hidden mr-0.5"
                              title="Kích thước hiển thị ảnh"
                            >
                              {(['sm', 'md', 'lg'] as const).map((sz) => (
                                <button
                                  key={sz}
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleChangeDisplaySize(diag.id, sz);
                                  }}
                                  className={`px-1.5 py-0.5 text-[10px] font-bold uppercase transition-colors ${
                                    (diag.displaySize || 'md') === sz
                                      ? 'bg-indigo-600 text-white'
                                      : 'text-slate-500 hover:bg-slate-100'
                                  }`}
                                >
                                  {sz === 'sm' ? 'S' : sz === 'md' ? 'M' : 'L'}
                                </button>
                              ))}
                            </div>
                          )}

                          {diag.status === 'rendered' && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setZoomedDiagram(diag);
                                setZoomScale(1.25);
                              }}
                              className="inline-flex items-center gap-1 px-1.5 py-1 rounded-lg text-[11px] font-semibold text-slate-600 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
                              title="Phóng to hình vẽ"
                            >
                              <Maximize2 className="w-3.5 h-3.5" />
                              {!compact && !isOptionVariant && <span>Phóng to</span>}
                            </button>
                          )}

                          {diag.rawSource && !effectiveEditable && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setShowRawSourceId(isShowingRaw ? null : diag.id);
                              }}
                              className="inline-flex items-center gap-1 px-1.5 py-1 rounded-lg text-[11px] font-semibold text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors"
                              title="Xem mã nguồn LaTeX/TikZ"
                            >
                              <Code2 className="w-3.5 h-3.5" />
                              {!compact && !isOptionVariant && <span>Mã nguồn</span>}
                            </button>
                          )}

                          {effectiveEditable && (
                            <>
                              {(diag.sourceType === 'tikz' ||
                                diag.sourceType === 'pgfplots' ||
                                Boolean(diag.rawSource)) && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (isEditingThisTikz) {
                                      setEditingTikzId(null);
                                    } else {
                                      setEditingTikzId(diag.id);
                                      setEditingTikzCode(diag.rawSource || '');
                                    }
                                  }}
                                  className={`inline-flex items-center gap-1 px-1.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                                    isEditingThisTikz
                                      ? 'bg-indigo-100 text-indigo-700'
                                      : 'text-slate-600 hover:text-indigo-600 hover:bg-indigo-50'
                                  }`}
                                >
                                  <Code2 className="w-3.5 h-3.5" />
                                  <span>Sửa mã TikZ</span>
                                </button>
                              )}

                              <button
                                type="button"
                                disabled={isUploadingThis}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  triggerImageUpload(diag.id);
                                }}
                                className="inline-flex items-center gap-1 px-1.5 py-1 rounded-lg text-[11px] font-semibold text-slate-600 hover:text-emerald-700 hover:bg-emerald-50 transition-colors disabled:opacity-50"
                                title="Thay thế hình ảnh này"
                              >
                                {isUploadingThis ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Upload className="w-3.5 h-3.5" />
                                )}
                                {!isOptionVariant && (
                                  <span>
                                    {diag.status === 'missing_asset'
                                      ? 'Tải ảnh còn thiếu'
                                      : 'Thay ảnh'}
                                  </span>
                                )}
                              </button>

                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleRemoveDiagram(diag.id);
                                }}
                                className="inline-flex items-center gap-1 px-1.5 py-1 rounded-lg text-[11px] font-semibold text-rose-600 hover:bg-rose-50 transition-colors"
                                title="Xóa hình ảnh này"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    )}

                {/* Body: Rendered SVG or Image */}
                <div
                  className={`${
                    isOptionVariant ? 'p-2' : 'p-3'
                  } flex flex-col items-center justify-center bg-white`}
                >
                  {diag.status === 'rendered' && diag.imageUrl ? (
                    <div
                      onClick={
                        printMode
                          ? undefined
                          : (e) => {
                              e.stopPropagation();
                              setZoomedDiagram(diag);
                              setZoomScale(1.25);
                            }
                      }
                      className={`${
                        printMode ? '' : 'cursor-zoom-in group'
                      } relative flex items-center justify-center max-w-full`}
                      title={printMode ? undefined : 'Bấm để phóng to hình ảnh'}
                    >
                      <SafeDiagramImage
                        diagram={diag}
                        printMode={printMode}
                        overrideUrl={
                          (diag.storagePath && resolvedUrlOverrides?.[diag.storagePath]) ||
                          (diag.imageUrl && resolvedUrlOverrides?.[diag.imageUrl]) ||
                          undefined
                        }
                        alt={displayCaption || 'Hình minh họa câu hỏi'}
                        className={`object-contain rounded-lg border border-slate-100 ${heightCls} max-w-full w-auto mx-auto ${
                          printMode ? '' : 'transition-transform group-hover:scale-[1.01]'
                        }`}
                      />
                    </div>
                  ) : diag.status === 'rendered' && diag.svgContent ? (
                    <div
                      onClick={
                        printMode
                          ? undefined
                          : (e) => {
                              e.stopPropagation();
                              setZoomedDiagram(diag);
                              setZoomScale(1.25);
                            }
                      }
                      className={`${
                        printMode ? '' : 'cursor-zoom-in'
                      } w-full flex items-center justify-center ${
                        printMode ? 'overflow-visible' : 'overflow-x-auto'
                      } py-1 ${compact || isOptionVariant ? 'max-h-52' : 'max-h-80'}`}
                      dangerouslySetInnerHTML={{
                        __html: sanitizeSvgContent(diag.svgContent),
                      }}
                    />
                  ) : (
                    /* Warning state: missing_asset or unsupported_tikz or error */
                    <div className="w-full p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 space-y-2.5">
                      <div className="flex items-start gap-2.5">
                        <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                        <div className="space-y-1 flex-1">
                          <p className="text-xs font-bold text-amber-900">
                            {diag.status === 'missing_asset'
                              ? `Chưa tìm thấy tệp hình ảnh "${diag.referencedPath || ''}"`
                              : 'Hình vẽ TikZ/LaTeX cần kiểm tra hoặc tải ảnh thay thế'}
                          </p>
                          <p className="text-xs text-amber-800 leading-relaxed">
                            {diag.warning ||
                              'Hệ thống đã giữ nguyên mã nguồn hình vẽ gốc để không làm mất dữ liệu.'}
                          </p>
                        </div>
                      </div>

                      {effectiveEditable && (
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <button
                            type="button"
                            disabled={isUploadingThis}
                            onClick={() => triggerImageUpload(diag.id)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-xs transition-colors"
                          >
                            {isUploadingThis ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Upload className="w-3.5 h-3.5" />
                            )}
                            <span>
                              {diag.status === 'missing_asset'
                                ? `Tải tệp "${diag.referencedPath}" lên ngay`
                                : 'Tải ảnh hình vẽ thay thế'}
                            </span>
                          </button>

                          {diag.rawSource && !isEditingThisTikz && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingTikzId(diag.id);
                                setEditingTikzCode(diag.rawSource || '');
                              }}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-amber-100 text-amber-900 border border-amber-300 text-xs font-semibold transition-colors"
                            >
                              <Code2 className="w-3.5 h-3.5" />
                              <span>Chỉnh sửa mã nguồn TikZ</span>
                            </button>
                          )}
                        </div>
                      )}

                      {diag.rawSource && !isEditingThisTikz && (
                        <pre className="p-2.5 rounded-lg bg-slate-900 text-slate-100 text-[11px] font-mono overflow-x-auto max-h-40">
                          {diag.rawSource}
                        </pre>
                      )}
                    </div>
                  )}

                  {/* Read-only raw source viewer when toggled */}
                  {isShowingRaw && diag.rawSource && !isEditingThisTikz && (
                    <div className="w-full mt-2 pt-2 border-t border-slate-100">
                      <div className="text-[11px] font-semibold text-slate-500 mb-1">
                        Mã nguồn LaTeX / TikZ gốc:
                      </div>
                      <pre className="p-2.5 rounded-lg bg-slate-900 text-slate-100 text-[11px] font-mono overflow-x-auto max-h-44">
                        {diag.rawSource}
                      </pre>
                    </div>
                  )}

                  {/* Interactive TikZ editor for Teacher */}
                  {effectiveEditable && isEditingThisTikz && (
                    <div className="w-full mt-3 pt-3 border-t border-slate-200 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                          <Code2 className="w-4 h-4 text-indigo-600" />
                          Chỉnh sửa mã TikZ / PGFPlots
                        </span>
                        <span className="text-[11px] text-slate-500">
                          Hỗ trợ \coordinate, \draw, \fill, \node, \begin&#123;axis&#125;, \addplot, \tkzTabInit
                        </span>
                      </div>
                      <textarea
                        value={editingTikzCode}
                        onChange={(e) => setEditingTikzCode(e.target.value)}
                        rows={6}
                        className="w-full p-2.5 rounded-xl border border-slate-300 font-mono text-xs bg-slate-900 text-emerald-300 focus:ring-2 focus:ring-indigo-500 outline-none"
                        placeholder="Nhập mã \begin{tikzpicture} ... \end{tikzpicture}"
                      />
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingTikzId(null)}
                          className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                        >
                          Đóng
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSaveTikzEdit(diag.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>Cập nhật & Vẽ lại SVG</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Unified Paste (Ctrl+V) + Drag & Drop + File Browse Upload Area */}
      {effectiveEditable && (
        <div
          tabIndex={0}
          onPaste={(e) => {
            void handlePaste(e, null);
          }}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`rounded-xl border border-dashed transition-all outline-none focus:ring-2 focus:ring-indigo-500/40 ${
            isDragOver
              ? 'border-indigo-500 bg-indigo-50/80'
              : 'border-slate-300 bg-white/80 hover:border-indigo-300'
          } ${isOptionVariant ? 'px-2.5 py-1.5' : 'p-3'}`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[11px] text-slate-600 min-w-0">
              <ClipboardPaste className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
              <span className="leading-snug">
                <strong className="text-slate-800">Dán ảnh (Ctrl+V / Cmd+V)</strong>
                {!isOptionVariant && ', kéo thả ảnh vào đây, hoặc chọn tệp (PNG, JPG, WebP)'}
                {isOptionVariant && ' · Kéo thả · Hoặc chọn ảnh'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              <button
                type="button"
                disabled={isUploading}
                onClick={() => triggerImageUpload(null)}
                className={`inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-semibold transition-colors disabled:opacity-50 ${
                  isOptionVariant ? 'px-2 py-1 text-[11px]' : 'px-2.5 py-1.5 text-xs'
                }`}
              >
                {uploadingTargetId === 'new_upload' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <ImageIcon className="w-3.5 h-3.5" />
                )}
                <span>{isOptionVariant ? 'Chọn ảnh' : 'Chọn tệp ảnh'}</span>
              </button>

              {showTikzButton && (
                <button
                  type="button"
                  onClick={handleAddTikzDiagram}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-purple-200 bg-purple-50 hover:bg-purple-100 text-purple-700 text-xs font-semibold transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>+ Hình TikZ</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Fullscreen Zoom Modal */}
      {zoomedDiagram && (
        <div
          className="fixed inset-0 z-[80] bg-slate-900/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={(e) => {
            e.stopPropagation();
            setZoomedDiagram(null);
          }}
        >
          <div
            className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-5xl w-full max-h-[92vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5 min-w-0">
                <Eye className="w-4 h-4 text-indigo-600 shrink-0" />
                <span className="font-bold text-sm text-slate-800 truncate">
                  {getDisplayCaption(zoomedDiagram.caption) || 'Xem chi tiết hình vẽ'}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setZoomScale((s) => Math.max(0.5, +(s - 0.25).toFixed(2)))}
                  className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700"
                  title="Thu nhỏ"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoomScale(1)}
                  className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-xs font-bold text-slate-700"
                >
                  {Math.round(zoomScale * 100)}%
                </button>
                <button
                  type="button"
                  onClick={() => setZoomScale((s) => Math.min(3.0, +(s + 0.25).toFixed(2)))}
                  className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700"
                  title="Phóng to"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoomedDiagram(null)}
                  className="ml-2 p-1.5 rounded-lg bg-slate-200/70 hover:bg-slate-300 text-slate-700"
                  title="Đóng"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto p-6 bg-slate-100/60 flex items-center justify-center min-h-[320px]">
              <div
                style={{
                  transform: `scale(${zoomScale})`,
                  transformOrigin: 'center center',
                }}
                className="transition-transform duration-150 bg-white p-6 rounded-2xl shadow-sm border border-slate-200/80"
              >
                {zoomedDiagram.imageUrl ? (
                  <SafeDiagramImage
                    diagram={zoomedDiagram}
                    alt={getDisplayCaption(zoomedDiagram.caption) || 'Hình phóng to'}
                    className="max-w-full max-h-[65vh] object-contain"
                  />
                ) : zoomedDiagram.svgContent ? (
                  <div
                    dangerouslySetInnerHTML={{
                      __html: sanitizeSvgContent(zoomedDiagram.svgContent),
                    }}
                  />
                ) : null}
              </div>
            </div>

            {zoomedDiagram.rawSource && (
              <div className="px-5 py-3 bg-slate-900 text-slate-200 border-t border-slate-800 max-h-36 overflow-y-auto">
                <div className="text-[11px] font-semibold text-slate-400 mb-1">
                  Mã nguồn LaTeX / TikZ gốc:
                </div>
                <pre className="text-xs font-mono text-emerald-300 whitespace-pre-wrap">
                  {zoomedDiagram.rawSource}
                </pre>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default DiagramRenderer;
