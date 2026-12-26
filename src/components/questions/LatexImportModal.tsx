import React, { useMemo, useRef, useState } from 'react';
import JSZip from 'jszip';
import * as pdfjsLib from 'pdfjs-dist';
import {
  AlertTriangle,
  Archive,
  ArrowDown,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  Code2,
  Eye,
  FileCode,
  FileImage,
  Image as ImageIcon,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import {
  ExtractedQuestionDraft,
  Question,
  QuestionDiagram,
  QuestionType,
  SharedStimulusGroup,
  StandardExamSectionId,
  Subject,
  TrueFalseStatementKey,
} from '../../types';
import { auth } from '../../firebase/config';
import {
  LatexAssetMap,
  parseLatexDeterministic,
  SAMPLE_STANDARD_LATEX_SOURCE,
  validateLatexSnippet,
} from '../../utils/latexParser';
import {
  extractAndRenderLatexDiagrams,
  svgToDataUrl,
} from '../../utils/tikzRenderer';
import {
  ensureFourStatements,
  TRUE_FALSE_STATEMENT_KEYS,
  validateShortAnswerInput,
} from '../../utils/examStandard';
import {
  deleteStimulusGroupKeepQuestions,
  syncQuestionsAndStimulusGroups,
  updateStimulusGroup,
} from '../../utils/sharedStimulus';
import { uploadDocumentFile } from '../../services/dbService';
import { MathRenderer } from '../common/MathRenderer';
import { DiagramRenderer } from '../common/DiagramRenderer';
import {
  OptionImageInput,
  PasteableQuestionTextarea,
} from '../common/PasteableQuestionFields';

// Configure pdfjs worker using local Vite bundle URL
try {
  pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
    'pdfjs-dist/build/pdf.worker.min.mjs',
    import.meta.url
  ).toString();
} catch {
  // Fallback if environment does not support import.meta.url worker resolution
}

interface LatexImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  subjects?: Subject[];
  defaultSubjectId?: string;
  defaultGrade?: string;
  mode?: 'question_bank' | 'exam_editor';
  onImportQuestions: (
    questions: Partial<Question>[],
    action?: 'save_bank' | 'create_exam',
    stimulusGroups?: SharedStimulusGroup[]
  ) => Promise<void> | void;
}

/**
 * Crops a normalized [ymin, xmin, ymax, xmax] (0..1000) bounding box from a source canvas
 * and returns a PNG File object ready for private storage upload.
 */
async function cropBoundingBoxFromCanvas(
  sourceCanvas: HTMLCanvasElement,
  box2d: [number, number, number, number],
  fileName: string
): Promise<File | null> {
  const [ymin, xmin, ymax, xmax] = box2d;
  const W = sourceCanvas.width;
  const H = sourceCanvas.height;
  if (W <= 0 || H <= 0) return null;

  // Add a small 1.5% safety margin around the bounding box so labels at edges are never clipped
  const padX = Math.round(W * 0.015);
  const padY = Math.round(H * 0.015);

  const sx = Math.max(0, Math.floor((xmin / 1000) * W) - padX);
  const sy = Math.max(0, Math.floor((ymin / 1000) * H) - padY);
  const ex = Math.min(W, Math.ceil((xmax / 1000) * W) + padX);
  const ey = Math.min(H, Math.ceil((ymax / 1000) * H) + padY);

  const cropW = Math.max(32, ex - sx);
  const cropH = Math.max(32, ey - sy);

  const cropCanvas = document.createElement('canvas');
  cropCanvas.width = cropW;
  cropCanvas.height = cropH;
  const ctx = cropCanvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, cropW, cropH);
  ctx.drawImage(sourceCanvas, sx, sy, cropW, cropH, 0, 0, cropW, cropH);

  return new Promise<File | null>((resolve) => {
    cropCanvas.toBlob((blob) => {
      if (!blob) {
        resolve(null);
        return;
      }
      resolve(new File([blob], fileName, { type: 'image/png' }));
    }, 'image/png');
  });
}

