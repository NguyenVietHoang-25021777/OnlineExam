import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Code2,
  Eye,
  Image as ImageIcon,
  Loader2,
  Maximize2,
  Plus,
  RefreshCw,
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
import { uploadDocumentFile } from '../../services/dbService';

interface DiagramRendererProps {
  diagrams?: QuestionDiagram[];
  images?: string[];
  editable?: boolean;
  compact?: boolean;
  teacherId?: string;
  onChange?: (nextDiagrams: QuestionDiagram[], nextImageUrls: string[]) => void;
  className?: string;
}

function buildEffectiveDiagrams(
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

function computeImageUrlsFromDiagrams(diagrams: QuestionDiagram[]): string[] {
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

export const DiagramRenderer: React.FC<DiagramRendererProps> = ({
  diagrams,
  images,
  editable = false,
  compact = false,
  teacherId = 'teacher_user',
  onChange,
  className = '',
}) => {
  const effectiveDiagrams = useMemo(
    () => buildEffectiveDiagrams(diagrams, images),
    [diagrams, images]
  );

  const [zoomedDiagram, setZoomedDiagram] = useState<QuestionDiagram | null>(null);
  const [zoomScale, setZoomScale] = useState<number>(1.25);
  const [editingTikzId, setEditingTikzId] = useState<string | null>(null);
  const [editingTikzCode, setEditingTikzCode] = useState<string>('');
  const [showRawSourceId, setShowRawSourceId] = useState<string | null>(null);
  const [uploadingTargetId, setUploadingTargetId] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pendingReplaceIdRef = useRef<string | null>(null);

  if (effectiveDiagrams.length === 0 && !editable) {
    return null;
  }

  const emitUpdate = (nextList: QuestionDiagram[]) => {
    if (!onChange) return;
    onChange(nextList, computeImageUrlsFromDiagrams(nextList));
  };

  const triggerImageUpload = (targetDiagramId: string | null) => {
    pendingReplaceIdRef.current = targetDiagramId;
    setUploadError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const targetId = pendingReplaceIdRef.current;
    setUploadingTargetId(targetId || 'new_upload');
    setUploadError(null);

    try {
      const nextList = [...effectiveDiagrams];

      for (const file of files) {
        const uploaded = await uploadDocumentFile(teacherId, file);
        if (targetId) {
          const idx = nextList.findIndex((d) => d.id === targetId);
          if (idx !== -1) {
            nextList[idx] = {
              ...nextList[idx],
              imageUrl: uploaded.fileUrl,
              fileId: uploaded.fileId,
              storagePath: uploaded.storagePath,
              status: 'rendered',
              warning: undefined,
            };
          }
        } else {
          nextList.push({
            id: `diag_img_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            sourceType: 'uploaded_image',
            imageUrl: uploaded.fileUrl,
            fileId: uploaded.fileId,
            storagePath: uploaded.storagePath,
            referencedPath: file.name,
            caption: `Hình minh họa (${file.name})`,
            status: 'rendered',
          });
        }
      }

      emitUpdate(nextList);
    } catch (err: any) {
      setUploadError(err?.message || 'Không thể tải hình ảnh lên hệ thống lưu trữ.');
    } finally {
      setUploadingTargetId(null);
      pendingReplaceIdRef.current = null;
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

  const handleRemoveDiagram = (diagramId: string) => {
    const nextList = effectiveDiagrams.filter((d) => d.id !== diagramId);
    emitUpdate(nextList);
  };

  return (
    <div className={`space-y-3 ${className}`}>
      <input
        ref={fileInputRef}
        type="file"
        accept=".png,.jpg,.jpeg,.svg,.webp,.gif"
        multiple={!pendingReplaceIdRef.current}
        className="hidden"
        onChange={handleFileChange}
      />

      {uploadError && (
        <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            {uploadError}
          </span>
          <button
            type="button"
            onClick={() => setUploadError(null)}
            className="text-rose-500 hover:text-rose-700 font-bold"
          >
            ✕
          </button>
        </div>
      )}

      {effectiveDiagrams.length > 0 && (
        <div
          className={`grid gap-3 ${
            effectiveDiagrams.length > 1 && !compact
              ? 'grid-cols-1 md:grid-cols-2'
              : 'grid-cols-1'
          }`}
        >
          {effectiveDiagrams.map((diag, idx) => {
            const badge = getSourceBadge(diag.sourceType);
            const isEditingThisTikz = editingTikzId === diag.id;
            const isShowingRaw = showRawSourceId === diag.id;
            const isUploadingThis = uploadingTargetId === diag.id;

            return (
              <div
                key={diag.id || idx}
                className={`rounded-2xl border bg-white overflow-hidden transition-all ${
                  diag.status === 'rendered'
                    ? 'border-slate-200/90 shadow-xs'
                    : 'border-amber-300 bg-amber-50/30'
                }`}
              >
                {/* Header bar */}
                <div className="px-3.5 py-2 bg-slate-50/80 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`text-[11px] font-bold px-2 py-0.5 rounded-md border ${badge.badgeClass}`}
                    >
                      {badge.label}
                    </span>
                    {diag.caption && (
                      <span className="text-xs font-medium text-slate-600 truncate">
                        {diag.caption}
                      </span>
                    )}
                    {diag.referencedPath && diag.sourceType === 'includegraphics' && (
                      <code className="text-[11px] px-1.5 py-0.5 rounded bg-slate-200/70 text-slate-700 font-mono">
                        {diag.referencedPath}
                      </code>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    {diag.status === 'rendered' && (
                      <button
                        type="button"
                        onClick={() => {
                          setZoomedDiagram(diag);
                          setZoomScale(1.25);
                        }}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-semibold text-slate-600 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
                        title="Phóng to hình vẽ"
                      >
                        <Maximize2 className="w-3.5 h-3.5" />
                        {!compact && <span>Phóng to</span>}
                      </button>
                    )}

                    {diag.rawSource && !editable && (
                      <button
                        type="button"
                        onClick={() =>
                          setShowRawSourceId(isShowingRaw ? null : diag.id)
                        }
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-semibold text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors"
                        title="Xem mã nguồn LaTeX/TikZ"
                      >
                        <Code2 className="w-3.5 h-3.5" />
                        {!compact && <span>Mã nguồn</span>}
                      </button>
                    )}

                    {editable && (
                      <>
                        {(diag.sourceType === 'tikz' ||
                          diag.sourceType === 'pgfplots' ||
                          Boolean(diag.rawSource)) && (
                          <button
                            type="button"
                            onClick={() => {
                              if (isEditingThisTikz) {
                                setEditingTikzId(null);
                              } else {
                                setEditingTikzId(diag.id);
                                setEditingTikzCode(diag.rawSource || '');
                              }
                            }}
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-semibold transition-colors ${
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
                          onClick={() => triggerImageUpload(diag.id)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-semibold text-slate-600 hover:text-emerald-700 hover:bg-emerald-50 transition-colors disabled:opacity-50"
                          title="Tải ảnh lên để thay thế hoặc bổ sung cho hình vẽ này"
                        >
                          {isUploadingThis ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Upload className="w-3.5 h-3.5" />
                          )}
                          <span>
                            {diag.status === 'missing_asset'
                              ? 'Tải ảnh còn thiếu'
                              : 'Thay ảnh'}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleRemoveDiagram(diag.id)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 transition-colors"
                          title="Xóa hình vẽ này"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Body: Rendered SVG or Image */}
                <div className="p-3 flex flex-col items-center justify-center bg-white">
                  {diag.status === 'rendered' && diag.imageUrl ? (
                    <div
                      onClick={() => {
                        setZoomedDiagram(diag);
                        setZoomScale(1.25);
                      }}
                      className="cursor-zoom-in group relative flex items-center justify-center max-w-full"
                    >
                      <img
                        src={diag.imageUrl}
                        alt={diag.caption || 'Hình minh họa toán học'}
                        className={`object-contain rounded-lg border border-slate-100 ${
                          compact ? 'max-h-48' : 'max-h-72'
                        } w-auto mx-auto transition-transform group-hover:scale-[1.01]`}
                      />
                    </div>
                  ) : diag.status === 'rendered' && diag.svgContent ? (
                    <div
                      onClick={() => {
                        setZoomedDiagram(diag);
                        setZoomScale(1.25);
                      }}
                      className={`cursor-zoom-in w-full flex items-center justify-center overflow-x-auto py-1 ${
                        compact ? 'max-h-56' : 'max-h-80'
                      }`}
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

                      {editable && (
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
                  {editable && isEditingThisTikz && (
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

      {/* Teacher Action Bar to add more diagrams/images */}
      {editable && (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            disabled={uploadingTargetId === 'new_upload'}
            onClick={() => triggerImageUpload(null)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-dashed border-indigo-300 bg-indigo-50/50 hover:bg-indigo-50 text-indigo-700 text-xs font-semibold transition-colors disabled:opacity-50"
          >
            {uploadingTargetId === 'new_upload' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <ImageIcon className="w-3.5 h-3.5" />
            )}
            <span>+ Thêm ảnh hình vẽ (PNG/JPG/SVG)</span>
          </button>

          <button
            type="button"
            onClick={handleAddTikzDiagram}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-dashed border-purple-300 bg-purple-50/50 hover:bg-purple-50 text-purple-700 text-xs font-semibold transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>+ Thêm hình vẽ TikZ / Đồ thị PGFPlots</span>
          </button>
        </div>
      )}

      {/* Fullscreen Zoom Modal */}
      {zoomedDiagram && (
        <div
          className="fixed inset-0 z-[80] bg-slate-900/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setZoomedDiagram(null)}
        >
          <div
            className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-5xl w-full max-h-[92vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5 min-w-0">
                <Eye className="w-4 h-4 text-indigo-600 shrink-0" />
                <span className="font-bold text-sm text-slate-800 truncate">
                  {zoomedDiagram.caption || 'Xem chi tiết hình vẽ toán học'}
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
                  <img
                    src={zoomedDiagram.imageUrl}
                    alt={zoomedDiagram.caption || 'Hình phóng to'}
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
