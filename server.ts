import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';
import { z } from 'zod';
import mammoth from 'mammoth';
import * as XLSX from 'xlsx';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Initialize GoogleGenAI SDK as per skill instructions
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    }
  }
});

// Zod Schema for Extracted Questions
const ExtractedOptionSchema = z.object({
  id: z.string(),
  text: z.string(),
  isCorrect: z.boolean().optional()
});

const ExtractedQuestionSchema = z.object({
  questionText: z.string(),
  questionType: z.enum([
    'single_choice',
    'multiple_choice',
    'true_false',
    'fill_in_the_blank',
    'numeric',
    'short_answer',
    'essay'
  ]),
  difficulty: z.enum(['easy', 'medium', 'hard']).default('medium'),
  options: z.array(ExtractedOptionSchema).default([]),
  correctAnswer: z.union([z.string(), z.array(z.string())]).optional(),
  points: z.number().default(1),
  explanation: z.string().optional(),
  tags: z.array(z.string()).default([]),
  sourcePage: z.number().optional(),
  isUncertain: z.boolean().default(false),
  uncertaintyReason: z.string().optional(),
  confidenceScore: z.number().min(0).max(1).default(0.9)
});

const ExtractedDocumentResponseSchema = z.object({
  documentTitle: z.string().optional(),
  subjectEstimated: z.string().optional(),
  totalQuestions: z.number(),
  questions: z.array(ExtractedQuestionSchema)
});

// --- API ROUTES ---

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    phase: 3,
    service: 'SmartExam Examination & Homework System Server',
    geminiKeyConfigured: !!process.env.GEMINI_API_KEY
  });
});

