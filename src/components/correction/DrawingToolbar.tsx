import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Circle,
  Eraser,
  Grid3x3,
  Hand,
  Highlighter,
  Lasso,
  Minus,
  MoveVertical,
  PenTool,
  Redo2,
  RotateCcw,
  ShieldCheck,
  Square,
  Type,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  CorrectionActiveTool,
  CorrectionToolSettings,
  PaperBackgroundStyle,
} from '../../types/correction';
import {
  HIGHLIGHTER_COLOR_SWATCHES,
  HIGHLIGHTER_WIDTH_PRESETS,
  MAX_WORKSPACE_ZOOM,
  MIN_WORKSPACE_ZOOM,
  PEN_COLOR_SWATCHES,
  PEN_WIDTH_PRESETS,
  SHAPE_WIDTH_PRESETS,
  TEXT_FONT_SIZE_PRESETS,
} from '../../utils/inkEngine';

export type ToolbarDockPosition = 'bottom' | 'top';

export interface DrawingToolbarProps {
  settings: CorrectionToolSettings;
  onChangeSettings: (patch: Partial<CorrectionToolSettings>) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  zoomLevel: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onZoomReset: () => void;
  paperStyle: PaperBackgroundStyle;
  onChangePaperStyle: (style: PaperBackgroundStyle) => void;
  palmRejectionEnabled: boolean;
  onTogglePalmRejection: () => void;
  dockPosition: ToolbarDockPosition;
  onToggleDockPosition: () => void;
}

type OpenPopover = null | 'style' | 'shapes' | 'paper';

const SHAPE_TOOLS: Array<{
  id: 'line' | 'arrow' | 'rect' | 'ellipse';
  label: string;
  shortcut: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'line', label: 'Đoạn thẳng', shortcut: 'L', icon: Minus },
  { id: 'arrow', label: 'Mũi tên', shortcut: 'A', icon: ArrowUpRight },
  { id: 'rect', label: 'Hình chữ nhật', shortcut: 'R', icon: Square },
  { id: 'ellipse', label: 'Hình tròn / Elip', shortcut: 'O', icon: Circle },
];

const PAPER_STYLES: Array<{ id: PaperBackgroundStyle; label: string }> = [
  { id: 'lined', label: 'Kẻ ngang (Mặc định)' },
  { id: 'grid', label: 'Ô ly vuông' },
  { id: 'dot', label: 'Chấm bi' },
  { id: 'blank', label: 'Giấy trắng' },
];

