import React, { useRef } from 'react';
import { ImagePlus, Loader2 } from 'lucide-react';
import { QuestionDiagram } from '../../types';
import { useQuestionImagePaste } from '../../hooks/useQuestionImagePaste';
import {
  buildEffectiveDiagrams,
  computeImageUrlsFromDiagrams,
  DiagramRenderer,
  PasteUploadStatusBadge,
} from './DiagramRenderer';

export interface PasteableQuestionTextareaProps {
  value: string;
  onChange: (nextValue: string) => void;
  diagrams?: QuestionDiagram[];
  images?: string[];
  onMediaChange: (nextDiagrams: QuestionDiagram[], nextImages: string[]) => void;
  teacherId?: string;
  rows?: number;
  required?: boolean;
  placeholder?: string;
  className?: string;
  compactStatus?: boolean;
}

/**
 * Question statement textarea with direct Ctrl+V / Cmd+V clipboard image paste support.
 * Plain text and LaTeX paste normally; clipboard images upload through the shared storage
 * pipeline and attach to this question's diagrams/images without altering unrelated fields.
 */
export const PasteableQuestionTextarea: React.FC<PasteableQuestionTextareaProps> = ({
  value,
  onChange,
  diagrams,
  images,
  onMediaChange,
  teacherId = 'teacher_user',
  rows = 3,
  required = false,
  placeholder,
  className = '',
  compactStatus = false,
}) => {
  const diagramsRef = useRef(diagrams);
  const imagesRef = useRef(images);
  diagramsRef.current = diagrams;
  imagesRef.current = images;

  const {
    isUploading,
    uploadProgress,
    uploadError,
    canRetry,
    handlePaste,
    retryFailedUpload,
    clearError,
  } = useQuestionImagePaste({
    teacherId,
    allowSvg: false,
    onUploaded: (createdDiagrams) => {
      const current = buildEffectiveDiagrams(diagramsRef.current, imagesRef.current);
      const next = [...current, ...createdDiagrams];
      onMediaChange(next, computeImageUrlsFromDiagrams(next));
    },
  });

  return (
    <div className="space-y-1.5">
      <textarea
        rows={rows}
        required={required}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onPaste={(e) => {
          void handlePaste(e, null);
        }}
        placeholder={placeholder}
        className={className}
      />
      <PasteUploadStatusBadge
        isUploading={isUploading}
        uploadProgress={uploadProgress}
        uploadError={uploadError}
        canRetry={canRetry}
        onRetry={retryFailedUpload}
        onClearError={clearError}
        compact={compactStatus}
      />
    </div>
  );
};

export interface OptionImageInputProps {
  value: string;
  onChange: (nextValue: string) => void;
  diagrams?: QuestionDiagram[];
  onDiagramsChange: (nextDiagrams: QuestionDiagram[]) => void;
  teacherId?: string;
  required?: boolean;
  placeholder?: string;
  inputClassName?: string;
  optionLabel?: string;
  /** Render the inline preview/editor area beneath the input */
  showPreviewBelow?: boolean;
}

/**
 * Answer option / True-False statement input with targeted Ctrl+V / Cmd+V clipboard image paste,
 * quick file-browse button, immediate upload status + retry, and compact option image management.
 * Pasting while focused in this input inserts the image ONLY into this specific option.
 */
export const OptionImageInput: React.FC<OptionImageInputProps> = ({
  value,
  onChange,
  diagrams,
  onDiagramsChange,
  teacherId = 'teacher_user',
  required = false,
  placeholder,
  inputClassName = '',
  optionLabel,
  showPreviewBelow = true,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const diagramsRef = useRef<QuestionDiagram[]>(Array.isArray(diagrams) ? diagrams : []);
  diagramsRef.current = Array.isArray(diagrams) ? diagrams : [];

  const {
    isUploading,
    uploadProgress,
    uploadError,
    canRetry,
    uploadFiles,
    handlePaste,
    retryFailedUpload,
    clearError,
  } = useQuestionImagePaste({
    teacherId,
    allowSvg: true,
    onUploaded: (createdDiagrams) => {
      const next = [...diagramsRef.current, ...createdDiagrams];
      onDiagramsChange(next);
    },
  });

  const hasImages = Array.isArray(diagrams) && diagrams.length > 0;

  return (
    <div className="flex-1 min-w-0 space-y-1.5">
      <div className="flex items-center gap-1.5">
        <input
          type="text"
          required={required && !hasImages}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onPaste={(e) => {
            void handlePaste(e, null);
          }}
          placeholder={placeholder}
          className={inputClassName}
        />

        <input
          ref={fileInputRef}
          type="file"
          accept=".png,.jpg,.jpeg,.webp,.gif,.svg,image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
          multiple
          className="hidden"
          onChange={(e) => {
            const files = Array.from(e.target.files || []);
            if (files.length > 0) {
              void uploadFiles(files, { replaceDiagramId: null, source: 'file' });
            }
            if (fileInputRef.current) fileInputRef.current.value = '';
          }}
        />

        <button
          type="button"
          disabled={isUploading}
          onClick={() => fileInputRef.current?.click()}
          className={`p-1.5 rounded-lg border transition-colors shrink-0 disabled:opacity-50 ${
            hasImages
              ? 'border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
              : 'border-slate-200 bg-white text-slate-500 hover:text-indigo-600 hover:border-indigo-200 hover:bg-indigo-50/50'
          }`}
          title={`Thêm hoặc dán ảnh (Ctrl+V) vào ${optionLabel ? `phương án ${optionLabel}` : 'phương án này'}`}
        >
          {isUploading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <ImagePlus className="w-3.5 h-3.5" />
          )}
        </button>
      </div>

      <PasteUploadStatusBadge
        isUploading={isUploading}
        uploadProgress={uploadProgress}
        uploadError={uploadError}
        canRetry={canRetry}
        onRetry={retryFailedUpload}
        onClearError={clearError}
        compact
      />

      {showPreviewBelow && hasImages && (
        <DiagramRenderer
          diagrams={diagrams}
          editable
          compact
          variant="option"
          teacherId={teacherId}
          onChange={(nextDiagrams) => onDiagramsChange(nextDiagrams)}
        />
      )}
    </div>
  );
};