// AI Question Extraction from Document Content, Base64 File or Storage URL
const handleExtractQuestions = async (req: express.Request, res: express.Response) => {
  try {
    const {
      fileData, // base64 encoded string
      fileUrl, // Firebase Storage or remote URL
      fileName,
      fileType, // 'pdf' | 'docx' | 'xlsx' | 'pptx' | 'jpg' | 'jpeg' | 'png' | 'text'
      rawText,
      subjectName,
      gradeHint
    } = req.body;

    let contentToAnalyze: string = rawText || '';
    let inlineImagePart: any = null;
    let base64Data: string = fileData || '';
    const normFileType = (fileType || fileName?.split('.').pop() || '').toLowerCase();

    // If fileUrl is provided but fileData is missing, fetch the buffer from the URL
    if (!base64Data && fileUrl && !contentToAnalyze) {
      try {
        const fetchRes = await fetch(fileUrl);
        if (fetchRes.ok) {
          const arrayBuf = await fetchRes.arrayBuffer();
          base64Data = Buffer.from(arrayBuf).toString('base64');
        }
      } catch (fErr) {
        console.warn('Could not fetch fileUrl, continuing if other content exists:', fErr);
      }
    }

    // Parse office docs or extract text if rawText not supplied
    if (base64Data && !contentToAnalyze) {
      const buffer = Buffer.from(base64Data, 'base64');

      if (normFileType === 'docx') {
        try {
          const mammothResult = await mammoth.extractRawText({ buffer });
          contentToAnalyze = mammothResult.value;
        } catch (mErr) {
          console.warn('Mammoth extraction failed, passing to multimodal Gemini:', mErr);
        }
      } else if (normFileType === 'xlsx') {
        try {
          const workbook = XLSX.read(buffer, { type: 'buffer' });
          const sheetNames = workbook.SheetNames;
          const rows: string[] = [];
          sheetNames.forEach(sheetName => {
            const sheet = workbook.Sheets[sheetName];
            const csv = XLSX.utils.sheet_to_csv(sheet);
            rows.push(`--- Bảng tính: ${sheetName} ---\n${csv}`);
          });
          contentToAnalyze = rows.join('\n\n');
        } catch (xErr) {
          console.warn('XLSX extraction failed, passing to multimodal Gemini:', xErr);
        }
      } else if (['jpg', 'jpeg', 'png'].includes(normFileType)) {
        inlineImagePart = {
          inlineData: {
            mimeType: normFileType === 'png' ? 'image/png' : 'image/jpeg',
            data: base64Data
          }
        };
      } else if (normFileType === 'pdf') {
        inlineImagePart = {
          inlineData: {
            mimeType: 'application/pdf',
            data: base64Data
          }
        };
      } else {
        // Fallback text decode for generic text files
        try {
          const textDecoded = buffer.toString('utf-8');
          if (textDecoded && textDecoded.length > 20) {
            contentToAnalyze = textDecoded;
          }
        } catch {
          // ignore
        }
      }
    }

    if (!contentToAnalyze && !inlineImagePart) {
      return res.status(400).json({
        error: 'Vui lòng cung cấp nội dung văn bản hoặc tệp đề thi hợp lệ (PDF, DOCX, XLSX, Ảnh JPG/PNG).'
      });
    }

    // System instruction and prompt
    const systemPrompt = `Bạn là chuyên gia sư phạm và AI trích xuất đề thi chuyên nghiệp cho nền tảng SmartExam Việt Nam.
Nhiệm vụ của bạn là đọc và phân tích tài liệu đề thi, bài tập hoặc bảng câu hỏi, sau đó bóc tách từng câu hỏi một cách trung thực và chính xác tuyệt đối.

CÁC NGUYÊN TẮC BẮT BUỘC:
1. KHÔNG BAO GIỜ TỰ BỊA ĐẶT câu hỏi hoặc đáp án không có trong tài liệu.
2. Giữ nguyên ngữ nghĩa, định dạng công thức toán học/khoa học bằng chuẩn LaTeX (ví dụ: $x^2 + 2x - 3 = 0$, $\\frac{-b}{2a}$, $\\sqrt{x}$, $\\in \\mathbb{R}$).
3. Bóc tách các lựa chọn trả lời (A, B, C, D...) đầy đủ.
4. CHỈ TRÍCH XUẤT ĐÁP ÁN ĐÚNG KHI TÀI LIỆU CÓ NÊU RÕ RÀNG (ví dụ: có bảng đáp án, có gạch chân, hoặc chú thích 'Đáp án: B'). Nếu tài liệu KHÔNG cung cấp đáp án, hãy để trống hoặc undefined, không được tự suy đoán.
5. CẮM CỜ NGHI NGỜ (isUncertain = true): Nếu câu hỏi bị mờ, scan mất góc, công thức không rõ ràng hoặc thiếu thông tin, phải đặt isUncertain: true và ghi rõ uncertaintyReason.
6. Xác định đúng loại câu hỏi (questionType):
   - 'single_choice': Trắc nghiệm 1 đáp án đúng (A, B, C, D)
   - 'multiple_choice': Trắc nghiệm chọn nhiều đáp án
   - 'true_false': Dạng Đúng / Sai (mỗi ý a, b, c, d là đúng hoặc sai)
   - 'fill_in_the_blank': Điền khuyết
   - 'numeric': Trả lời bằng số thực/nguyên
   - 'short_answer': Trả lời ngắn
   - 'essay': Tự luận
7. Ước tính độ khó (difficulty): 'easy' (Nhận biết), 'medium' (Thông hiểu), 'hard' (Vận dụng cao).
8. Nếu có số điểm ghi trong đề (ví dụ: [0.5 điểm]), trích xuất vào 'points', nếu không mặc định 1.
9. Đưa ra nhãn phân loại (tags) phù hợp với chủ đề bài học.`;

    const userPrompt = `Hãy trích xuất danh sách câu hỏi từ tài liệu sau:
Tên tệp: ${fileName || 'tailieu_dethi'}
Môn học gợi ý: ${subjectName || 'Tự động nhận diện'}
Khối lớp gợi ý: ${gradeHint || 'Khối 10'}

${contentToAnalyze ? `NỘI DUNG TÀI LIỆU:\n${contentToAnalyze.substring(0, 50000)}` : 'Vui lòng phân tích tệp đính kèm.'}`;

    const parts: any[] = [];
    if (inlineImagePart) {
      parts.push(inlineImagePart);
    }
    parts.push({ text: userPrompt });

    // Call Gemini 3.8 Flash model
    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: { parts },
      config: {
        systemInstruction: systemPrompt,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            documentTitle: { type: Type.STRING },
            subjectEstimated: { type: Type.STRING },
            totalQuestions: { type: Type.INTEGER },
            questions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  questionText: { type: Type.STRING, description: 'Nội dung câu hỏi, giữ nguyên LaTeX' },
                  questionType: {
                    type: Type.STRING,
                    enum: [
                      'single_choice',
                      'multiple_choice',
                      'true_false',
                      'fill_in_the_blank',
                      'numeric',
                      'short_answer',
                      'essay'
                    ]
                  },
                  difficulty: { type: Type.STRING, enum: ['easy', 'medium', 'hard'] },
                  options: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        id: { type: Type.STRING, description: 'A, B, C, D hoặc opt_1' },
                        text: { type: Type.STRING },
                        isCorrect: { type: Type.BOOLEAN }
                      },
                      required: ['id', 'text']
                    }
                  },
                  correctAnswer: { type: Type.STRING, description: 'Chỉ điền khi có đáp án rõ ràng trong đề' },
                  points: { type: Type.NUMBER },
                  explanation: { type: Type.STRING },
                  tags: { type: Type.ARRAY, items: { type: Type.STRING } },
                  sourcePage: { type: Type.INTEGER },
                  isUncertain: { type: Type.BOOLEAN },
                  uncertaintyReason: { type: Type.STRING },
                  confidenceScore: { type: Type.NUMBER }
                },
                required: ['questionText', 'questionType', 'difficulty', 'options', 'isUncertain']
              }
            }
          },
          required: ['totalQuestions', 'questions']
        }
      }
    });

    const rawJsonStr = (response.text ?? '{}').trim();
    const parsedJson = JSON.parse(rawJsonStr);

    // Validate with Zod
    const validatedData = ExtractedDocumentResponseSchema.safeParse(parsedJson);

    if (!validatedData.success) {
      console.warn('Zod validation warning:', validatedData.error);
      // Fallback: clean up questions
      const sanitizedQuestions = (parsedJson.questions || []).map((q: any) => ({
        questionText: q.questionText || 'Câu hỏi chưa rõ nội dung',
        questionType: q.questionType || 'single_choice',
        difficulty: q.difficulty || 'medium',
        options: Array.isArray(q.options) ? q.options : [],
        correctAnswer: q.correctAnswer || undefined,
        points: typeof q.points === 'number' ? q.points : 1,
        explanation: q.explanation || '',
        tags: Array.isArray(q.tags) ? q.tags : [],
        sourcePage: q.sourcePage || 1,
        isUncertain: Boolean(q.isUncertain),
        uncertaintyReason: q.uncertaintyReason || '',
        confidenceScore: typeof q.confidenceScore === 'number' ? q.confidenceScore : 0.85
      }));

      return res.json({
        success: true,
        documentTitle: parsedJson.documentTitle || fileName || 'Tài liệu đề thi',
        subjectEstimated: parsedJson.subjectEstimated || subjectName || 'Chung',
        totalQuestions: sanitizedQuestions.length,
        extractedCount: sanitizedQuestions.length,
        questions: sanitizedQuestions
      });
    }

    return res.json({
      success: true,
      extractedCount: validatedData.data.questions.length,
      ...validatedData.data
    });
  } catch (error: any) {
    console.error('Extraction error:', error);
    res.status(500).json({
      error: 'Không thể trích xuất câu hỏi từ tài liệu bằng AI.',
      details: error.message
    });
  }
};

