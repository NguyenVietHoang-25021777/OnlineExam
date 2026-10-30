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

// AI Question Extraction from Document Content or Base64 File
app.post('/api/ai/extract-questions', async (req, res) => {
  try {
    const {
      fileData, // base64 encoded string
      fileName,
      fileType, // 'pdf' | 'docx' | 'xlsx' | 'jpg' | 'jpeg' | 'png' | 'text'
      rawText,
      subjectName,
      gradeHint
    } = req.body;

    let contentToAnalyze: string = rawText || '';
    let inlineImagePart: any = null;

    // Parse office docs or extract text if rawText not supplied
    if (fileData && !contentToAnalyze) {
      const buffer = Buffer.from(fileData, 'base64');

      if (fileType === 'docx') {
        try {
          const mammothResult = await mammoth.extractRawText({ buffer });
          contentToAnalyze = mammothResult.value;
        } catch (mErr) {
          console.warn('Mammoth extraction failed, passing to multimodal Gemini:', mErr);
        }
      } else if (fileType === 'xlsx') {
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
      } else if (['jpg', 'jpeg', 'png'].includes(fileType)) {
        inlineImagePart = {
          inlineData: {
            mimeType: fileType === 'png' ? 'image/png' : 'image/jpeg',
            data: fileData
          }
        };
      } else if (fileType === 'pdf') {
        inlineImagePart = {
          inlineData: {
            mimeType: 'application/pdf',
            data: fileData
          }
        };
      }
    }

    if (!contentToAnalyze && !inlineImagePart) {
      return res.status(400).json({
        error: 'Vui lòng cung cấp nội dung văn bản hoặc tệp hợp lệ (PDF, DOCX, XLSX, Ảnh JPG/PNG).'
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
        questions: sanitizedQuestions
      });
    }

    return res.json({
      success: true,
      ...validatedData.data
    });
  } catch (error: any) {
    console.error('Extraction error:', error);
    res.status(500).json({
      error: 'Không thể trích xuất câu hỏi từ tài liệu bằng AI.',
      details: error.message
    });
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