export const LatexImportModal: React.FC<LatexImportModalProps> = ({
  isOpen,
  onClose,
  subjects = [],
  defaultSubjectId = '',
  defaultGrade = '12',
  mode = 'question_bank',
  onImportQuestions,
}) => {
  const [step, setStep] = useState<'input' | 'review'>('input');
  const [latexSource, setLatexSource] = useState<string>('');
  const [uploadedFileName, setUploadedFileName] = useState<string>('');
  const [subjectId, setSubjectId] = useState<string>(
    defaultSubjectId || subjects[0]?.id || 'math'
  );
  const [grade, setGrade] = useState<string>(defaultGrade || '12');
  const [useAiAssist, setUseAiAssist] = useState<boolean>(false);

  // Asset map for \includegraphics{...} and ZIP packages
  const [assetUrlMap, setAssetUrlMap] = useState<LatexAssetMap>({});
  const [uploadedAssetsList, setUploadedAssetsList] = useState<
    Array<{ path: string; url: string; fileId?: string }>
  >([]);

  const [isConverting, setIsConverting] = useState<boolean>(false);
  const [conversionStatusText, setConversionStatusText] = useState<string>('');
  const [isUploadingAssets, setIsUploadingAssets] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [globalWarnings, setGlobalWarnings] = useState<string[]>([]);

  const [drafts, setDrafts] = useState<ExtractedQuestionDraft[]>([]);
  const [stimulusGroups, setStimulusGroups] = useState<SharedStimulusGroup[]>([]);
  const [activeFilterSection, setActiveFilterSection] = useState<
    'all' | StandardExamSectionId
  >('all');

  const texFileInputRef = useRef<HTMLInputElement>(null);
  const zipFileInputRef = useRef<HTMLInputElement>(null);
  const imageAssetsInputRef = useRef<HTMLInputElement>(null);
  const visualDocInputRef = useRef<HTMLInputElement>(null);

  // Live preview of diagrams detected in Step 1 LaTeX source
  const liveStep1Preview = useMemo(() => {
    if (!latexSource.trim()) {
      return { cleanedText: '', diagrams: [] as QuestionDiagram[], warnings: [] as string[] };
    }
    return extractAndRenderLatexDiagrams(latexSource, 1, assetUrlMap);
  }, [latexSource, assetUrlMap]);

  if (!isOpen) return null;

  const registerUploadedAsset = (
    relativePath: string,
    uploaded: { fileId: string; fileUrl: string; storagePath: string }
  ) => {
    const cleanRel = relativePath.replace(/\\/g, '/').replace(/^\.\//, '');
    const baseName = cleanRel.split('/').pop() || cleanRel;
    const entry = {
      url: uploaded.fileUrl,
      fileId: uploaded.fileId,
      storagePath: uploaded.storagePath,
      name: baseName,
    };

    setAssetUrlMap((prev) => ({
      ...prev,
      [cleanRel]: entry,
      [baseName]: entry,
    }));

    setUploadedAssetsList((prev) => {
      const filtered = prev.filter((item) => item.path !== cleanRel);
      return [...filtered, { path: cleanRel, url: uploaded.fileUrl, fileId: uploaded.fileId }];
    });
  };

  // Handle .tex or .zip upload
  const handleTexOrZipFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorBanner(null);

    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (ext === 'zip') {
      await handleZipPackageUpload(file);
      if (texFileInputRef.current) texFileInputRef.current.value = '';
      return;
    }

    if (ext !== 'tex' && ext !== 'txt' && ext !== 'latex') {
      setErrorBanner('Vui lòng chọn tệp .tex, .latex, .txt hoặc gói .zip hợp lệ.');
      if (texFileInputRef.current) texFileInputRef.current.value = '';
      return;
    }

    try {
      const text = await file.text();
      setLatexSource(text);
      setUploadedFileName(file.name);
    } catch (err: any) {
      setErrorBanner(
        'Không thể đọc nội dung tệp .tex: ' + (err?.message || 'Lỗi đọc file.')
      );
    } finally {
      if (texFileInputRef.current) texFileInputRef.current.value = '';
    }
  };

  // Handle ZIP package (.tex + associated images in folders)
  const handleZipPackageUpload = async (zipFile: File) => {
    setErrorBanner(null);
    setIsUploadingAssets(true);
    setConversionStatusText(`Đang giải nén gói ${zipFile.name}...`);

    try {
      const zip = await JSZip.loadAsync(zipFile);
      let foundTexContent = '';
      let foundTexName = '';
      const imageEntries: Array<{ relativePath: string; entry: JSZip.JSZipObject }> = [];

      zip.forEach((relativePath, entry) => {
        if (entry.dir) return;
        // Skip macOS metadata files
        if (relativePath.includes('__MACOSX') || relativePath.startsWith('.')) return;

        const lower = relativePath.toLowerCase();
        if (
          !foundTexContent &&
          (lower.endsWith('.tex') || lower.endsWith('.latex'))
        ) {
          foundTexName = relativePath;
        } else if (/\.(png|jpg|jpeg|svg|webp|gif)$/i.test(lower)) {
          imageEntries.push({ relativePath, entry });
        }
      });

      if (foundTexName) {
        const texObj = zip.file(foundTexName);
        if (texObj) {
          foundTexContent = await texObj.async('string');
        }
      }

      if (!foundTexContent && imageEntries.length === 0) {
        throw new Error(
          'Gói ZIP không chứa tệp .tex hoặc hình ảnh hợp lệ (.png, .jpg, .svg).'
        );
      }

      // Upload all images found in the ZIP archive to SmartExam private storage
      let uploadedCount = 0;
      for (const item of imageEntries) {
        uploadedCount++;
        const baseName = item.relativePath.split('/').pop() || `image_${uploadedCount}.png`;
        setConversionStatusText(
          `Đang tải hình ảnh (${uploadedCount}/${imageEntries.length}): ${baseName}...`
        );
        const blob = await item.entry.async('blob');
        const ext = baseName.split('.').pop()?.toLowerCase() || 'png';
        const mime =
          ext === 'svg'
            ? 'image/svg+xml'
            : ext === 'jpg' || ext === 'jpeg'
            ? 'image/jpeg'
            : ext === 'webp'
            ? 'image/webp'
            : ext === 'gif'
            ? 'image/gif'
            : 'image/png';
        const imgFile = new File([blob], baseName, { type: mime });
        const uploaded = await uploadDocumentFile('teacher_user', imgFile);
        registerUploadedAsset(item.relativePath, uploaded);
      }

      if (foundTexContent) {
        setLatexSource(foundTexContent);
        setUploadedFileName(`${zipFile.name} (${foundTexName})`);
      }
    } catch (err: any) {
      setErrorBanner(
        err?.message || 'Không thể giải nén gói ZIP LaTeX. Vui lòng kiểm tra lại tệp .zip.'
      );
    } finally {
      setIsUploadingAssets(false);
      setConversionStatusText('');
      if (zipFileInputRef.current) zipFileInputRef.current.value = '';
    }
  };

  // Handle multiple external image files uploaded for \includegraphics{...}
  const handleExternalImagesUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    setErrorBanner(null);
    setIsUploadingAssets(true);

    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        setConversionStatusText(
          `Đang tải ảnh đính kèm (${i + 1}/${files.length}): ${file.name}...`
        );
        const uploaded = await uploadDocumentFile('teacher_user', file);
        registerUploadedAsset(file.name, uploaded);
      }
    } catch (err: any) {
      setErrorBanner(
        err?.message || 'Không thể tải tệp hình ảnh đính kèm lên lưu trữ.'
      );
    } finally {
      setIsUploadingAssets(false);
      setConversionStatusText('');
      if (imageAssetsInputRef.current) imageAssetsInputRef.current.value = '';
    }
  };

  // Handle PDF or Image-based document import with original diagram cropping
  const handleVisualDocumentImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (visualDocInputRef.current) visualDocInputRef.current.value = '';

    setErrorBanner(null);
    setIsConverting(true);
    setConversionStatusText(`Đang đọc tài liệu "${file.name}"...`);

    try {
      const ext = file.name.split('.').pop()?.toLowerCase() || '';
      const pageCanvases: HTMLCanvasElement[] = [];

      if (ext === 'pdf') {
        const arrayBuf = await file.arrayBuffer();
        const pdfDoc = await pdfjsLib.getDocument({ data: arrayBuf }).promise;
        const maxPages = Math.min(pdfDoc.numPages, 8);

        for (let p = 1; p <= maxPages; p++) {
          setConversionStatusText(
            `Đang kết xuất trang PDF ${p}/${maxPages} độ phân giải cao...`
          );
          const page = await pdfDoc.getPage(p);
          const viewport = page.getViewport({ scale: 2.0 });
          const canvas = document.createElement('canvas');
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            await page.render({ canvasContext: ctx, viewport, canvas } as any).promise;
            pageCanvases.push(canvas);
          }
        }
      } else if (['png', 'jpg', 'jpeg', 'webp'].includes(ext)) {
        const imgBitmap = await createImageBitmap(file);
        const canvas = document.createElement('canvas');
        canvas.width = imgBitmap.width;
        canvas.height = imgBitmap.height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(imgBitmap, 0, 0);
          pageCanvases.push(canvas);
        }
      } else {
        throw new Error(
          'Vui lòng chọn tệp PDF hoặc hình ảnh (.png, .jpg, .jpeg, .webp).'
        );
      }

      if (pageCanvases.length === 0) {
        throw new Error('Không thể đọc trang hình ảnh từ tài liệu đã chọn.');
      }

      const extractedDrafts: ExtractedQuestionDraft[] = [];
      const docWarnings: string[] = [];

      for (let pIdx = 0; pIdx < pageCanvases.length; pIdx++) {
        const canvas = pageCanvases[pIdx];
        setConversionStatusText(
          `AI đang nhận diện câu hỏi, công thức LaTeX & tọa độ hình vẽ (Trang ${
            pIdx + 1
          }/${pageCanvases.length})...`
        );
        const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
        const token = await auth.currentUser?.getIdToken().catch(() => null);

        const res = await fetch('/api/ai/extract-visual-questions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({
            pageImageBase64: dataUrl,
            mimeType: 'image/jpeg',
            pageIndex: pIdx,
            subjectId,
            grade,
          }),
        });

        const payload = await res.json();
        if (!res.ok || payload.error) {
          throw new Error(
            payload.error || `Không thể trích xuất câu hỏi từ trang ${pIdx + 1}.`
          );
        }

        const pageQuestions = Array.isArray(payload.questions)
          ? payload.questions
          : [];

        for (let qIdx = 0; qIdx < pageQuestions.length; qIdx++) {
          const rawQ = pageQuestions[qIdx];
          const globalNum = extractedDrafts.length + 1;
          const diagrams: QuestionDiagram[] = [];
          const imageUrls: string[] = [];

          const boxes = Array.isArray(rawQ.diagramBoxes) ? rawQ.diagramBoxes : [];
          for (let bIdx = 0; bIdx < boxes.length; bIdx++) {
            const boxObj = boxes[bIdx];
            const coords = Array.isArray(boxObj?.box_2d) ? boxObj.box_2d : [];
            if (coords.length === 4) {
              setConversionStatusText(
                `Đang cắt nguyên bản hình vẽ Câu ${globalNum} (Hình ${
                  bIdx + 1
                }) và lưu trữ bảo mật...`
              );
              const croppedFile = await cropBoundingBoxFromCanvas(
                canvas,
                [
                  Number(coords[0]) || 0,
                  Number(coords[1]) || 0,
                  Number(coords[2]) || 1000,
                  Number(coords[3]) || 1000,
                ],
                `crop_p${pIdx + 1}_q${globalNum}_fig${bIdx + 1}.png`
              );

              if (croppedFile) {
                const uploaded = await uploadDocumentFile(
                  'teacher_user',
                  croppedFile
                );
                diagrams.push({
                  id: `pdf_crop_${Date.now()}_${pIdx}_${qIdx}_${bIdx}`,
                  sourceType: 'pdf_crop',
                  imageUrl: uploaded.fileUrl,
                  fileId: uploaded.fileId,
                  storagePath: uploaded.storagePath,
                  caption:
                    boxObj.caption ||
                    `Hình gốc trích xuất từ Trang ${pIdx + 1} (Câu ${globalNum})`,
                  boundingBox: [
                    Number(coords[0]),
                    Number(coords[1]),
                    Number(coords[2]),
                    Number(coords[3]),
                  ],
                  pageIndex: pIdx,
                  status: 'rendered',
                });
                imageUrls.push(uploaded.fileUrl);
              }
            }
          }

          const qType: QuestionType =
            rawQ.type === 'true_false'
              ? 'true_false'
              : rawQ.type === 'short_answer'
              ? 'short_answer'
              : 'multiple_choice';

          const rawOpts = Array.isArray(rawQ.options) ? rawQ.options : [];
          const mappedOpts = rawOpts.map((o: any, oIdx: number) => {
            const lbl =
              o.label ||
              (qType === 'true_false'
                ? ['a', 'b', 'c', 'd'][oIdx] || String(oIdx + 1)
                : ['A', 'B', 'C', 'D'][oIdx] || String(oIdx + 1));
            const txt = String(o.content || '').trim();
            return {
              id: `vis_${globalNum}_${lbl}`,
              label: lbl,
              text: txt,
              content: txt,
              isCorrect: Boolean(o.isCorrect),
            };
          });

          const qWarnings: string[] = [];
          if (rawQ.diagramUncertain) {
            qWarnings.push(
              'Hình vẽ hoặc nhãn điểm có độ phức tạp cao — giáo viên vui lòng kiểm tra lại vùng cắt hình gốc.'
            );
            docWarnings.push(
              `Câu ${globalNum}: Vui lòng kiểm tra lại vùng cắt hình vẽ gốc.`
            );
          }
          if (rawQ.needsReview) {
            qWarnings.push('Cần kiểm tra và xác nhận đáp án đúng.');
          }

          const draft = applySectionDefaults(
            {
              tempId: `vis_q_${Date.now()}_${globalNum}`,
              number: globalNum,
              questionType: qType === 'multiple_choice' ? 'single_choice' : qType,
              type: qType,
              questionText: String(rawQ.content || '').trim(),
              content: String(rawQ.content || '').trim(),
              options: mappedOpts,
              correctAnswer: rawQ.correctAnswer
                ? String(rawQ.correctAnswer).trim()
                : undefined,
              explanation: rawQ.explanation
                ? String(rawQ.explanation).trim()
                : '',
              diagrams,
              images: imageUrls,
              points: qType === 'true_false' ? 1.0 : 0.25,
              difficulty: 'medium',
              confidence: rawQ.needsReview || rawQ.diagramUncertain ? 0.78 : 0.95,
              needsReview: Boolean(rawQ.needsReview || rawQ.diagramUncertain),
              warnings: qWarnings,
              selected: true,
            },
            globalNum - 1
          );

          extractedDrafts.push(draft);
        }
      }

      if (extractedDrafts.length === 0) {
        throw new Error(
          'Không tìm thấy câu hỏi nào trong tài liệu PDF/Hình ảnh đã tải lên.'
        );
      }

      setDrafts(extractedDrafts);
      setStimulusGroups([]);
      setGlobalWarnings(docWarnings);
      setUploadedFileName(file.name);
      setStep('review');
    } catch (err: any) {
      setErrorBanner(
        err?.message || 'Đã xảy ra lỗi khi trích xuất câu hỏi và hình vẽ từ tài liệu.'
      );
    } finally {
      setIsConverting(false);
      setConversionStatusText('');
    }
  };

  const applySectionDefaults = (
    draft: ExtractedQuestionDraft,
    idx: number
  ): ExtractedQuestionDraft => {
    const type: QuestionType = draft.type || 'multiple_choice';
    const sectionId: StandardExamSectionId =
      draft.sectionId ||
      (type === 'true_false'
        ? 'part_2_tf'
        : type === 'short_answer' || type === 'fill_in_the_blank'
        ? 'part_3_short'
        : 'part_1_mcq');

    const points = sectionId === 'part_2_tf' ? 1.0 : 0.25;

    let options = draft.options;
    let statementAnswers = draft.statementAnswers;

    if (type === 'true_false') {
      options = ensureFourStatements(draft.options, draft.statementAnswers);
      statementAnswers = {
        a: Boolean(options[0]?.isCorrect),
        b: Boolean(options[1]?.isCorrect),
        c: Boolean(options[2]?.isCorrect),
        d: Boolean(options[3]?.isCorrect),
      };
    } else if (type === 'multiple_choice') {
      const labels = ['A', 'B', 'C', 'D'];
      const existingOpts = Array.isArray(draft.options) ? draft.options : [];
      options = labels.map((label, oIdx) => {
        const found =
          existingOpts.find((o) => o.label === label) || existingOpts[oIdx];
        const isCorrect =
          Boolean(found?.isCorrect) ||
          (typeof draft.correctAnswer === 'string' &&
            draft.correctAnswer.trim().toUpperCase() === label);
        const optText = found?.content || found?.text || '';
        return {
          id: found?.id || `opt_${idx}_${label}`,
          label,
          text: optText,
          content: optText,
          isCorrect,
        };
      });
    } else {
      options = [];
    }

    return {
      ...draft,
      number: idx + 1,
      questionType: type === 'multiple_choice' ? 'single_choice' : type,
      type,
      questionText: draft.content || draft.questionText || '',
      content: draft.content || draft.questionText || '',
      sectionId,
      points,
      options: options || [],
      statementAnswers,
      selected: draft.selected !== false,
    };
  };

  const handleConvertLatex = async (forceAi: boolean = false) => {
    if (!latexSource.trim()) {
      setErrorBanner(
        'Vui lòng dán mã nguồn LaTeX, tải tệp .tex/.zip hoặc nhập tài liệu PDF/Ảnh trước khi chuyển đổi.'
      );
      return;
    }

    setErrorBanner(null);
    setIsConverting(true);
    setConversionStatusText('Đang phân tích công thức LaTeX & biên dịch hình vẽ TikZ/PGFPlots...');

    try {
      // Step 1: Deterministic LaTeX parser with diagram & asset resolution
      const detResult = parseLatexDeterministic(latexSource, assetUrlMap);
      const syntaxWarnings = validateLatexSnippet(latexSource);

      if (!forceAi && !useAiAssist && detResult.questions.length > 0) {
        const normalized = detResult.questions.map((q, i) =>
          applySectionDefaults(q, i)
        );
        const synced = syncQuestionsAndStimulusGroups(
          detResult.stimulusGroups || [],
          normalized
        );
        setDrafts(synced.questions);
        setStimulusGroups(synced.stimulusGroups);
        setGlobalWarnings([
          ...syntaxWarnings,
          ...detResult.warnings.map((w) => w.message),
        ]);
        setStep('review');
        return;
      }

      // Step 2: If deterministic parser found 0 questions or user requested AI interpretation, call backend /api/ai/parse-latex
      const token = await auth.currentUser?.getIdToken().catch(() => null);
      const response = await fetch('/api/ai/parse-latex', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          latexSource,
          subjectId,
          grade,
          assetUrlMap,
          deterministicDrafts: detResult.questions,
        }),
      });

      const data = await response.json();
      if (!response.ok || data.error) {
        if (detResult.questions.length > 0) {
          const normalized = detResult.questions.map((q, i) =>
            applySectionDefaults(q, i)
          );
          const synced = syncQuestionsAndStimulusGroups(
            detResult.stimulusGroups || [],
            normalized
          );
          setDrafts(synced.questions);
          setStimulusGroups(synced.stimulusGroups);
          setGlobalWarnings([
            ...syntaxWarnings,
            ...detResult.warnings.map((w) => w.message),
            `AI hỗ trợ không phản hồi (${
              data.error || response.statusText
            }), đã sử dụng bộ phân tích LaTeX chuẩn.`,
          ]);
          setStep('review');
          return;
        }
        throw new Error(data.error || 'Không thể phân tích mã nguồn LaTeX.');
      }

      const returnedQuestions: ExtractedQuestionDraft[] = Array.isArray(
        data.questions
      )
        ? data.questions
        : detResult.questions;

      if (returnedQuestions.length === 0) {
        setErrorBanner(
          'Không tìm thấy câu hỏi nào trong mã nguồn LaTeX. Hãy kiểm tra lại cấu trúc \\begin{ex}...\\end{ex} hoặc Câu 1, Câu 2...'
        );
        return;
      }

      const returnedStimulusGroups: SharedStimulusGroup[] = Array.isArray(
        data.stimulusGroups
      )
        ? data.stimulusGroups
        : detResult.stimulusGroups || [];

      const normalized = returnedQuestions.map((q, i) =>
        applySectionDefaults(q, i)
      );
      const synced = syncQuestionsAndStimulusGroups(
        returnedStimulusGroups,
        normalized
      );
      setDrafts(synced.questions);
      setStimulusGroups(synced.stimulusGroups);
      setGlobalWarnings([
        ...syntaxWarnings,
        ...(Array.isArray(data.warnings) ? data.warnings : []),
      ]);
      setStep('review');
    } catch (err: any) {
      setErrorBanner(err?.message || 'Đã xảy ra lỗi khi chuyển đổi LaTeX.');
    } finally {
      setIsConverting(false);
      setConversionStatusText('');
    }
  };

  const updateDraft = (
    tempId: string,
    updater: (prev: ExtractedQuestionDraft) => ExtractedQuestionDraft
  ) => {
    setDrafts((prev) =>
      prev.map((d) => (d.tempId === tempId ? updater(d) : d))
    );
  };

  const handleChangeQuestionType = (tempId: string, newType: QuestionType) => {
    updateDraft(tempId, (d) => {
      const sectionId: StandardExamSectionId =
        newType === 'true_false'
          ? 'part_2_tf'
          : newType === 'short_answer'
          ? 'part_3_short'
          : 'part_1_mcq';
      const points = sectionId === 'part_2_tf' ? 1.0 : 0.25;

      let options = d.options;
      let statementAnswers = d.statementAnswers;

      if (newType === 'true_false') {
        options = ensureFourStatements(d.options, d.statementAnswers);
        statementAnswers = {
          a: Boolean(options[0]?.isCorrect),
          b: Boolean(options[1]?.isCorrect),
          c: Boolean(options[2]?.isCorrect),
          d: Boolean(options[3]?.isCorrect),
        };
      } else if (newType === 'multiple_choice') {
        const labels = ['A', 'B', 'C', 'D'];
        options = labels.map((label, idx) => {
          const optText =
            d.options?.[idx]?.content || d.options?.[idx]?.text || '';
          return {
            id: d.options?.[idx]?.id || `opt_${Date.now()}_${label}`,
            label,
            text: optText,
            content: optText,
            isCorrect: idx === 0,
          };
        });
      } else {
        options = [];
      }

      return {
        ...d,
        questionType: newType === 'multiple_choice' ? 'single_choice' : newType,
        type: newType,
        sectionId,
        points,
        options,
        statementAnswers,
        correctAnswer:
          newType === 'multiple_choice'
            ? 'A'
            : newType === 'short_answer'
            ? ''
            : undefined,
      };
    });
  };

  const handleMoveDraft = (index: number, direction: 'up' | 'down') => {
    setDrafts((prev) => {
      const targetIndex = direction === 'up' ? index - 1 : index + 1;
      if (targetIndex < 0 || targetIndex >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(targetIndex, 0, moved);
      return copy.map((item, idx) => ({ ...item, number: idx + 1 }));
    });
  };

  const handleDeleteDraft = (tempId: string) => {
    const remaining = drafts
      .filter((d) => d.tempId !== tempId)
      .map((item, idx) => ({ ...item, number: idx + 1 }));
    const synced = syncQuestionsAndStimulusGroups(stimulusGroups, remaining);
    setDrafts(synced.questions);
    setStimulusGroups(synced.stimulusGroups);
  };

  const handleAddBlankDraft = (type: QuestionType = 'multiple_choice') => {
    const newIndex = drafts.length;
    const defaultText =
      'Nhập nội dung câu hỏi mới (hỗ trợ công thức $x^2 + y^2 = r^2$)...';
    const blank: ExtractedQuestionDraft = applySectionDefaults(
      {
        tempId: `latex_manual_${Date.now()}_${newIndex}`,
        number: newIndex + 1,
        questionType: type === 'multiple_choice' ? 'single_choice' : type,
        type,
        questionText: defaultText,
        content: defaultText,
        options:
          type === 'true_false'
            ? ensureFourStatements()
            : type === 'multiple_choice'
            ? [
                {
                  id: `opt_${Date.now()}_A`,
                  label: 'A',
                  text: '',
                  content: '',
                  isCorrect: true,
                },
                {
                  id: `opt_${Date.now()}_B`,
                  label: 'B',
                  text: '',
                  content: '',
                  isCorrect: false,
                },
                {
                  id: `opt_${Date.now()}_C`,
                  label: 'C',
                  text: '',
                  content: '',
                  isCorrect: false,
                },
                {
                  id: `opt_${Date.now()}_D`,
                  label: 'D',
                  text: '',
                  content: '',
                  isCorrect: false,
                },
              ]
            : [],
        correctAnswer: type === 'multiple_choice' ? 'A' : '',
        points: type === 'true_false' ? 1.0 : 0.25,
        difficulty: 'medium',
        topic: 'Chủ đề chung',
        confidence: 1,
        needsReview: false,
        warnings: [],
        selected: true,
      },
      newIndex
    );
    setDrafts((prev) => [...prev, blank]);
  };

  const validateSelectedDrafts = (): string | null => {
    const selected = drafts.filter((d) => d.selected);
    if (selected.length === 0) {
      return 'Vui lòng chọn ít nhất 1 câu hỏi để lưu.';
    }

    for (const d of selected) {
      const hasStemMedia =
        (Array.isArray(d.diagrams) && d.diagrams.length > 0) ||
        (Array.isArray(d.images) && d.images.length > 0);
      if ((!d.content || !d.content.trim()) && !hasStemMedia) {
        return `Câu ${d.number}: Nội dung câu hỏi không được để trống (hoặc cần có ít nhất 1 hình ảnh).`;
      }
      const missingDiagram = (d.diagrams || []).find(
        (diag) => diag.status === 'missing_asset'
      );
      if (missingDiagram) {
        return `Câu ${d.number}: Đang thiếu tệp hình ảnh "${
          missingDiagram.referencedPath || ''
        }". Vui lòng tải ảnh còn thiếu lên hoặc xóa tham chiếu ảnh trước khi lưu.`;
      }
      if (d.type === 'multiple_choice') {
        const opts = d.options || [];
        if (
          opts.some(
            (o) =>
              (!o.content || !o.content.trim()) &&
              !(Array.isArray(o.diagrams) && o.diagrams.length > 0)
          )
        ) {
          return `Câu ${d.number} (Phần I): Vui lòng nhập nội dung hoặc dán hình ảnh cho cả 4 phương án A, B, C, D.`;
        }
        if (!opts.some((o) => o.isCorrect)) {
          return `Câu ${d.number} (Phần I): Vui lòng chọn 1 phương án đúng (A, B, C hoặc D).`;
        }
      } else if (d.type === 'true_false') {
        const opts = d.options || [];
        if (
          opts.length !== 4 ||
          opts.some(
            (o) =>
              (!o.content || !o.content.trim()) &&
              !(Array.isArray(o.diagrams) && o.diagrams.length > 0)
          )
        ) {
          return `Câu ${d.number} (Phần II): Vui lòng nhập nội dung hoặc dán hình ảnh cho 4 mệnh đề a), b), c), d).`;
        }
      } else if (d.type === 'short_answer' || d.type === 'fill_in_the_blank') {
        const ans = Array.isArray(d.correctAnswer)
          ? d.correctAnswer[0]
          : d.correctAnswer;
        const val = validateShortAnswerInput(ans, true);
        if (!val.valid) {
          return `Câu ${d.number} (Phần III): ${val.error}`;
        }
      }
    }

    return null;
  };

  const handleConfirmSave = async (action: 'save_bank' | 'create_exam') => {
    const validationErr = validateSelectedDrafts();
    if (validationErr) {
      setErrorBanner(validationErr);
      return;
    }

    setErrorBanner(null);
    setIsSaving(true);

    try {
      const selected = drafts.filter((d) => d.selected);
      const selectedSubObj = subjects.find((s) => s.id === subjectId);
      const formattedQuestions: Partial<Question>[] = selected.map((d) => {
        const isTf = d.type === 'true_false';
        const isShort =
          d.type === 'short_answer' || d.type === 'fill_in_the_blank';
        const normalizedOptions = (d.options || []).map((o, idx) => {
          const lbl =
            o.label ||
            o.id ||
            (isTf ? ['a', 'b', 'c', 'd'][idx] : ['A', 'B', 'C', 'D'][idx]);
          const txt = (o.content ?? o.text ?? '').trim();
          return {
            id: lbl,
            label: lbl,
            text: txt,
            content: txt,
            isCorrect: Boolean(o.isCorrect),
            ...(Array.isArray(o.diagrams) && o.diagrams.length > 0
              ? { diagrams: o.diagrams }
              : {}),
          };
        });
        const correctOpt = normalizedOptions.find((o) => o.isCorrect);
        const tfSummary = isTf
          ? TRUE_FALSE_STATEMENT_KEYS.map(
              (k) => `${k}: ${d.statementAnswers?.[k] ? 'Đúng' : 'Sai'}`
            ).join(', ')
          : undefined;

        const diagrams = Array.isArray(d.diagrams) ? d.diagrams : [];
        const resolvedImages: string[] =
          Array.isArray(d.images) && d.images.length > 0
            ? d.images
            : diagrams
                .map((diag) =>
                  diag.imageUrl
                    ? diag.imageUrl
                    : diag.svgContent
                    ? svgToDataUrl(diag.svgContent)
                    : ''
                )
                .filter(Boolean);

        return {
          questionText: (d.content || d.questionText || '').trim(),
          content: (d.content || d.questionText || '').trim(),
          latexSource: d.latexSource || (d.content || '').trim(),
          questionType: isTf
            ? 'true_false'
            : isShort
            ? 'short_answer'
            : 'single_choice',
          type: d.type,
          sectionId: d.sectionId,
          subjectId,
          subjectName: selectedSubObj?.name || 'Toán học',
          grade,
          topic:
            d.topic ||
            (isTf
              ? 'Phần II - Đúng / Sai'
              : isShort
              ? 'Phần III - Trả lời ngắn'
              : 'Phần I - Trắc nghiệm'),
          difficulty: d.difficulty || 'medium',
          options: isShort ? [] : normalizedOptions,
          statementAnswers: isTf ? d.statementAnswers : undefined,
          correctAnswer:
            d.type === 'multiple_choice' || d.type === 'single_choice'
              ? correctOpt?.id || d.correctAnswer || 'A'
              : isTf
              ? tfSummary
              : String(d.correctAnswer ?? '').trim(),
          acceptedAnswers: isShort ? d.acceptedAnswers || [] : undefined,
          maxLength: isShort ? 4 : undefined,
          explanation: d.explanation || '',
          points: d.points || (isTf ? 1.0 : 0.25),
          tags: [
            'LaTeX',
            isTf ? 'Đúng/Sai' : isShort ? 'Trả lời ngắn' : 'Trắc nghiệm',
            ...(diagrams.length > 0 ? ['Có hình vẽ'] : []),
          ],
          diagrams: diagrams.length > 0 ? diagrams : undefined,
          images: resolvedImages,
          ...(d.stimulusGroupId
            ? {
                stimulusGroupId: d.stimulusGroupId,
                hasSharedStimulus: true,
                ...(typeof d.stimulusQuestionIndex === 'number'
                  ? { stimulusQuestionIndex: d.stimulusQuestionIndex }
                  : {}),
              }
            : {}),
          status: 'approved',
          source: 'imported',
        };
      });

      const referencedGroupIds = new Set(
        formattedQuestions
          .map((q) => q.stimulusGroupId)
          .filter((id): id is string => Boolean(id))
      );
      const activeStimulusGroups = stimulusGroups.filter((g) =>
        referencedGroupIds.has(g.id)
      );

      await onImportQuestions(
        formattedQuestions,
        action,
        activeStimulusGroups.length > 0 ? activeStimulusGroups : undefined
      );
      onClose();
    } catch (err: any) {
      setErrorBanner(err?.message || 'Lỗi khi lưu câu hỏi từ LaTeX.');
    } finally {
      setIsSaving(false);
    }
  };

  const visibleDrafts = drafts.filter((d) =>
    activeFilterSection === 'all' ? true : d.sectionId === activeFilterSection
  );

  const countBySection = {
    part_1_mcq: drafts.filter((d) => d.sectionId === 'part_1_mcq').length,
    part_2_tf: drafts.filter((d) => d.sectionId === 'part_2_tf').length,
    part_3_short: drafts.filter((d) => d.sectionId === 'part_3_short').length,
  };

  const totalDiagramsCount = drafts.reduce(
    (acc, d) => acc + (d.diagrams?.length || 0),
    0
  );

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-6xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-indigo-950 via-indigo-900 to-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center">
              <FileCode className="w-5 h-5 text-indigo-300" />
            </div>
            <div>
              <h2 className="text-lg font-bold tracking-tight">
                Chuyển đổi từ LaTeX & Hình vẽ Toán học sang Bài tập tương tác
              </h2>
              <p className="text-xs text-indigo-200">
                Hỗ trợ TikZ, PGFPlots, \includegraphics (.tex + ảnh / gói .ZIP), trích xuất hình gốc từ PDF/Ảnh & chuẩn đề 10 điểm
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Step Indicator */}
        <div className="px-6 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 text-sm">
            <button
              type="button"
              onClick={() => setStep('input')}
              className={`px-3 py-1.5 rounded-lg font-semibold flex items-center gap-2 transition-colors ${
                step === 'input'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              <Code2 className="w-4 h-4" />
              <span>1. Nguồn LaTeX / Gói ZIP / PDF có hình vẽ</span>
            </button>
            <span className="text-slate-400">→</span>
            <button
              type="button"
              disabled={drafts.length === 0}
              onClick={() => drafts.length > 0 && setStep('review')}
              className={`px-3 py-1.5 rounded-lg font-semibold flex items-center gap-2 transition-colors ${
                step === 'review'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'bg-white text-slate-600 border border-slate-200 disabled:opacity-50'
              }`}
            >
              <Eye className="w-4 h-4" />
              <span>
                2. Duyệt Câu hỏi, Hình vẽ & Đáp án ({drafts.length} câu
                {stimulusGroups.length > 0 ? ` • ${stimulusGroups.length} nội dung chung` : ''}
                {totalDiagramsCount > 0 ? ` • ${totalDiagramsCount} hình` : ''})
              </span>
            </button>
          </div>

          <div className="flex items-center gap-3">
            {subjects.length > 0 && (
              <select
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-lg text-slate-700"
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    Môn: {s.name}
                  </option>
                ))}
              </select>
            )}
            <select
              value={grade}
              onChange={(e) => setGrade(e.target.value)}
              className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-lg text-slate-700"
            >
              <option value="10">Khối 10</option>
              <option value="11">Khối 11</option>
              <option value="12">Khối 12</option>
            </select>
          </div>
        </div>

        {/* Status / Progress Banner */}
        {(isConverting || isUploadingAssets) && conversionStatusText && (
          <div className="mx-6 mt-4 p-3.5 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-900 text-xs font-semibold flex items-center gap-2.5">
            <Loader2 className="w-4 h-4 text-indigo-600 animate-spin shrink-0" />
            <span>{conversionStatusText}</span>
          </div>
        )}

        {/* Error banner */}
        {errorBanner && (
          <div className="mx-6 mt-4 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-start gap-2.5">
            <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            <div className="flex-1">{errorBanner}</div>
            <button
              onClick={() => setErrorBanner(null)}
              className="text-rose-500 hover:text-rose-700 text-xs font-semibold"
            >
              Đóng
            </button>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {step === 'input' ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 h-full">
              {/* Left: LaTeX Editor + Multi-Source Upload */}
              <div className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-sm font-bold text-slate-800 flex items-center gap-2">
                    <Code2 className="w-4 h-4 text-indigo-600" />
                    <span>Mã nguồn LaTeX (.tex) & Tài nguyên Hình vẽ</span>
                    {uploadedFileName && (
                      <span className="px-2 py-0.5 text-xs rounded bg-indigo-50 text-indigo-700 border border-indigo-200">
                        {uploadedFileName}
                      </span>
                    )}
                  </label>
                </div>

                {/* Multi-source Upload Toolbar */}
                <div className="flex flex-wrap items-center gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                  <input
                    ref={texFileInputRef}
                    type="file"
                    accept=".tex,.txt,.latex,.zip"
                    onChange={handleTexOrZipFileChange}
                    className="hidden"
                  />
                  <input
                    ref={zipFileInputRef}
                    type="file"
                    accept=".zip"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleZipPackageUpload(f);
                    }}
                    className="hidden"
                  />
                  <input
                    ref={imageAssetsInputRef}
                    type="file"
                    accept=".png,.jpg,.jpeg,.svg,.webp,.gif"
                    multiple
                    onChange={handleExternalImagesUpload}
                    className="hidden"
                  />
                  <input
                    ref={visualDocInputRef}
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,.webp"
                    onChange={handleVisualDocumentImport}
                    className="hidden"
                  />

                  <button
                    type="button"
                    disabled={isUploadingAssets || isConverting}
                    onClick={() => texFileInputRef.current?.click()}
                    className="px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 flex items-center gap-1.5"
                  >
                    <Upload className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Tải tệp .tex</span>
                  </button>

                  <button
                    type="button"
                    disabled={isUploadingAssets || isConverting}
                    onClick={() => zipFileInputRef.current?.click()}
                    className="px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 flex items-center gap-1.5"
                    title="Tải gói .ZIP chứa tệp .tex và thư mục ảnh (\includegraphics)"
                  >
                    <Archive className="w-3.5 h-3.5 text-amber-600" />
                    <span>Gói .ZIP (.tex + ảnh)</span>
                  </button>

                  <button
                    type="button"
                    disabled={isUploadingAssets || isConverting}
                    onClick={() => imageAssetsInputRef.current?.click()}
                    className="px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 flex items-center gap-1.5"
                    title="Tải các tệp hình ảnh được tham chiếu bởi \includegraphics{...}"
                  >
                    <ImageIcon className="w-3.5 h-3.5 text-sky-600" />
                    <span>Đính kèm ảnh (\includegraphics)</span>
                  </button>

                  <button
                    type="button"
                    disabled={isUploadingAssets || isConverting}
                    onClick={() => visualDocInputRef.current?.click()}
                    className="px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 flex items-center gap-1.5"
                    title="Trích xuất câu hỏi, công thức và cắt nguyên bản hình vẽ từ PDF hoặc ảnh đề thi"
                  >
                    <FileImage className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Nhập từ PDF / Ảnh có hình vẽ</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setLatexSource(SAMPLE_STANDARD_LATEX_SOURCE);
                      setUploadedFileName('de_mau_latex_chuan_10_diem.tex');
                      setErrorBanner(null);
                    }}
                    className="px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 flex items-center gap-1.5 ml-auto"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Chèn mẫu LaTeX chuẩn</span>
                  </button>
                </div>

                {/* Uploaded external image assets badge bar */}
                {uploadedAssetsList.length > 0 && (
                  <div className="p-2.5 rounded-xl bg-sky-50/80 border border-sky-200 space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-bold text-sky-900">
                      <span>
                        Tệp hình ảnh đã liên kết cho \includegraphics ({uploadedAssetsList.length}):
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setAssetUrlMap({});
                          setUploadedAssetsList([]);
                        }}
                        className="text-[11px] text-sky-700 hover:text-rose-600 font-semibold"
                      >
                        Xóa danh sách ảnh
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {uploadedAssetsList.map((asset, idx) => (
                        <span
                          key={idx}
                          className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-white border border-sky-200 text-[11px] font-mono text-sky-800"
                        >
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          {asset.path}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <textarea
                  value={latexSource}
                  onChange={(e) => setLatexSource(e.target.value)}
                  placeholder={`Dán mã nguồn LaTeX vào đây...\nHỗ trợ:\n- \\begin{stimulus}[Nội dung câu 5 và 6] ... \\begin{ex}...\\end{ex} \\end{stimulus} (Nhóm câu hỏi dùng chung nội dung)\n- Hoặc viết trực tiếp: Nội dung câu 5 và 6: ... rồi đến Câu 5: ... Câu 6: ...\n- \\begin{tikzpicture} ... \\end{tikzpicture} & \\begin{axis} ... \\end{axis}\n- \\begin{ex} ... \\choice{\\True A}{B}{C}{D} ... \\end{ex}\n- \\choiceTF{\\True Mệnh đề a}{Mệnh đề b}{...}{...} | \\shortans{1,98}`}
                  rows={15}
                  className="w-full flex-1 font-mono text-xs leading-relaxed p-4 rounded-xl border border-slate-300 bg-slate-950 text-emerald-300 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />

                <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={useAiAssist}
                      onChange={(e) => setUseAiAssist(e.target.checked)}
                      className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <span className="font-medium">
                      Kết hợp AI (Gemini 3.8 Flash) để chuẩn hóa cấu trúc LaTeX phức tạp hoặc không theo mẫu
                    </span>
                  </label>
                  <span className="text-xs text-slate-400">
                    {latexSource.length.toLocaleString()} ký tự
                  </span>
                </div>
              </div>

              {/* Right: Live Math & Diagram Preview */}
              <div className="flex flex-col gap-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-slate-800 flex items-center gap-2">
                    <Eye className="w-4 h-4 text-indigo-600" />
                    <span>
                      Xem trước Công thức (KaTeX) & Hình vẽ (TikZ / PGFPlots / Ảnh)
                    </span>
                  </span>
                  {liveStep1Preview.diagrams.length > 0 && (
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-100 text-indigo-800">
                      Đã phát hiện {liveStep1Preview.diagrams.length} hình vẽ
                    </span>
                  )}
                </div>

                <div className="flex-1 p-4 rounded-xl border border-slate-200 bg-slate-50 overflow-y-auto max-h-[410px] space-y-4">
                  {latexSource.trim() ? (
                    <>
                      {liveStep1Preview.diagrams.length > 0 && (
                        <div className="space-y-2">
                          <div className="text-xs font-bold text-indigo-900">
                            Hình vẽ được biên dịch trực tiếp từ nguồn LaTeX:
                          </div>
                          <DiagramRenderer
                            diagrams={liveStep1Preview.diagrams}
                            compact
                          />
                        </div>
                      )}
                      <div className="text-sm text-slate-800 whitespace-pre-wrap">
                        <MathRenderer
                          content={liveStep1Preview.cleanedText || latexSource}
                          showWarnings
                        />
                      </div>
                    </>
                  ) : (
                    <div className="h-full flex flex-col items-center justify-center text-center text-slate-400 py-12">
                      <FileCode className="w-10 h-10 mb-2 text-slate-300" />
                      <p className="text-sm font-medium text-slate-500">
                        Nhập mã LaTeX, tải gói .ZIP hoặc PDF để xem trước công thức và hình vẽ
                      </p>
                      <p className="text-xs mt-1 max-w-md">
                        Hỗ trợ biên dịch trực tiếp hình học TikZ (\begin&#123;tikzpicture&#125;), đồ thị hàm số PGFPlots (\begin&#123;axis&#125;), bảng biến thiên (\tkzTabInit), ảnh \includegraphics và cắt hình gốc từ PDF.
                      </p>
                    </div>
                  )}
                </div>

                <div className="p-3.5 rounded-xl bg-indigo-50/70 border border-indigo-100 text-xs text-slate-700 space-y-1">
                  <div className="font-bold text-indigo-950">
                    Hỗ trợ đầy đủ cấu trúc đề thi & hình vẽ Toán/KHTN:
                  </div>
                  <ul className="list-disc list-inside space-y-0.5 text-slate-600">
                    <li>
                      <strong>Nhóm câu hỏi chung nội dung:</strong> Dùng{' '}
                      <code className="bg-white px-1 py-0.5 rounded border">\begin&#123;stimulus&#125;[Nội dung câu 5 và 6]...\end&#123;stimulus&#125;</code>{' '}
                      hoặc viết trực tiếp <code className="bg-white px-1 py-0.5 rounded border">Nội dung câu 5 và 6: ...</code> ngay phía trên các câu hỏi con để tự động tách và liên kết.
                    </li>
                    <li>
                      <strong>TikZ & PGFPlots:</strong> Tự động nhận diện{' '}
                      <code className="bg-white px-1 py-0.5 rounded border">\begin&#123;tikzpicture&#125;</code>,{' '}
                      <code className="bg-white px-1 py-0.5 rounded border">\begin&#123;axis&#125;</code>,{' '}
                      <code className="bg-white px-1 py-0.5 rounded border">\tkzTabInit</code> và chuyển thành SVG sắc nét.
                    </li>
                    <li>
                      <strong>Ảnh ngoài (\includegraphics) & PDF/Ảnh đề thi:</strong> Hỗ trợ gói{' '}
                      <code className="bg-white px-1 py-0.5 rounded border">.zip</code> hoặc cắt nguyên vẹn vùng hình vẽ gốc từ PDF/Ảnh.
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          ) : (
            /* STEP 2: CONVERSION REVIEW, DIAGRAM EDITOR & ANSWER-KEY EDITOR */
            <div className="space-y-5">
              {/* Section Summary & Filter Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveFilterSection('all')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                      activeFilterSection === 'all'
                        ? 'bg-slate-900 text-white'
                        : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    Tất cả ({drafts.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveFilterSection('part_1_mcq')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                      activeFilterSection === 'part_1_mcq'
                        ? 'bg-indigo-600 text-white'
                        : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    Phần I: Trắc nghiệm ({countBySection.part_1_mcq})
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveFilterSection('part_2_tf')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                      activeFilterSection === 'part_2_tf'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    Phần II: Đúng / Sai ({countBySection.part_2_tf})
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveFilterSection('part_3_short')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                      activeFilterSection === 'part_3_short'
                        ? 'bg-amber-600 text-white'
                        : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    Phần III: Trả lời ngắn ({countBySection.part_3_short})
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleAddBlankDraft('multiple_choice')}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>+ Câu Trắc nghiệm</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddBlankDraft('true_false')}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>+ Câu Đúng/Sai</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddBlankDraft('short_answer')}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>+ Câu Trả lời ngắn</span>
                  </button>
                </div>
              </div>

              {globalWarnings.length > 0 && (
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1">
                  <div className="font-bold flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 text-amber-600" />
                    <span>Lưu ý khi chuyển đổi LaTeX & Hình vẽ ({globalWarnings.length}):</span>
                  </div>
                  <ul className="list-disc list-inside space-y-0.5 text-amber-800">
                    {globalWarnings.slice(0, 6).map((w, i) => (
                      <li key={i}>{w}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Detected Shared-Stimulus Groups */}
              {stimulusGroups.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-xs font-bold text-indigo-900">
                      <BookOpen className="w-4 h-4 text-indigo-600" />
                      <span>
                        Nhóm nội dung / dữ kiện dùng chung đã tự động nhận diện ({stimulusGroups.length})
                      </span>
                    </div>
                    <span className="text-[11px] text-slate-500">
                      Tự động hiển thị gắn liền với các câu hỏi con khi đưa vào đề thi
                    </span>
                  </div>

                  {stimulusGroups.map((group) => {
                    const linkedDrafts = drafts.filter(
                      (d) => d.stimulusGroupId === group.id
                    );
                    return (
                      <div
                        key={group.id}
                        className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-indigo-100">
                          <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
                            <span className="px-2 py-0.5 rounded-md bg-indigo-600 text-white text-[10px] font-bold uppercase tracking-wide shrink-0">
                              Dữ kiện chung
                            </span>
                            <input
                              type="text"
                              value={group.title}
                              onChange={(e) =>
                                setStimulusGroups((prev) =>
                                  updateStimulusGroup(prev, group.id, {
                                    title: e.target.value,
                                  })
                                )
                              }
                              className="flex-1 min-w-[200px] px-2.5 py-1 text-xs font-bold text-slate-800 bg-white border border-indigo-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                              placeholder="Tiêu đề nhóm nội dung chung..."
                            />
                            {linkedDrafts.length > 0 && (
                              <span className="px-2.5 py-1 rounded-md bg-white border border-indigo-200 text-indigo-800 text-xs font-semibold shrink-0">
                                Liên kết:{' '}
                                {linkedDrafts
                                  .map((d) => `Câu ${d.number}`)
                                  .join(', ')}
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              const next = deleteStimulusGroupKeepQuestions(
                                stimulusGroups,
                                drafts,
                                group.id
                              );
                              setStimulusGroups(next.stimulusGroups);
                              setDrafts(next.questions);
                            }}
                            className="px-2.5 py-1 rounded-lg border border-rose-200 bg-white text-rose-600 hover:bg-rose-50 text-xs font-semibold flex items-center gap-1"
                            title="Bỏ nhóm dữ kiện chung (vẫn giữ nguyên các câu hỏi con)"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Bỏ nhóm</span>
                          </button>
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[11px] font-bold text-indigo-900 mb-1">
                              Nội dung dữ kiện dùng chung (LaTeX):
                            </label>
                            <textarea
                              rows={4}
                              value={group.content}
                              onChange={(e) =>
                                setStimulusGroups((prev) =>
                                  updateStimulusGroup(prev, group.id, {
                                    content: e.target.value,
                                  })
                                )
                              }
                              className="w-full p-2.5 text-xs font-mono rounded-lg border border-indigo-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-indigo-900 mb-1">
                              Xem trước hiển thị (KaTeX):
                            </label>
                            <div className="p-3 rounded-lg bg-white border border-indigo-100 min-h-[96px] text-xs sm:text-sm text-slate-800 leading-relaxed whitespace-pre-line">
                              <MathRenderer content={group.content} showWarnings />
                            </div>
                          </div>
                        </div>

                        {((group.diagrams && group.diagrams.length > 0) ||
                          (group.images && group.images.length > 0)) && (
                          <DiagramRenderer
                            diagrams={group.diagrams}
                            images={group.images}
                            compact
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Question Cards */}
              <div className="space-y-4">
                {visibleDrafts.map((draft) => {
                  const fullIndex = drafts.findIndex(
                    (d) => d.tempId === draft.tempId
                  );
                  const linkedGroup = draft.stimulusGroupId
                    ? stimulusGroups.find((g) => g.id === draft.stimulusGroupId)
                    : undefined;
                  const shortValidation =
                    draft.type === 'short_answer'
                      ? validateShortAnswerInput(draft.correctAnswer, true)
                      : null;

                  return (
                    <div
                      key={draft.tempId}
                      className={`rounded-xl border p-5 transition-all ${
                        draft.needsReview
                          ? 'border-amber-300 bg-amber-50/20'
                          : 'border-slate-200 bg-white'
                      }`}
                    >
                      {/* Card Top Bar */}
                      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 mb-4 border-b border-slate-100">
                        <div className="flex flex-wrap items-center gap-3">
                          <input
                            type="checkbox"
                            checked={draft.selected}
                            onChange={(e) =>
                              updateDraft(draft.tempId, (prev) => ({
                                ...prev,
                                selected: e.target.checked,
                              }))
                            }
                            className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                          />
                          <span className="px-2.5 py-1 rounded-md bg-slate-900 text-white text-xs font-bold">
                            Câu {draft.number}
                          </span>
                          {linkedGroup && (
                            <span className="px-2.5 py-1 rounded-md bg-indigo-50 text-indigo-800 border border-indigo-200 text-xs font-semibold flex items-center gap-1">
                              <BookOpen className="w-3.5 h-3.5 text-indigo-600" />
                              <span>
                                {linkedGroup.title}
                                {draft.stimulusQuestionIndex &&
                                linkedGroup.linkedQuestionIds.length > 0
                                  ? ` (${draft.stimulusQuestionIndex}/${linkedGroup.linkedQuestionIds.length})`
                                  : ''}
                              </span>
                            </span>
                          )}
                          <select
                            value={draft.type}
                            onChange={(e) =>
                              handleChangeQuestionType(
                                draft.tempId,
                                e.target.value as QuestionType
                              )
                            }
                            className="px-2.5 py-1 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-800"
                          >
                            <option value="multiple_choice">
                              Phần I — Trắc nghiệm 4 lựa chọn (0.25đ)
                            </option>
                            <option value="true_false">
                              Phần II — Đúng / Sai 4 mệnh đề a,b,c,d (1.0đ)
                            </option>
                            <option value="short_answer">
                              Phần III — Trả lời ngắn 1–4 ký tự (0.25đ)
                            </option>
                          </select>
                          <span className="text-xs font-semibold text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-md border border-indigo-200">
                            {draft.points} điểm
                          </span>
                          {(draft.diagrams?.length || 0) > 0 && (
                            <span className="text-xs font-semibold text-purple-700 bg-purple-50 px-2.5 py-1 rounded-md border border-purple-200">
                              {draft.diagrams?.length} hình vẽ
                            </span>
                          )}
                          {draft.needsReview && (
                            <span className="px-2.5 py-1 rounded-md bg-amber-100 text-amber-800 text-xs font-semibold flex items-center gap-1">
                              <AlertTriangle className="w-3.5 h-3.5" />
                              <span>Cần kiểm tra</span>
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={fullIndex === 0}
                            onClick={() => handleMoveDraft(fullIndex, 'up')}
                            className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                            title="Di chuyển lên"
                          >
                            <ArrowUp className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            disabled={fullIndex === drafts.length - 1}
                            onClick={() => handleMoveDraft(fullIndex, 'down')}
                            className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                            title="Di chuyển xuống"
                          >
                            <ArrowDown className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteDraft(draft.tempId)}
                            className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
                            title="Xóa câu hỏi"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {/* Per-question warnings */}
                      {draft.warnings && draft.warnings.length > 0 && (
                        <div className="mb-3 p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-0.5">
                          {draft.warnings.map((w, wIdx) => (
                            <div key={wIdx} className="flex items-center gap-1.5">
                              <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                              <span>{w}</span>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Stem Editor + Live Preview */}
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-4">
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">
                            Nội dung câu hỏi (LaTeX — nhấn Ctrl+V để dán ảnh):
                          </label>
                          <PasteableQuestionTextarea
                            rows={3}
                            value={draft.content || ''}
                            onChange={(val) =>
                              updateDraft(draft.tempId, (prev) => ({
                                ...prev,
                                content: val,
                                questionText: val,
                              }))
                            }
                            diagrams={draft.diagrams}
                            images={draft.images}
                            onMediaChange={(nextDiagrams, nextImageUrls) => {
                              updateDraft(draft.tempId, (prev) => {
                                const anyDiagramError = nextDiagrams.some(
                                  (diag) => diag.status !== 'rendered'
                                );
                                return {
                                  ...prev,
                                  diagrams: nextDiagrams,
                                  images: nextImageUrls,
                                  needsReview: anyDiagramError,
                                };
                              });
                            }}
                            placeholder="Nhập đề bài hoặc dán ảnh trực tiếp bằng Ctrl+V..."
                            className="w-full p-2.5 text-xs font-mono rounded-lg border border-slate-300 focus:ring-2 focus:ring-indigo-500"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">
                            Hiển thị công thức (KaTeX):
                          </label>
                          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 min-h-[76px] text-sm text-slate-800">
                            <MathRenderer
                              content={draft.content || draft.questionText || ''}
                              showWarnings
                            />
                          </div>
                        </div>
                      </div>

                      {/* Diagrams Section (View, Zoom, Edit TikZ, Replace/Upload Image, Add Multiple Diagrams) */}
                      <div className="mb-4 p-3.5 rounded-xl bg-slate-50/70 border border-slate-200/80">
                        <div className="text-xs font-bold text-slate-700 mb-2">
                          Hình vẽ / Đồ thị minh họa của câu hỏi:
                        </div>
                        <DiagramRenderer
                          diagrams={draft.diagrams}
                          images={draft.images}
                          editable
                          onChange={(nextDiagrams, nextImageUrls) => {
                            updateDraft(draft.tempId, (prev) => {
                              const anyDiagramError = nextDiagrams.some(
                                (diag) => diag.status !== 'rendered'
                              );
                              return {
                                ...prev,
                                diagrams: nextDiagrams,
                                images: nextImageUrls,
                                needsReview: anyDiagramError,
                              };
                            });
                          }}
                        />
                      </div>

                      {/* Options / Answer Key Configuration by Question Type */}
                      {draft.type === 'multiple_choice' && (
                        <div className="space-y-2.5">
                          <div className="text-xs font-bold text-slate-700">
                            Phương án lựa chọn & Đáp án đúng (Chọn 1 đáp án đúng):
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {(draft.options || []).map((opt, oIdx) => (
                              <div
                                key={opt.id || oIdx}
                                className={`p-3 rounded-xl border flex flex-col gap-2 ${
                                  opt.isCorrect
                                    ? 'border-emerald-500 bg-emerald-50/50'
                                    : 'border-slate-200 bg-slate-50/50'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-800">
                                    <input
                                      type="radio"
                                      name={`mcq_correct_${draft.tempId}`}
                                      checked={Boolean(opt.isCorrect)}
                                      onChange={() =>
                                        updateDraft(draft.tempId, (prev) => ({
                                          ...prev,
                                          needsReview: false,
                                          correctAnswer: opt.label,
                                          options: (prev.options || []).map(
                                            (o, idx) => ({
                                              ...o,
                                              isCorrect: idx === oIdx,
                                            })
                                          ),
                                        }))
                                      }
                                      className="text-emerald-600 focus:ring-emerald-500"
                                    />
                                    <span>Phương án {opt.label}</span>
                                    {opt.isCorrect && (
                                      <span className="px-2 py-0.5 rounded bg-emerald-600 text-white text-[10px]">
                                        ĐÁP ÁN ĐÚNG
                                      </span>
                                    )}
                                  </label>
                                </div>
                                <OptionImageInput
                                  value={opt.content || ''}
                                  onChange={(val) =>
                                    updateDraft(draft.tempId, (prev) => ({
                                      ...prev,
                                      options: (prev.options || []).map(
                                        (o, idx) =>
                                          idx === oIdx
                                            ? {
                                                ...o,
                                                content: val,
                                                text: val,
                                              }
                                            : o
                                      ),
                                    }))
                                  }
                                  diagrams={opt.diagrams}
                                  onDiagramsChange={(nextOptDiagrams) =>
                                    updateDraft(draft.tempId, (prev) => ({
                                      ...prev,
                                      options: (prev.options || []).map(
                                        (o, idx) =>
                                          idx === oIdx
                                            ? {
                                                ...o,
                                                diagrams: nextOptDiagrams,
                                              }
                                            : o
                                      ),
                                    }))
                                  }
                                  optionLabel={opt.label}
                                  placeholder={`Nội dung phương án ${opt.label} (Ctrl+V để dán ảnh)...`}
                                  inputClassName="flex-1 min-w-0 px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-lg"
                                />
                                {opt.content && (
                                  <div className="text-xs text-slate-700 px-1">
                                    <MathRenderer content={opt.content} />
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {draft.type === 'true_false' && (
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-slate-700">
                              Cấu hình 4 mệnh đề a), b), c), d) (1 câu đúng = 0.1đ | 2 câu = 0.25đ | 3 câu = 0.5đ | 4 câu = 1.0đ):
                            </span>
                          </div>
                          <div className="space-y-2">
                            {TRUE_FALSE_STATEMENT_KEYS.map(
                              (stmtKey: TrueFalseStatementKey, sIdx) => {
                                const opt = draft.options?.[sIdx] || {
                                  id: `stmt_${stmtKey}`,
                                  label: stmtKey,
                                  content: '',
                                  isCorrect: false,
                                };
                                const isTrue =
                                  draft.statementAnswers &&
                                  typeof draft.statementAnswers[stmtKey] ===
                                    'boolean'
                                    ? draft.statementAnswers[stmtKey]
                                    : Boolean(opt.isCorrect);

                                return (
                                  <div
                                    key={stmtKey}
                                    className="p-3 rounded-xl border border-slate-200 bg-slate-50/60 flex flex-col md:flex-row md:items-center gap-3"
                                  >
                                    <span className="w-8 h-8 rounded-lg bg-slate-900 text-white font-bold text-xs flex items-center justify-center shrink-0">
                                      {stmtKey})
                                    </span>
                                    <div className="flex-1 space-y-1">
                                      <OptionImageInput
                                        value={opt.content || ''}
                                        onChange={(val) =>
                                          updateDraft(draft.tempId, (prev) => {
                                            const nextOpts =
                                              ensureFourStatements(
                                                prev.options,
                                                prev.statementAnswers
                                              ).map((o, idx) =>
                                                idx === sIdx
                                                  ? {
                                                      ...o,
                                                      content: val,
                                                      text: val,
                                                    }
                                                  : o
                                              );
                                            return {
                                              ...prev,
                                              options: nextOpts,
                                            };
                                          })
                                        }
                                        diagrams={opt.diagrams}
                                        onDiagramsChange={(nextOptDiagrams) =>
                                          updateDraft(draft.tempId, (prev) => {
                                            const nextOpts =
                                              ensureFourStatements(
                                                prev.options,
                                                prev.statementAnswers
                                              ).map((o, idx) =>
                                                idx === sIdx
                                                  ? {
                                                      ...o,
                                                      diagrams: nextOptDiagrams,
                                                    }
                                                  : o
                                              );
                                            return {
                                              ...prev,
                                              options: nextOpts,
                                            };
                                          })
                                        }
                                        optionLabel={`${stmtKey})`}
                                        placeholder={`Nhập nội dung mệnh đề ${stmtKey}) (Ctrl+V để dán ảnh)...`}
                                        inputClassName="flex-1 min-w-0 px-3 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-lg"
                                      />
                                      {opt.content && (
                                        <div className="text-xs text-slate-700 pl-1">
                                          <MathRenderer content={opt.content} />
                                        </div>
                                      )}
                                    </div>
                                    <div className="flex items-center gap-2 shrink-0">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          updateDraft(draft.tempId, (prev) => {
                                            const nextStmts = {
                                              ...(prev.statementAnswers || {
                                                a: false,
                                                b: false,
                                                c: false,
                                                d: false,
                                              }),
                                              [stmtKey]: true,
                                            };
                                            return {
                                              ...prev,
                                              needsReview: false,
                                              statementAnswers: nextStmts,
                                              options: ensureFourStatements(
                                                prev.options,
                                                nextStmts
                                              ),
                                            };
                                          })
                                        }
                                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                                          isTrue
                                            ? 'bg-emerald-600 text-white shadow-sm'
                                            : 'bg-white text-slate-600 border border-slate-300 hover:bg-slate-100'
                                        }`}
                                      >
                                        Đúng
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          updateDraft(draft.tempId, (prev) => {
                                            const nextStmts = {
                                              ...(prev.statementAnswers || {
                                                a: false,
                                                b: false,
                                                c: false,
                                                d: false,
                                              }),
                                              [stmtKey]: false,
                                            };
                                            return {
                                              ...prev,
                                              needsReview: false,
                                              statementAnswers: nextStmts,
                                              options: ensureFourStatements(
                                                prev.options,
                                                nextStmts
                                              ),
                                            };
                                          })
                                        }
                                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                                          !isTrue
                                            ? 'bg-rose-600 text-white shadow-sm'
                                            : 'bg-white text-slate-600 border border-slate-300 hover:bg-slate-100'
                                        }`}
                                      >
                                        Sai
                                      </button>
                                    </div>
                                  </div>
                                );
                              }
                            )}
                          </div>
                        </div>
                      )}

                      {(draft.type === 'short_answer' ||
                        draft.type === 'fill_in_the_blank') && (
                        <div className="p-3.5 rounded-xl bg-amber-50/60 border border-amber-200 space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <label className="text-xs font-bold text-slate-800">
                              Đáp án trả lời ngắn chuẩn (Bắt buộc từ 1 đến 4 ký tự, ví dụ: 12, -3, 1.5, 1,5):
                            </label>
                            <span
                              className={`text-xs font-bold px-2 py-0.5 rounded ${
                                shortValidation?.valid
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-rose-100 text-rose-800'
                              }`}
                            >
                              {String(draft.correctAnswer ?? '').trim().length}/4
                              ký tự
                            </span>
                          </div>
                          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
                            <input
                              type="text"
                              value={String(draft.correctAnswer ?? '')}
                              onChange={(e) =>
                                updateDraft(draft.tempId, (prev) => ({
                                  ...prev,
                                  needsReview: false,
                                  correctAnswer: e.target.value,
                                }))
                              }
                              placeholder="Nhập đáp án 1-4 ký tự..."
                              className={`w-full sm:w-64 px-3 py-2 text-sm font-mono font-bold rounded-lg border bg-white ${
                                shortValidation?.valid
                                  ? 'border-slate-300 focus:ring-indigo-500'
                                  : 'border-rose-400 focus:ring-rose-500'
                              }`}
                            />
                            {!shortValidation?.valid &&
                              shortValidation?.error && (
                                <span className="text-xs text-rose-700 font-medium">
                                  {shortValidation.error}
                                </span>
                              )}
                          </div>
                        </div>
                      )}

                      {/* Explanation */}
                      <div className="mt-3 pt-3 border-t border-slate-100">
                        <label className="block text-xs font-semibold text-slate-600 mb-1">
                          Lời giải / Hướng dẫn chấm (Hỗ trợ LaTeX):
                        </label>
                        <input
                          type="text"
                          value={draft.explanation || ''}
                          onChange={(e) =>
                            updateDraft(draft.tempId, (prev) => ({
                              ...prev,
                              explanation: e.target.value,
                            }))
                          }
                          placeholder="Nhập lời giải chi tiết (tùy chọn)..."
                          className="w-full px-3 py-1.5 text-xs font-mono border border-slate-200 rounded-lg bg-slate-50"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
          {step === 'input' ? (
            <>
              <div className="text-xs text-slate-500">
                Mọi công thức LaTeX và hình vẽ TikZ/PGFPlots/Ảnh gốc được bảo toàn nguyên vẹn.
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-200 transition-colors"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  disabled={isConverting || isUploadingAssets || !latexSource.trim()}
                  onClick={() => handleConvertLatex(false)}
                  className="px-5 py-2.5 rounded-xl text-sm font-bold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50 flex items-center gap-2 shadow-sm"
                >
                  {isConverting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Đang phân tích LaTeX & Hình vẽ...</span>
                    </>
                  ) : (
                    <>
                      <Wand2 className="w-4 h-4" />
                      <span>Chuyển đổi sang Bài tập tương tác</span>
                    </>
                  )}
                </button>
              </div>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setStep('input')}
                className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-700 border border-slate-300 bg-white hover:bg-slate-100"
              >
                ← Quay lại sửa nguồn LaTeX / Tài liệu
              </button>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => handleConfirmSave('save_bank')}
                  className="px-5 py-2.5 rounded-xl text-sm font-bold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50 flex items-center gap-2 shadow-sm"
                >
                  {isSaving ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4" />
                  )}
                  <span>
                    {mode === 'exam_editor'
                      ? `Đưa ${
                          drafts.filter((d) => d.selected).length
                        } câu vào Đề thi`
                      : `Lưu ${
                          drafts.filter((d) => d.selected).length
                        } câu vào Ngân hàng câu hỏi`}
                  </span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