app.post('/api/ai/extract-questions', handleExtractQuestions);
app.post('/api/extract-questions', handleExtractQuestions);

// ==========================================
// PHASE 4: AUTOMATIC SERVER-SIDE GRADING
// ==========================================

interface GradeSubmissionRequest {
  examId?: string;
  studentId?: string;
  totalPoints?: number;
  questions: Array<{
    id: string;
    questionText: string;
    questionType: string;
    difficulty?: 'easy' | 'medium' | 'hard';
    topicId?: string;
    topicName?: string;
    skillId?: string;
    skillName?: string;
    subjectId?: string;
    points?: number;
    options?: Array<{ id: string; text: string; isCorrect?: boolean }>;
    correctAnswer?: string | string[];
    gradingRule?: {
      exactMatch?: boolean;
      caseSensitive?: boolean;
      normalizeWhitespace?: boolean;
      acceptedAnswers?: string[];
      numericTolerance?: number;
      allowPartialCredit?: boolean;
    };
    essayRubric?: string;
  }>;
  answers: Record<string, {
    questionId: string;
    answer: string | string[];
  }>;
}

// Server-side deterministic grading engine
function gradeSingleQuestion(
  q: GradeSubmissionRequest['questions'][0],
  studentAnsObj: { questionId: string; answer: string | string[] } | undefined
): {
  questionId: string;
  questionType: string;
  studentAnswer: string | string[];
  score: number;
  maxScore: number;
  isCorrect: boolean;
  isPartial: boolean;
  needsTeacherReview: boolean;
  rubricNotes?: string;
  topicId?: string;
  topicName?: string;
  skillId?: string;
  skillName?: string;
  difficulty?: 'easy' | 'medium' | 'hard';
  subjectId?: string;
} {
  const qPoints = q.points || 1;
  const rawStudentAns = studentAnsObj?.answer;
  const studentAns = rawStudentAns !== undefined && rawStudentAns !== null ? rawStudentAns : '';
  const qType = q.questionType;

  const rule = q.gradingRule || {};
  const caseSensitive = rule.caseSensitive ?? false;
  const normalizeWs = rule.normalizeWhitespace ?? true;
  const numericTolerance = rule.numericTolerance ?? 0.001;
  const acceptedAnswers = rule.acceptedAnswers || [];
  const allowPartial = rule.allowPartialCredit ?? true;

  const cleanStr = (val: any): string => {
    let str = String(val ?? '');
    if (normalizeWs) {
      str = str.replace(/\s+/g, ' ').trim();
    }
    if (!caseSensitive) {
      str = str.toLowerCase();
    }
    return str;
  };

  // 1. Single Choice
  if (qType === 'single_choice') {
    const correctOpt = q.options?.find(o => o.isCorrect)?.id || (typeof q.correctAnswer === 'string' ? q.correctAnswer : '');
    const isCorr = cleanStr(studentAns) === cleanStr(correctOpt);
    return {
      questionId: q.id,
      questionType: qType,
      studentAnswer: studentAns,
      score: isCorr ? qPoints : 0,
      maxScore: qPoints,
      isCorrect: isCorr,
      isPartial: false,
      needsTeacherReview: false,
      topicId: q.topicId,
      topicName: q.topicName,
      skillId: q.skillId,
      skillName: q.skillName,
      difficulty: q.difficulty,
      subjectId: q.subjectId
    };
  }

  // 2. Multiple Choice (Supports Partial Credit)
  if (qType === 'multiple_choice') {
    const correctIds = (q.options?.filter(o => o.isCorrect).map(o => o.id) ||
      (Array.isArray(q.correctAnswer) ? q.correctAnswer : [q.correctAnswer].filter(Boolean))).map(id => cleanStr(id));
    
    const studentIds = (Array.isArray(studentAns) ? studentAns : [studentAns].filter(Boolean)).map(id => cleanStr(id));

    if (correctIds.length === 0) {
      return {
        questionId: q.id,
        questionType: qType,
        studentAnswer: studentAns,
        score: 0,
        maxScore: qPoints,
        isCorrect: false,
        isPartial: false,
        needsTeacherReview: false,
        topicId: q.topicId,
        topicName: q.topicName,
        skillId: q.skillId,
        skillName: q.skillName,
        difficulty: q.difficulty,
        subjectId: q.subjectId
      };
    }

    const correctSelected = studentIds.filter(id => correctIds.includes(id)).length;
    const incorrectSelected = studentIds.filter(id => !correctIds.includes(id)).length;

    let earnedScore = 0;
    let isCorr = false;
    let isPartial = false;

    if (correctSelected === correctIds.length && incorrectSelected === 0) {
      earnedScore = qPoints;
      isCorr = true;
    } else if (allowPartial && correctSelected > 0 && incorrectSelected === 0) {
      earnedScore = Number(((correctSelected / correctIds.length) * qPoints).toFixed(2));
      isPartial = true;
    } else if (allowPartial && correctSelected > incorrectSelected) {
      earnedScore = Number((((correctSelected - incorrectSelected) / correctIds.length) * qPoints).toFixed(2));
      earnedScore = Math.max(0, earnedScore);
      isPartial = earnedScore > 0;
    }

    return {
      questionId: q.id,
      questionType: qType,
      studentAnswer: studentAns,
      score: earnedScore,
      maxScore: qPoints,
      isCorrect: isCorr,
      isPartial,
      needsTeacherReview: false,
      topicId: q.topicId,
      topicName: q.topicName,
      skillId: q.skillId,
      skillName: q.skillName,
      difficulty: q.difficulty,
      subjectId: q.subjectId
    };
  }

  // 3. True / False
  if (qType === 'true_false') {
    const canonicalAns = cleanStr(q.correctAnswer || (q.options?.find(o => o.isCorrect)?.id));
    const cleanStudent = cleanStr(studentAns);
    // Support boolean terms true/false, dung/sai, 1/0
    const normalizeTf = (val: string) => {
      if (['true', 'dung', 'đúng', '1', 't'].includes(val)) return 'true';
      if (['false', 'sai', '0', 'f'].includes(val)) return 'false';
      return val;
    };
    const isCorr = normalizeTf(cleanStudent) === normalizeTf(canonicalAns) && cleanStudent !== '';

    return {
      questionId: q.id,
      questionType: qType,
      studentAnswer: studentAns,
      score: isCorr ? qPoints : 0,
      maxScore: qPoints,
      isCorrect: isCorr,
      isPartial: false,
      needsTeacherReview: false,
      topicId: q.topicId,
      topicName: q.topicName,
      skillId: q.skillId,
      skillName: q.skillName,
      difficulty: q.difficulty,
      subjectId: q.subjectId
    };
  }

  // 4. Numeric Answers (Supports Numeric Tolerance, scientific notation, comma/dot decimals)
  if (qType === 'numeric') {
    const parseNum = (v: any): number => {
      if (typeof v === 'number') return v;
      const str = String(v ?? '').trim().replace(',', '.');
      return parseFloat(str);
    };

    const targetNum = parseNum(q.correctAnswer);
    const studentNum = parseNum(studentAns);
    const isValidStudentNum = !isNaN(studentNum) && String(studentAns).trim() !== '';

    let isCorr = false;
    if (isValidStudentNum && !isNaN(targetNum)) {
      const diff = Math.abs(studentNum - targetNum);
      isCorr = diff <= numericTolerance;
    }

    // Also check accepted alternatives if any
    if (!isCorr && isValidStudentNum && acceptedAnswers.length > 0) {
      for (const alt of acceptedAnswers) {
        const altNum = parseNum(alt);
        if (!isNaN(altNum) && Math.abs(studentNum - altNum) <= numericTolerance) {
          isCorr = true;
          break;
        }
      }
    }

    return {
      questionId: q.id,
      questionType: qType,
      studentAnswer: studentAns,
      score: isCorr ? qPoints : 0,
      maxScore: qPoints,
      isCorrect: isCorr,
      isPartial: false,
      needsTeacherReview: false,
      topicId: q.topicId,
      topicName: q.topicName,
      skillId: q.skillId,
      skillName: q.skillName,
      difficulty: q.difficulty,
      subjectId: q.subjectId
    };
  }

  // 5. Fill in the blank & Short answer (Exact match, whitespace normalization, case matching, accepted alternatives)
  if (qType === 'fill_in_the_blank' || qType === 'short_answer') {
    const targetStr = cleanStr(q.correctAnswer);
    const cleanStudent = cleanStr(studentAns);
    const allAccepted = [targetStr, ...acceptedAnswers.map(cleanStr)].filter(Boolean);

    let isCorr = false;
    if (cleanStudent !== '') {
      isCorr = allAccepted.some(acc => {
        if (rule.exactMatch) {
          return cleanStudent === acc;
        }
        return cleanStudent === acc || cleanStudent.includes(acc) || acc.includes(cleanStudent);
      });
    }

    return {
      questionId: q.id,
      questionType: qType,
      studentAnswer: studentAns,
      score: isCorr ? qPoints : 0,
      maxScore: qPoints,
      isCorrect: isCorr,
      isPartial: false,
      needsTeacherReview: false,
      topicId: q.topicId,
      topicName: q.topicName,
      skillId: q.skillId,
      skillName: q.skillName,
      difficulty: q.difficulty,
      subjectId: q.subjectId
    };
  }

  // 6. Essay questions: Teacher grades manually; AI provides suggestions based on rubric; never overrides teacher
  if (qType === 'essay') {
    return {
      questionId: q.id,
      questionType: qType,
      studentAnswer: studentAns,
      score: 0, // Pending teacher manual review & confirmation
      maxScore: qPoints,
      isCorrect: false,
      isPartial: false,
      needsTeacherReview: true,
      rubricNotes: q.essayRubric || 'Chấm điểm tự luận theo thang điểm và hướng dẫn giáo viên.',
      topicId: q.topicId,
      topicName: q.topicName,
      skillId: q.skillId,
      skillName: q.skillName,
      difficulty: q.difficulty,
      subjectId: q.subjectId
    };
  }

  // Fallback
  return {
    questionId: q.id,
    questionType: qType,
    studentAnswer: studentAns,
    score: 0,
    maxScore: qPoints,
    isCorrect: false,
    isPartial: false,
    needsTeacherReview: false,
    topicId: q.topicId,
    topicName: q.topicName,
    skillId: q.skillId,
    skillName: q.skillName,
    difficulty: q.difficulty,
    subjectId: q.subjectId
  };
}

