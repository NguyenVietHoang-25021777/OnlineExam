import React, { useCallback, useRef, useState } from 'react';
import { QuestionDiagram } from '../types';
import { uploadQuestionImage } from '../services/dbService';
import {
  createPasteDeduplicator,
  extractClipboardImageFiles,
  MAX_QUESTION_IMAGE_BYTES,
  validateImageFile,
} from '../utils/clipboardImage';

export interface PendingRetryBatch {
  files: File[];
  targetDiagramId: string | null;
  source: 'paste' | 'drop' | 'file';
}

export interface UseQuestionImagePasteOptions {
  teacherId?: string;
  allowSvg?: boolean;
  onUploaded: (
    uploadedDiagrams: QuestionDiagram[],
    replaceDiagramId: string | null
  ) => void;
}

export function buildUploadedQuestionDiagram(
  uploaded: { fileId: string; fileUrl: string; storagePath: string },
  file: File,
  source: 'paste' | 'drop' | 'file'
): QuestionDiagram {
  const isClipboard = source === 'paste' || file.name.startsWith('clipboard-image-');
  return {
    id: `diag_img_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    sourceType: 'uploaded_image',
    imageUrl: uploaded.fileUrl,
    fileId: uploaded.fileId,
    storagePath: uploaded.storagePath,
    referencedPath: file.name,
    caption: isClipboard ? 'Ảnh dán từ clipboard' : `Hình minh họa (${file.name})`,
    status: 'rendered',
    displaySize: 'md',
  };
}

/**
 * Shared hook that handles Ctrl+V / Cmd+V clipboard image pasting, drag-and-drop,
 * and file-picker uploads through SmartExam's existing storage pipeline, with
 * immediate progress state, duplicate-paste suppression, and non-destructive retry.
 */
export function useQuestionImagePaste({
  teacherId = 'teacher_user',
  allowSvg = true,
  onUploaded,
}: UseQuestionImagePasteOptions) {
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [uploadingTargetId, setUploadingTargetId] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [failedBatch, setFailedBatch] = useState<PendingRetryBatch | null>(null);
  const [lastPasteSuccessAt, setLastPasteSuccessAt] = useState<number | null>(null);

  const deduplicatorRef = useRef(createPasteDeduplicator(900));
  const isUploadingRef = useRef(false);
  const onUploadedRef = useRef(onUploaded);
  onUploadedRef.current = onUploaded;

  const uploadFiles = useCallback(
    async (
      files: File[],
      options?: {
        replaceDiagramId?: string | null;
        source?: 'paste' | 'drop' | 'file';
      }
    ): Promise<boolean> => {
      if (!files || files.length === 0) return false;
      if (isUploadingRef.current) return false;

      const replaceDiagramId = options?.replaceDiagramId ?? null;
      const source = options?.source ?? 'file';

      setUploadError(null);
      setFailedBatch(null);

      // Validate all files before uploading so invalid files fail fast with clear messaging
      const validatedFiles: File[] = [];
      for (const file of files) {
        const check = await validateImageFile(file, {
          allowSvg: source === 'paste' ? false : allowSvg,
          allowGif: true,
          maxBytes: MAX_QUESTION_IMAGE_BYTES,
        });
        if (!check.valid) {
          setUploadError(
            check.error || 'Hình ảnh không hợp lệ. Vui lòng dùng PNG, JPEG hoặc WebP (tối đa 10MB).'
          );
          return false;
        }
        validatedFiles.push(file);
      }

      isUploadingRef.current = true;
      setIsUploading(true);
      setUploadProgress(5);
      setUploadingTargetId(replaceDiagramId || 'new_upload');

      try {
        const createdDiagrams: QuestionDiagram[] = [];
        const total = validatedFiles.length;

        for (let idx = 0; idx < total; idx++) {
          const file = validatedFiles[idx];
          const uploaded = await uploadQuestionImage(
            teacherId,
            file,
            (pct) => {
              const overall = Math.round(((idx + pct / 100) / total) * 100);
              setUploadProgress(Math.max(5, Math.min(99, overall)));
            },
            { allowSvg: source === 'paste' ? false : allowSvg, allowGif: true }
          );

          createdDiagrams.push(buildUploadedQuestionDiagram(uploaded, file, source));
        }

        setUploadProgress(100);
        onUploadedRef.current(createdDiagrams, replaceDiagramId);
        if (source === 'paste') {
          setLastPasteSuccessAt(Date.now());
        }
        return true;
      } catch (err: any) {
        // Retain captured image files so user can click Retry without retaking the screenshot
        setFailedBatch({
          files: validatedFiles,
          targetDiagramId: replaceDiagramId,
          source,
        });
        setUploadError(
          err?.message || 'Không thể tải hình ảnh lên kho lưu trữ. Vui lòng thử lại.'
        );
        return false;
      } finally {
        isUploadingRef.current = false;
        setIsUploading(false);
        setUploadingTargetId(null);
      }
    },
    [teacherId, allowSvg]
  );

  const handlePaste = useCallback(
    async (
      e: React.ClipboardEvent,
      replaceDiagramId: string | null = null
    ): Promise<boolean> => {
      const extracted = extractClipboardImageFiles(e.clipboardData);

      // Plain text or unrelated non-image paste: do not intercept!
      if (extracted.imageFiles.length === 0 && extracted.rejectedErrors.length === 0) {
        return false;
      }

      if (extracted.imageFiles.length === 0 && extracted.rejectedErrors.length > 0) {
        if (!extracted.hasPlainText) {
          e.preventDefault();
        }
        e.stopPropagation();
        setUploadError(extracted.rejectedErrors[0]);
        return false;
      }

      // Stop bubbling to parent paste handlers so image is inserted ONLY into the focused field/option
      e.stopPropagation();

      // Prevent default only if clipboard has no plain text (preserves normal text pasting on mixed text+image)
      if (extracted.shouldPreventDefault) {
        e.preventDefault();
      }

      if (deduplicatorRef.current.isDuplicate(extracted.imageFiles)) {
        return false;
      }

      if (extracted.rejectedErrors.length > 0) {
        setUploadError(extracted.rejectedErrors[0]);
      }

      return uploadFiles(extracted.imageFiles, {
        replaceDiagramId,
        source: 'paste',
      });
    },
    [uploadFiles]
  );

  const retryFailedUpload = useCallback(async () => {
    if (!failedBatch) return false;
    const batch = failedBatch;
    return uploadFiles(batch.files, {
      replaceDiagramId: batch.targetDiagramId,
      source: batch.source,
    });
  }, [failedBatch, uploadFiles]);

  const clearError = useCallback(() => {
    setUploadError(null);
    setFailedBatch(null);
  }, []);

  return {
    isUploading,
    uploadProgress,
    uploadingTargetId,
    uploadError,
    canRetry: Boolean(failedBatch && failedBatch.files.length > 0),
    lastPasteSuccessAt,
    uploadFiles,
    handlePaste,
    retryFailedUpload,
    clearError,
  };
}