export const DrawingToolbar: React.FC<DrawingToolbarProps> = ({
  settings,
  onChangeSettings,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  zoomLevel,
  onZoomIn,
  onZoomOut,
  onZoomReset,
  paperStyle,
  onChangePaperStyle,
  palmRejectionEnabled,
  onTogglePalmRejection,
  dockPosition,
  onToggleDockPosition,
}) => {
  const [openPopover, setOpenPopover] = useState<OpenPopover>(null);
  const toolbarRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!openPopover) return;
    const onPointerDown = (e: PointerEvent) => {
      if (toolbarRef.current && !toolbarRef.current.contains(e.target as Node)) {
        setOpenPopover(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenPopover(null);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [openPopover]);

  const activeTool = settings.activeTool;
  const isShapeActive =
    activeTool === 'line' ||
    activeTool === 'arrow' ||
    activeTool === 'rect' ||
    activeTool === 'ellipse';

  // Determine active color & size controls based on active tool
  const styleContext =
    activeTool === 'highlighter'
      ? {
          kind: 'highlighter' as const,
          color: settings.highlighterColor,
          size: settings.highlighterWidth,
          minSize: 8,
          maxSize: 44,
          step: 2,
          unit: 'px',
          sizeLabel: 'Độ rộng dạ quang',
          swatches: HIGHLIGHTER_COLOR_SWATCHES,
          presets: HIGHLIGHTER_WIDTH_PRESETS,
          onColor: (c: string) => onChangeSettings({ highlighterColor: c }),
          onSize: (n: number) => onChangeSettings({ highlighterWidth: n }),
        }
      : isShapeActive
      ? {
          kind: 'shape' as const,
          color: settings.shapeColor,
          size: settings.shapeWidth,
          minSize: 1,
          maxSize: 12,
          step: 0.5,
          unit: 'px',
          sizeLabel: 'Độ dày nét hình',
          swatches: PEN_COLOR_SWATCHES,
          presets: SHAPE_WIDTH_PRESETS,
          onColor: (c: string) => onChangeSettings({ shapeColor: c }),
          onSize: (n: number) => onChangeSettings({ shapeWidth: n }),
        }
      : activeTool === 'text'
      ? {
          kind: 'text' as const,
          color: settings.textColor,
          size: settings.textFontSize,
          minSize: 12,
          maxSize: 44,
          step: 2,
          unit: 'px',
          sizeLabel: 'Cỡ chữ',
          swatches: PEN_COLOR_SWATCHES,
          presets: TEXT_FONT_SIZE_PRESETS,
          onColor: (c: string) => onChangeSettings({ textColor: c }),
          onSize: (n: number) => onChangeSettings({ textFontSize: n }),
        }
      : {
          kind: 'pen' as const,
          color: settings.penColor,
          size: settings.penWidth,
          minSize: 1,
          maxSize: 14,
          step: 0.5,
          unit: 'px',
          sizeLabel: 'Độ dày ngòi bút',
          swatches: PEN_COLOR_SWATCHES,
          presets: PEN_WIDTH_PRESETS,
          onColor: (c: string) => onChangeSettings({ penColor: c }),
          onSize: (n: number) => onChangeSettings({ penWidth: n }),
        };

  const selectTool = (tool: CorrectionActiveTool) => {
    onChangeSettings({ activeTool: tool });
    if (openPopover === 'shapes') setOpenPopover(null);
  };

  const popoverPlacement =
    dockPosition === 'bottom' ? 'bottom-full mb-2.5' : 'top-full mt-2.5';

  const toolBtnClass = (selected: boolean) =>
    `inline-flex items-center justify-center w-9 h-9 rounded-xl transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-blue-600 ${
      selected
        ? 'bg-slate-900 text-white shadow-xs'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`;

  const ActiveShapeIcon =
    SHAPE_TOOLS.find((s) => s.id === activeTool)?.icon || Minus;

  const zoomPercent = Math.round(zoomLevel * 100);

  return (
    <div
      ref={toolbarRef}
      role="toolbar"
      aria-label="Thanh công cụ viết tay Chữa đề"
      className={`pointer-events-auto z-30 flex items-center justify-center px-2 ${
        dockPosition === 'bottom'
          ? 'fixed bottom-4 left-1/2 -translate-x-1/2 max-w-[calc(100vw-1.5rem)]'
          : 'sticky top-0 py-2 bg-[#ECEFF4]/90 backdrop-blur-xs border-b border-slate-200/80'
      }`}
    >
      <div className="relative flex items-center gap-1 px-2 py-1.5 rounded-2xl bg-white/95 backdrop-blur-md border border-slate-200/90 shadow-[0_6px_24px_rgba(15,23,42,0.10)] max-w-full overflow-x-auto no-scrollbar">
        {/* Core Ink Tools: Pen, Highlighter, Eraser, Select */}
        <button
          type="button"
          onClick={() => selectTool('pen')}
          aria-pressed={activeTool === 'pen'}
          title="Bút viết (P)"
          className={toolBtnClass(activeTool === 'pen')}
        >
          <PenTool className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => selectTool('highlighter')}
          aria-pressed={activeTool === 'highlighter'}
          title="Bút dạ quang (H)"
          className={toolBtnClass(activeTool === 'highlighter')}
        >
          <Highlighter className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => selectTool('eraser')}
          aria-pressed={activeTool === 'eraser'}
          title="Tẩy nét (E)"
          className={toolBtnClass(activeTool === 'eraser')}
        >
          <Eraser className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => selectTool('select')}
          aria-pressed={activeTool === 'select'}
          title="Chọn & di chuyển nét (S)"
          className={toolBtnClass(activeTool === 'select')}
        >
          <Lasso className="w-4 h-4" />
        </button>

        <span className="h-5 w-px bg-slate-200 mx-0.5 shrink-0" aria-hidden="true" />

        {/* Geometric Shapes: inline on lg+, popover trigger on compact viewports */}
        <div className="hidden lg:flex items-center gap-0.5">
          {SHAPE_TOOLS.map(({ id, label, shortcut, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => selectTool(id)}
              aria-pressed={activeTool === id}
              title={`${label} (${shortcut}) — giữ Shift để căn chuẩn`}
              className={toolBtnClass(activeTool === id)}
            >
              <Icon className="w-4 h-4" />
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setOpenPopover((p) => (p === 'shapes' ? null : 'shapes'))}
          aria-expanded={openPopover === 'shapes'}
          aria-pressed={isShapeActive}
          title="Hình hình học (Đoạn thẳng, Mũi tên, Chữ nhật, Elip)"
          className={`lg:hidden ${toolBtnClass(isShapeActive)}`}
        >
          <ActiveShapeIcon className="w-4 h-4" />
        </button>

        {/* Text Annotation */}
        <button
          type="button"
          onClick={() => selectTool('text')}
          aria-pressed={activeTool === 'text'}
          title="Ghi chú chữ (T)"
          className={toolBtnClass(activeTool === 'text')}
        >
          <Type className="w-4 h-4" />
        </button>

        {/* Pan / Hand Navigation */}
        <button
          type="button"
          onClick={() => selectTool('pan')}
          aria-pressed={activeTool === 'pan'}
          title="Di chuyển trang không vẽ (M hoặc giữ Space)"
          className={toolBtnClass(activeTool === 'pan')}
        >
          <Hand className="w-4 h-4" />
        </button>

        <span className="h-5 w-px bg-slate-200 mx-0.5 shrink-0" aria-hidden="true" />

        {/* Color & Thickness Popover Trigger */}
        <button
          type="button"
          onClick={() => setOpenPopover((p) => (p === 'style' ? null : 'style'))}
          aria-expanded={openPopover === 'style'}
          title="Chọn màu mực và độ dày nét"
          className={`inline-flex items-center gap-1.5 h-9 px-2.5 rounded-xl border transition cursor-pointer shrink-0 ${
            openPopover === 'style'
              ? 'border-slate-400 bg-slate-100 text-slate-900'
              : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
          }`}
        >
          <span
            className="w-4 h-4 rounded-full border border-slate-300 shrink-0"
            style={{
              backgroundColor: styleContext.color,
              opacity: styleContext.kind === 'highlighter' ? 0.65 : 1,
            }}
          />
          <span className="text-[11px] font-medium tabular-nums whitespace-nowrap">
            {styleContext.size}
            {styleContext.unit}
          </span>
        </button>

        {/* Paper Ruling Style Popover Trigger */}
        <button
          type="button"
          onClick={() => setOpenPopover((p) => (p === 'paper' ? null : 'paper'))}
          aria-expanded={openPopover === 'paper'}
          title="Kiểu giấy nền"
          className={toolBtnClass(openPopover === 'paper')}
        >
          <Grid3x3 className="w-4 h-4" />
        </button>

        <span className="h-5 w-px bg-slate-200 mx-0.5 shrink-0" aria-hidden="true" />

        {/* Undo / Redo */}
        <button
          type="button"
          onClick={onUndo}
          disabled={!canUndo}
          title="Hoàn tác câu hiện tại (Ctrl+Z)"
          className="inline-flex items-center justify-center w-9 h-9 rounded-xl text-slate-600 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-35 disabled:cursor-not-allowed transition cursor-pointer shrink-0"
        >
          <Undo2 className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={onRedo}
          disabled={!canRedo}
          title="Làm lại câu hiện tại (Ctrl+Y)"
          className="inline-flex items-center justify-center w-9 h-9 rounded-xl text-slate-600 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-35 disabled:cursor-not-allowed transition cursor-pointer shrink-0"
        >
          <Redo2 className="w-4 h-4" />
        </button>

        <span className="h-5 w-px bg-slate-200 mx-0.5 shrink-0" aria-hidden="true" />

        {/* Zoom Controls */}
        <div className="inline-flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={onZoomOut}
            disabled={zoomLevel <= MIN_WORKSPACE_ZOOM + 0.001}
            title="Thu nhỏ (Ctrl+-)"
            className="inline-flex items-center justify-center w-8 h-9 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-35 disabled:cursor-not-allowed transition cursor-pointer"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onZoomReset}
            title="Đặt lại thu phóng 100% (Ctrl+0)"
            className="inline-flex items-center justify-center px-1.5 h-8 rounded-lg text-[11px] font-medium text-slate-700 hover:bg-slate-100 tabular-nums whitespace-nowrap transition cursor-pointer"
          >
            {zoomPercent}%
          </button>
          <button
            type="button"
            onClick={onZoomIn}
            disabled={zoomLevel >= MAX_WORKSPACE_ZOOM - 0.001}
            title="Phóng to (Ctrl++)"
            className="inline-flex items-center justify-center w-8 h-9 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-35 disabled:cursor-not-allowed transition cursor-pointer"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </div>

        <span className="h-5 w-px bg-slate-200 mx-0.5 shrink-0" aria-hidden="true" />

        {/* Palm Rejection Toggle */}
        <button
          type="button"
          onClick={onTogglePalmRejection}
          aria-pressed={palmRejectionEnabled}
          title={
            palmRejectionEnabled
              ? 'Chống tì tay đang bật (ưu tiên bút cảm ứng, bỏ qua chạm lòng bàn tay)'
              : 'Bật chế độ chống tì tay khi dùng bút cảm ứng'
          }
          className={`inline-flex items-center gap-1 h-9 px-2.5 rounded-xl text-[11px] font-medium whitespace-nowrap transition cursor-pointer shrink-0 ${
            palmRejectionEnabled
              ? 'bg-blue-50 text-blue-700 border border-blue-200'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden xl:inline">Chống tì tay</span>
        </button>

        {/* Dock Position Toggle (Floating Bottom <-> Top Docked) */}
        <button
          type="button"
          onClick={onToggleDockPosition}
          title={
            dockPosition === 'bottom'
              ? 'Ghim thanh công cụ lên phía trên'
              : 'Thả nổi thanh công cụ phía dưới'
          }
          className="inline-flex items-center justify-center w-8 h-9 rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition cursor-pointer shrink-0"
        >
          <MoveVertical className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Popover: Color & Thickness / Font Size */}
      {openPopover === 'style' && (
        <div
          className={`absolute ${popoverPlacement} w-64 p-3.5 rounded-xl bg-white border border-slate-200 shadow-xl space-y-3 z-40`}
        >
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-medium text-slate-700">
              <span>Màu sắc</span>
              <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-500 cursor-pointer">
                <span>Tùy chọn</span>
                <input
                  type="color"
                  value={styleContext.color}
                  onChange={(e) => styleContext.onColor(e.target.value)}
                  className="w-5 h-5 rounded border border-slate-200 cursor-pointer p-0 bg-transparent"
                  aria-label="Chọn màu tùy chỉnh"
                />
              </label>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {styleContext.swatches.map((swatch) => {
                const isSelected =
                  styleContext.color.toLowerCase() === swatch.hex.toLowerCase();
                return (
                  <button
                    key={swatch.hex}
                    type="button"
                    onClick={() => styleContext.onColor(swatch.hex)}
                    title={swatch.label}
                    aria-label={swatch.label}
                    aria-pressed={isSelected}
                    className={`w-7 h-7 rounded-full border transition cursor-pointer ${
                      isSelected
                        ? 'ring-2 ring-slate-900 ring-offset-2 border-white'
                        : 'border-slate-300 hover:scale-105'
                    }`}
                    style={{ backgroundColor: swatch.hex }}
                  />
                );
              })}
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between text-xs text-slate-700">
              <span className="font-medium">{styleContext.sizeLabel}</span>
              <span className="tabular-nums text-slate-500">
                {styleContext.size} {styleContext.unit}
              </span>
            </div>
            <input
              type="range"
              min={styleContext.minSize}
              max={styleContext.maxSize}
              step={styleContext.step}
              value={styleContext.size}
              onChange={(e) => styleContext.onSize(Number(e.target.value))}
              aria-label={styleContext.sizeLabel}
              className="w-full accent-slate-900 cursor-pointer"
            />
            <div className="flex items-center justify-between gap-1.5">
              {styleContext.presets.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => styleContext.onSize(preset)}
                  className={`flex-1 py-1 rounded-lg text-[11px] font-medium tabular-nums transition cursor-pointer ${
                    Math.abs(styleContext.size - preset) < 0.01
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Popover: Compact Shape Picker (for screens < lg) */}
      {openPopover === 'shapes' && (
        <div
          className={`absolute ${popoverPlacement} p-2 rounded-xl bg-white border border-slate-200 shadow-xl flex items-center gap-1 z-40`}
        >
          {SHAPE_TOOLS.map(({ id, label, shortcut, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => selectTool(id)}
              aria-pressed={activeTool === id}
              title={`${label} (${shortcut})`}
              className={`inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                activeTool === id
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      )}

      {/* Popover: Paper Background Style */}
      {openPopover === 'paper' && (
        <div
          className={`absolute ${popoverPlacement} w-44 p-1.5 rounded-xl bg-white border border-slate-200 shadow-xl space-y-0.5 z-40`}
        >
          <div className="px-2.5 py-1 text-[11px] font-medium text-slate-400">
            Kiểu nền giấy
          </div>
          {PAPER_STYLES.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                onChangePaperStyle(opt.id);
                setOpenPopover(null);
              }}
              aria-pressed={paperStyle === opt.id}
              className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                paperStyle === opt.id
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              {opt.label}
            </button>
          ))}
          {zoomLevel !== 1 && (
            <button
              type="button"
              onClick={() => {
                onZoomReset();
                setOpenPopover(null);
              }}
              className="w-full mt-1 pt-1.5 border-t border-slate-100 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Thu phóng 100%</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};