// Server endpoint for automatic grading
app.post('/api/grading/auto-grade', (req, res) => {
  try {
    const { questions, answers, totalPoints } = req.body as GradeSubmissionRequest;

    if (!Array.isArray(questions)) {
      return res.status(400).json({ error: 'Danh sách câu hỏi không hợp lệ.' });
    }

    const questionResults = questions.map(q => {
      const studentAns = answers ? answers[q.id] : undefined;
      return gradeSingleQuestion(q, studentAns);
    });

    const calculatedScore = questionResults.reduce((sum, r) => sum + r.score, 0);
    const sumMaxScore = questionResults.reduce((sum, r) => sum + r.maxScore, 0);
    const maxScore = totalPoints || (sumMaxScore > 0 ? sumMaxScore : 10);

    // Normalize final score to totalPoints scale if sumMaxScore differs
    const finalScore = sumMaxScore > 0
      ? Number(Math.min(maxScore, (calculatedScore / sumMaxScore) * maxScore).toFixed(2))
      : 0;

    const percentage = maxScore > 0 ? Math.round((finalScore / maxScore) * 100) : 0;
    const passed = percentage >= 50;
    const hasPendingReview = questionResults.some(r => r.needsTeacherReview);

    res.json({
      success: true,
      score: finalScore,
      maxScore,
      percentage,
      passed,
      hasPendingReview,
      questionResults
    });
  } catch (error: any) {
    console.error('Auto grading error:', error);
    res.status(500).json({ error: 'Lỗi máy chủ khi chấm bài tự động.', details: error.message });
  }
});

// Endpoint: AI suggests essay score and feedback based on teacher rubric
// Note: Suggestions only! Final score must be confirmed by teacher.
app.post('/api/grading/essay-ai-suggestion', async (req, res) => {
  try {
    const {
      questionText,
      studentAnswer,
      maxScore = 2,
      essayRubric,
      sampleSolution
    } = req.body;

    if (!questionText || !studentAnswer) {
      return res.status(400).json({ error: 'Thiếu thông tin câu hỏi hoặc bài làm của học sinh.' });
    }

    const prompt = `Bạn là trợ lý chấm thi sư phạm khách quan và chuẩn xác.
Hãy đọc câu hỏi tự luận, hướng dẫn chấm (rubric), đáp án tham khảo (nếu có) và bài làm của học sinh để đưa ra điểm gợi ý THAM KHẢO cho giáo viên.

ĐIỀU KIỆN QUAN TRỌNG:
- Điểm này CHỈ LÀ GỢI Ý (Suggestion). Giáo viên là người quyết định điểm cuối cùng.
- Không tự suy diễn hay chấm khống.
- Thang điểm tối đa: ${maxScore}.
- Trả về JSON có cấu trúc chính xác:
  {
    "suggestedScore": number, // từ 0 đến ${maxScore}
    "criteriaMet": string[],
    "criteriaMissing": string[],
    "strengths": string,
    "weaknesses": string,
    "feedbackForStudent": string,
    "teacherNote": string
  }

CÂU HỎI:
${questionText}

HƯỚNG DẪN CHẤM / RUBRIC CỦA GIÁO VIÊN:
${essayRubric || 'Chấm theo tính đúng đắn, lập luận logic và diễn đạt.'}

ĐÁP ÁN THAM KHẢO (NẾU CÓ):
${sampleSolution || 'Không có sẵn'}

BÀI LÀM CỦA HỌC SINH:
${studentAnswer}`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json'
      }
    });

    const parsed = JSON.parse(response.text || '{}');
    const safeScore = typeof parsed.suggestedScore === 'number'
      ? Math.max(0, Math.min(maxScore, parsed.suggestedScore))
      : 0;

    res.json({
      success: true,
      suggestedScore: safeScore,
      maxScore,
      criteriaMet: parsed.criteriaMet || [],
      criteriaMissing: parsed.criteriaMissing || [],
      strengths: parsed.strengths || '',
      weaknesses: parsed.weaknesses || '',
      feedbackForStudent: parsed.feedbackForStudent || '',
      teacherNote: parsed.teacherNote || 'Điểm gợi ý từ AI theo rubric, giáo viên vui lòng duyệt trước khi chốt.'
    });
  } catch (error: any) {
    console.error('Essay AI Suggestion Error:', error);
    res.status(500).json({ error: 'Không thể tạo gợi ý chấm điểm tự luận.', details: error.message });
  }
});

// Endpoint: Gemini Learning Analysis based STRICTLY on actual student data
app.post('/api/ai/learning-analysis', async (req, res) => {
  try {
    const {
      studentName,
      studentId,
      topicStats,
      weaknesses,
      recentAttempts
    } = req.body;

    if (!studentId || !Array.isArray(topicStats)) {
      return res.status(400).json({ error: 'Dữ liệu thống kê học sinh không đầy đủ.' });
    }

    // Build evidence table for Gemini to analyze
    const evidenceData = {
      studentName: studentName || 'Học sinh',
      topicStats: topicStats.map((t: any) => ({
        topicName: t.topicName,
        subjectName: t.subjectName,
        totalQuestions: t.totalQuestions,
        correctAnswers: t.correctAnswers,
        accuracyRate: `${t.accuracyRate}%`,
        status: t.status,
        trend: t.trend,
        easyAccuracy: `${t.easyQuestions?.accuracy || 0}%`,
        mediumAccuracy: `${t.mediumQuestions?.accuracy || 0}%`,
        hardAccuracy: `${t.hardQuestions?.accuracy || 0}%`
      })),
      weaknesses: (weaknesses || []).map((w: any) => ({
        topicName: w.topicName,
        status: w.status,
        trend: w.trend,
        struggledDifficulty: w.struggledDifficulty,
        evidenceCount: w.evidenceCount
      })),
      recentAttempts: (recentAttempts || []).map((a: any) => ({
        examTitle: a.examTitle,
        score: a.score,
        maxScore: a.maxScore,
        percentage: `${a.percentage}%`,
        date: a.submitTime || a.createdAt
      }))
    };

    const prompt = `Bạn là cố vấn giáo dục AI cao cấp của hệ thống SmartExam.
Dưới đây là BẰNG CHỨNG HỌC TẬP THỰC TẾ TRÍCH XUẤT TỪ CƠ SỞ DỮ LIỆU của học sinh ${evidenceData.studentName}.

NGUYÊN TẮC BẮT BUỘC:
1. KHÔNG ĐƯỢC TỰ BỊA ĐẶT ĐIỂM SỐ, câu hỏi, chủ đề hoặc thông số thống kê không có trong dữ liệu cung cấp.
2. MỌI NHẬN XÉT, KHUYẾN NGHỊ PHẢI DỰA TRÊN DỮ LIỆU ĐÃ CUNG CẤP.
3. Nếu một chủ đề có "status": "Insufficient data" (chưa đủ dữ liệu), KHÔNG ĐƯỢC coi là học sinh yếu kém, mà hãy hướng dẫn học sinh làm thêm bài tập để có đủ cơ sở đánh giá.
4. Trả về định dạng JSON thuần túy theo schema sau:
{
  "overallSummary": string, // Nhận xét súc tích, mang tính động viên và khoa học
  "knowledgeGaps": [
    { "topicName": string, "reason": string, "evidence": string }
  ],
  "recurringMistakes": [
    { "topicName": string, "description": string, "frequency": number }
  ],
  "improvements": [
    { "topicName": string, "progress": string }
  ],
  "revisionRecommendations": [
    { "topicName": string, "suggestedStrategy": string, "priority": "high" | "medium" | "low" }
  ],
  "teacherSummary": string // Tóm tắt ngắn gọn dành riêng cho giáo viên để hỗ trợ học sinh
}

DỮ LIỆU THỰC TẾ:
${JSON.stringify(evidenceData, null, 2)}`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json'
      }
    });

    const parsed = JSON.parse(response.text || '{}');
    res.json({
      success: true,
      studentId,
      studentName: evidenceData.studentName,
      generatedAt: new Date().toISOString(),
      ...parsed
    });
  } catch (error: any) {
    console.error('Learning analysis error:', error);
    res.status(500).json({ error: 'Không thể phân tích học tập bằng AI.', details: error.message });
  }
});


// Setup Vite middleware in dev or static files in production
async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SmartExam Server running on http://0.0.0.0:${PORT} [${isProduction ? 'prod' : 'dev'}]`);
  });
}

startServer().catch(console.error);
