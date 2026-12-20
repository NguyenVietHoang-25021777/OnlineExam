export type UserRole = 'admin' | 'teacher' | 'student';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  requestedRole?: UserRole;
  teacherApprovalStatus?: 'none' | 'pending' | 'approved' | 'revoked';
  phoneNumber?: string;
  status: 'active' | 'inactive' | 'pending' | 'suspended';
  photoURL?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdminRecord {
  uid: string;
  email: string;
  displayName?: string;
  createdAt: string;
  grantedBy?: string;
}

export interface StudentExamHistoryItem {
  id: string;
  examTitle: string;
  subjectName: string;
  score: number;
  maxScore: number;
  date: string;
  status: 'passed' | 'failed';
}

export interface Student {
  id: string;
  teacherId: string;
  userId?: string; // Linked auth user if exists
  fullName: string;
  studentCode: string; // e.g. HS-1001
  email: string;
  phone?: string;
  dateOfBirth?: string;
  gender?: 'male' | 'female' | 'other';
  classIds: string[];
  classId?: string;
  status: 'active' | 'inactive';
  notes?: string;
  isSample?: boolean;
  createdAt: string;
  updatedAt: string;
  averageScore?: number;
  examHistory?: StudentExamHistoryItem[];
}

export interface ClassRoom {
  id: string;
  teacherId: string;
  createdBy?: string;
  teacherName?: string;
  teacherIds?: string[];
  teacherNames?: string[];
  name: string; // e.g. 10A1, 10A2
  code: string; // e.g. CLS-10A1
  grade: string; // e.g. Lớp 10, Lớp 11
  academicYear: string; // e.g. 2025-2026
  homeroomTeacher?: string;
  room?: string;
  subjectIds: string[];
  studentIds: string[];
  status: 'active' | 'archived';
  description?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Subject {
  id: string;
  teacherId: string;
  name: string; // e.g. Toán học, Tin học, Tiếng Anh
  code: string; // e.g. TOAN10, TIN10
  color: string; // e.g. #3b82f6, #10b981
  description?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Topic {
  id: string;
  teacherId: string;
  subjectId: string;
  name: string; // e.g. Chương 1: Hàm số và Đồ thị
  order: number;
  description?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Skill {
  id: string;
  teacherId: string;
  subjectId: string;
  topicId?: string;
  name: string; // e.g. Tìm tập xác định của hàm số
  code: string; // e.g. K1-TXD
  difficulty: 'easy' | 'medium' | 'hard';
  description?: string;
  createdAt: string;
  updatedAt: string;
}

export interface FileAttachment {
  name: string;
  url: string;
  size?: number;
  type?: string;
  fileId?: string;
  storagePath?: string;
}

export interface UploadedFileRecord {
  fileId: string;
  originalName: string;
  storageProvider: 'supabase' | 'server';
  bucketName: string;
  objectPath: string;
  mimeType: string;
  fileSize: number;
  uploadedBy: string;
  uploadedByRole: 'teacher' | 'student';
  classId?: string | null;
  assignmentId?: string | null;
  examId?: string | null;
  createdAt: string;
  status: 'uploaded' | 'verified' | 'completed' | 'failed';
  downloadUrl?: string;
  // Backwards compatibility fields
  teacherId?: string;
  studentId?: string | null;
  originalFileName?: string;
  storagePath?: string;
  uploadedAt?: string;
  uploadStatus?: 'completed' | 'failed' | 'processing';
}

export interface StorageUsageInfo {
  totalBytes: number;
  limitBytes: number; // 1 GB = 1073741824 bytes
  usedMB: number;
  limitMB: number; // 1024 MB
  percentUsed: number;
  warningThreshold: number; // e.g. 80%
  isNearLimit: boolean;
  totalFiles: number;
}

export interface StorageConfigStatus {
  configured: boolean;
  provider: 'supabase' | 'server_fallback';
  bucket: string;
  missingVars?: string[];
  message: string;
}



export type LearningItemType = 'homework' | 'examination';
export type PracticeCategory = 'classroom_topic' | 'thptqg';
export type StudentLearningItemStatus = 'not_started' | 'in_progress' | 'submitted' | 'graded' | 'overdue';

export interface Assignment {
  id: string;
  type?: 'homework' | 'examination';
  assignmentMode?: 'file' | 'online_quiz';
  linkedExamId?: string;
  /** Structured practice classification: 'classroom_topic' or 'thptqg' */
  practiceCategory?: PracticeCategory;
  gradeLevel?: string;
  /** Reference ID to Topic (chapter) in Subject & Curriculum management */
  curriculumChapterId?: string;
  /** Cached display fallback only; UI resolves live name by curriculumChapterId */
  curriculumChapterName?: string;
  /** Optional reference ID to Skill (lesson/subtopic) within the chapter */
  curriculumLessonId?: string;
  /** Cached display fallback only; UI resolves live name by curriculumLessonId */
  curriculumLessonName?: string;
  teacherId: string;
  classIds: string[];
  classId?: string;
  classNames?: string[];
  studentIds?: string[];
  subjectId: string;
  subjectName: string;
  title: string;
  description: string;
  deadline: string;
  dueDate?: string;
  totalPoints: number;
  attachments: FileAttachment[];
  questions?: Question[];
  submissionRequirements?: string;
  status: 'published' | 'draft' | 'closed' | 'archived';
  submissionsCount: number;
  totalStudents?: number;
  createdAt: string;
  updatedAt: string;
}

export interface HomeworkSubmission {
  id: string;
  assignmentId: string;
  assignmentTitle?: string;
  studentId: string;
  studentUid?: string;
  userId?: string;
  studentEmail?: string;
  studentName: string;
  classId?: string;
  teacherId: string;
  content: string;
  attachments: FileAttachment[];
  status: 'submitted' | 'graded' | 'late' | 'in_progress' | 'draft' | 'failed';
  isLate?: boolean;
  grade?: number;
  maxScore?: number;
  feedback?: string;
  submittedAt: string;
  gradedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export type ExamTemplateType = 'custom' | 'standard_10pt';

export type TrueFalseStatementKey = 'a' | 'b' | 'c' | 'd';

export type ExamResultReleaseMode =
  | 'score_only'
  | 'immediate_with_answers'
  | 'after_exam_ends'
  | 'manual_publish';

export type LeaderboardVisibilityMode =
  | 'immediate'
  | 'after_exam_ends'
  | 'manual_publish';

export type StandardExamSectionId = 'part_1_mcq' | 'part_2_tf' | 'part_3_short';

export interface ExamSectionConfig {
  id: StandardExamSectionId;
  title: string;
  description?: string;
  questionType: 'single_choice' | 'multiple_choice' | 'true_false' | 'short_answer';
  questionCount: number;
  pointsPerQuestion: number;
  maxPoints?: number;
  totalPoints?: number;
}

export interface ExamSectionScoreBreakdown {
  sectionId: StandardExamSectionId;
  title: string;
  questionType?: 'single_choice' | 'multiple_choice' | 'true_false' | 'short_answer';
  score: number;
  maxScore: number;
  earnedPoints?: number;
  maxPoints?: number;
  questionCount?: number;
  totalCount?: number;
  correctCount: number; // For Part I & III: number of correct questions; For Part II: number of fully correct questions
  correctStatementsCount?: number; // For Part II: number of correct statements out of 16
  totalStatementsCount?: number; // For Part II: 16
}

export type ExamAttemptScoringPolicy = 'highest' | 'latest';

export type ExamLaunchMode = 'resume_or_start' | 'retake' | 'view_result';

export interface ExamLaunchRequest {
  exam: Examination;
  mode?: ExamLaunchMode;
  attemptId?: string;
}

export interface Examination {
  id: string;
  type?: 'homework' | 'examination';
  isHomeworkQuiz?: boolean;
  /** Structured practice classification: 'classroom_topic' or 'thptqg' */
  practiceCategory?: PracticeCategory;
  gradeLevel?: string;
  /** Reference ID to Topic (chapter) in Subject & Curriculum management */
  curriculumChapterId?: string;
  /** Cached display fallback only; UI resolves live name by curriculumChapterId */
  curriculumChapterName?: string;
  /** Optional reference ID to Skill (lesson/subtopic) within the chapter */
  curriculumLessonId?: string;
  /** Cached display fallback only; UI resolves live name by curriculumLessonId */
  curriculumLessonName?: string;
  /** Maximum attempts allowed. 0 = unlimited, >= 1 = exact limit, undefined = default 1 */
  maxAttempts?: number;
  /** Official score policy when multiple attempts are allowed: 'highest' (default) or 'latest' */
  attemptScoringPolicy?: ExamAttemptScoringPolicy;
  allowLateSubmission?: boolean;
  allowReviewAttempts?: boolean;
  passingScore?: number;
  teacherId: string;
  title: string;
  description?: string;
  templateType?: ExamTemplateType;
  examTemplateType?: ExamTemplateType;
  scoringVersion?: string;
  sections?: ExamSectionConfig[];
  resultReleaseMode?: ExamResultReleaseMode;
  leaderboardVisibility?: LeaderboardVisibilityMode;
  resultsPublished?: boolean;
  resultsPublishedAt?: string;
  classIds: string[];
  classId?: string;
  classNames?: string[];
  studentIds?: string[];
  subjectId: string;
  subjectName: string;
  durationMinutes: number;
  totalQuestions: number;
  totalPoints: number;
  startTime?: string;
  endTime?: string;
  deadline?: string;
  dueDate?: string;
  attachments?: FileAttachment[];
  status: 'draft' | 'scheduled' | 'active' | 'published' | 'completed' | 'closed' | 'archived';
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  allowNavigation: boolean;
  /** Reusable shared stimulus groups (passages, experiments, diagrams, tables, formulas) linked to questions */
  stimulusGroups?: SharedStimulusGroup[];
  questions: Question[]; // Immutable snapshot of questions at time of publishing
  submissionsCount?: number;
  averageScore?: number;
  scheduledDate?: string;
  createdAt: string;
  updatedAt: string;
}

export interface StudentAnswerItem {
  questionId: string;
  answer: any;
  markedForReview?: boolean;
  updatedAt: string;
}

export interface ExamAttempt {
  id: string;
  examId: string;
  examTitle?: string;
  subjectName?: string;
  templateType?: ExamTemplateType;
  examTemplateType?: ExamTemplateType;
  resultReleaseMode?: ExamResultReleaseMode;
  answersReleased?: boolean;
  studentId: string;
  studentUid?: string;
  userId?: string;
  studentCode?: string;
  studentName: string;
  studentEmail?: string;
  avatarUrl?: string;
  classId?: string;
  className?: string;
  teacherId: string;
  startTime: string;
  submitTime?: string;
  submittedAt?: string;
  completionTimeSeconds?: number;
  attemptNumber?: number;
  isLate?: boolean;
  deadline: string;
  status: 'in_progress' | 'submitted' | 'graded' | 'timeout' | 'abandoned';
  answers: Record<string, any>; // map questionId -> StudentAnswerItem or raw answer
  randomizedQuestionIds: string[];
  randomizedOptionsMap?: Record<string, string[]>; // questionId -> optionIds order
  score?: number;
  totalScore?: number;
  maxScore?: number;
  percentage?: number;
  passed?: boolean;
  correctCount?: number;
  wrongCount?: number;
  unansweredCount?: number;
  mcqCorrectCount?: number;
  trueFalseCorrectStatementsCount?: number;
  shortAnswerCorrectCount?: number;
  sectionScores?: ExamSectionScoreBreakdown[];
  gradingResults?: Record<string, QuestionGradingResult>;
  questionGradingResults?: QuestionGradingResult[];
  gradingCompletedAt?: string;
  gradingPending?: boolean;
  hasPendingEssayGrading?: boolean;
  feedback?: string;
  gradedAt?: string;
  serverPersisted?: boolean;
  persistenceBackend?: 'supabase' | 'firestore' | 'supabase+firestore';
  lastSavedAt?: string;
  focusLossCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface ExamLeaderboardEntry {
  rank: number;
  attemptId: string;
  examId: string;
  studentId: string;
  studentUid: string;
  studentName: string;
  studentCode: string;
  studentEmail?: string;
  avatarUrl?: string;
  classId: string;
  className: string;
  score: number;
  maxScore: number;
  percentage: number;
  passed: boolean;
  completionTimeSeconds: number;
  formattedCompletionTime: string;
  startTime: string;
  submitTime: string;
  status: 'submitted' | 'graded' | 'timeout';
  attemptCount: number;
  isTied: boolean;
}

export interface ClassMessage {
  id: string;
  classId: string;
  className?: string;
  senderId: string;
  senderName: string;
  senderRole: UserRole;
  senderAvatar?: string;
  content: string;
  createdAt: string;
  createdAtMs: number;
  deliveryStatus?: 'sending' | 'sent' | 'failed';
  clientTempId?: string;
  errorMessage?: string;
}

export type MonitoringEventType =
  | 'tab_hidden'
  | 'tab_visible'
  | 'window_blur'
  | 'window_focus'
  | 'offline'
  | 'online'
  | 'page_reload'
  | 'fullscreen_exit';

export interface ExamMonitoringEvent {
  id: string;
  attemptId: string;
  examId: string;
  studentId: string;
  studentName: string;
  teacherId: string;
  eventType: MonitoringEventType;
  timestamp: string;
  durationMs?: number;
  details?: string;
  createdAt: string;
}

export interface ExamGeneratorCriteria {
  title: string;
  practiceCategory?: PracticeCategory;
  gradeLevel?: string;
  curriculumChapterId?: string;
  curriculumLessonId?: string;
  subjectId: string;
  topicId?: string;
  skillId?: string;
  classIds: string[];
  durationMinutes: number;
  totalPoints: number;
  easyPercent: number; // e.g. 40
  mediumPercent: number; // e.g. 40
  hardPercent: number; // e.g. 20
  totalQuestions: number;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  allowNavigation: boolean;
  deadline?: string;
  startTime?: string;
}

export interface ActivityItem {
  id: string;
  title: string;
  description: string;
  timestamp: string;
  type: 'student' | 'class' | 'exam' | 'system';
  actorName: string;
}

export type QuestionType =
  | 'single_choice'
  | 'multiple_choice'
  | 'true_false'
  | 'fill_in_the_blank'
  | 'numeric'
  | 'short_answer'
  | 'essay';

export type DifficultyLevel = 'easy' | 'medium' | 'hard';

export type DiagramSourceType =
  | 'tikz'
  | 'pgfplots'
  | 'includegraphics'
  | 'uploaded_image'
  | 'pdf_crop'
  | 'svg';

export interface QuestionDiagram {
  id: string;
  sourceType: DiagramSourceType;
  /** Sanitized SVG markup for rendered TikZ / PGFPlots or SVG diagrams */
  svgContent?: string;
  /** Private storage URL (/api/storage/download/:fileId) or data URL */
  imageUrl?: string;
  /** File ID in private storage registry */
  fileId?: string;
  /** Storage path in private storage */
  storagePath?: string;
  /** Original LaTeX snippet (\begin{tikzpicture}...\end{tikzpicture} or \includegraphics{...}) */
  rawSource?: string;
  /** Original referenced image path in LaTeX (e.g. "figures/triangle.png") */
  referencedPath?: string;
  /** Optional caption or figure label */
  caption?: string;
  /** Render status */
  status: 'rendered' | 'missing_asset' | 'unsupported_tikz' | 'needs_review';
  /** Warning message if missing asset or unsupported TikZ macro */
  warning?: string;
  /** Normalized bounding box [ymin, xmin, ymax, xmax] (0-1000) if cropped from PDF/image */
  boundingBox?: [number, number, number, number];
  /** Page index (0-based) if cropped from PDF */
  pageIndex?: number;
  /** Optional display size preset for question/option image rendering */
  displaySize?: 'sm' | 'md' | 'lg';
}

export interface SharedStimulusTable {
  id: string;
  caption?: string;
  headers: string[];
  rows: string[][];
}

export interface SharedStimulusGroup {
  /** Stable unique identifier for this shared stimulus group */
  id: string;
  /** Short teacher/student-facing label (e.g. "Dữ kiện dùng chung cho Câu 1 và Câu 2") */
  title: string;
  /** Original introductory cue line from source document if present */
  introDirective?: string;
  /** Shared text passage, physical parameters, constants, and LaTeX formulas */
  content: string;
  /** Shared diagrams and images belonging to this stimulus group */
  diagrams?: QuestionDiagram[];
  /** Shared image URLs for legacy compatibility */
  images?: string[];
  /** Structured shared data tables preserving headers, units, and values */
  tables?: SharedStimulusTable[];
  /** Ordered IDs (or tempIds during review) of questions linked to this shared stimulus */
  linkedQuestionIds: string[];
  /** Original 1-based question numbers referenced in source document (helpful during extraction/review) */
  linkedQuestionNumbers?: number[];
  /** Source page number(s) where this shared stimulus appeared */
  sourcePages?: number[];
  /** Original source excerpt shown to teachers when confidence is low */
  sourceExcerpt?: string;
  /** Detection confidence score (0..1) */
  confidenceScore?: number;
  /** Flagged when detection is uncertain and needs teacher confirmation */
  needsReview?: boolean;
  /** Human-readable explanation of why this group needs review */
  reviewReason?: string;
  /** How this group was detected or created */
  detectionSource?: 'explicit_cue' | 'structural_context' | 'ai_multimodal' | 'manual';
  createdAt?: string;
  updatedAt?: string;
}

export interface QuestionOption {
  id: string; // 'A', 'B', 'C', 'D' or 'a', 'b', 'c', 'd'
  label?: string;
  text: string;
  content?: string;
  isCorrect?: boolean;
  diagrams?: QuestionDiagram[];
}

export interface Question {
  id: string;
  questionId?: string;
  order?: number;
  teacherId?: string;
  createdBy?: string;
  questionText: string;
  content?: string; // alias for questionText
  latexSource?: string; // Original LaTeX snippet when converted from LaTeX
  sectionId?: StandardExamSectionId;
  subjectId: string;
  subjectName?: string;
  grade?: string;
  topic?: string;
  topicId?: string;
  topicName?: string;
  skillId?: string;
  skillName?: string;
  questionType: QuestionType;
  type?: QuestionType; // alias for questionType
  difficulty: DifficultyLevel;
  options: QuestionOption[];
  correctAnswer?: string | string[]; // Can be option ID ('A') or text or array
  statementAnswers?: Record<string, boolean>; // For Part II True/False statements: { a: true, b: false, c: true, d: false }
  acceptedAnswers?: string[]; // Alternative accepted answers for short_answer
  maxLength?: number;
  gradingRule?: QuestionGradingRule | string;
  points: number;
  explanation?: string;
  tags?: string[];
  images?: string[];
  diagrams?: QuestionDiagram[];
  /** Foreign link to Examination.stimulusGroups[].id when this question belongs to a shared context */
  stimulusGroupId?: string;
  /** Explicit flag recording whether this question belongs to a shared stimulus group (false = independent) */
  hasSharedStimulus?: boolean;
  /** 1-based position of this question within its shared stimulus group */
  stimulusQuestionIndex?: number;
  /** Explicit flag indicating this question has its own individual image(s)/diagram(s) */
  hasIndividualMedia?: boolean;
  /** Optional reference to a figure or table label on a previous page */
  referencedFigureLabel?: string;
  source?: string;
  sourceDocumentId?: string;
  sourceFileName?: string;
  sourcePage?: number;
  sourcePages?: number[];
  status?: 'draft' | 'approved' | 'archived';
  usageCount?: number;
  isUncertain?: boolean;
  uncertaintyReason?: string;
  confidenceScore?: number; // 0 to 1
  createdAt: string;
  updatedAt?: string;
}

export type ExamQuestion = Question;

export type ExtractionJobMode = 'quality' | 'fast';

export interface ExtractionChunkState {
  chunkIndex: number;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  charLength: number;
  questionsCount: number;
  questions: ExtractedQuestionDraft[];
  stimulusGroups?: SharedStimulusGroup[];
  error?: string;
  attempts: number;
  startedAt?: string;
  completedAt?: string;
}

export interface ExtractionJob {
  id: string;
  documentId: string;
  teacherId?: string;
  fileId?: string;
  fileName: string;
  fileType: string;
  fileUrl?: string;
  storagePath?: string;
  subjectId?: string;
  mode: ExtractionJobMode;
  modelUsed: string;
  thinkingLevel: 'HIGH' | 'LOW';
  status: 'pending' | 'queued' | 'processing' | 'completed' | 'partial' | 'failed' | 'cancelled';
  totalChunks: number;
  processedChunks: number;
  failedChunks: number;
  progressPercent: number;
  extractedQuestionsCount: number;
  questions: ExtractedQuestionDraft[];
  stimulusGroups?: SharedStimulusGroup[];
  chunks: ExtractionChunkState[];
  error?: string;
  errorMessage?: string;
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
}

export interface UploadedDocument {
  id: string;
  teacherId: string;
  fileId?: string;
  fileName: string;
  title?: string; // alias
  fileType: 'pdf' | 'docx' | 'xlsx' | 'jpg' | 'jpeg' | 'png' | 'tex' | 'zip';
  fileSize: number;
  fileUrl: string;
  storagePath: string;
  subjectId?: string;
  status: 'uploaded' | 'processing' | 'extracted' | 'partial' | 'error' | 'failed';
  extractedQuestionsCount: number;
  extractedCount?: number; // alias
  extractionJobId?: string;
  extractionMode?: ExtractionJobMode;
  extractionProgress?: number;
  extractionProcessedChunks?: number;
  extractionTotalChunks?: number;
  errorMsg?: string;
  errorMessage?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ExtractedQuestionDraft {
  tempId: string;
  number?: number;
  approved?: boolean;
  selected?: boolean;
  questionText: string;
  content?: string;
  latexSource?: string;
  sectionId?: StandardExamSectionId;
  subjectId?: string;
  subjectName?: string;
  grade?: string;
  topic?: string;
  topicId?: string;
  topicName?: string;
  skillId?: string;
  skillName?: string;
  questionType: QuestionType;
  type?: QuestionType;
  difficulty: DifficultyLevel;
  options: QuestionOption[];
  correctAnswer?: string | string[];
  statementAnswers?: Record<string, boolean>;
  acceptedAnswers?: string[];
  gradingRule?: QuestionGradingRule | string;
  points: number;
  explanation?: string;
  tags?: string[];
  images?: string[];
  diagrams?: QuestionDiagram[];
  stimulusGroupId?: string;
  hasSharedStimulus?: boolean;
  stimulusQuestionIndex?: number;
  hasIndividualMedia?: boolean;
  referencedFigureLabel?: string;
  sourceQuestionNumber?: number;
  sourceDocumentId?: string;
  sourceFileName?: string;
  sourcePage?: number;
  sourcePages?: number[];
  status?: 'draft' | 'approved' | 'archived';
  isUncertain?: boolean;
  uncertaintyReason?: string;
  confidenceScore?: number;
  confidence?: number;
  needsReview?: boolean;
  warnings?: string[];
}

// ==========================================
// PHASE 4: AUTOMATIC GRADING & AI ANALYTICS
// ==========================================

export interface QuestionGradingRule {
  exactMatch?: boolean;
  caseSensitive?: boolean;
  normalizeWhitespace?: boolean;
  acceptedAnswers?: string[]; // Alternative accepted answers
  numericTolerance?: number; // E.g., 0.05 tolerance for floating-point answers
  allowPartialCredit?: boolean;
  maxCharacters?: number; // E.g. 4 for Standardized Short Answer
}

export interface QuestionGradingResult {
  questionId: string;
  questionType?: QuestionType;
  sectionId?: StandardExamSectionId;
  studentAnswer?: any;
  correctAnswer?: any; // Protected: only revealed to teachers or when exam results are published
  score: number;
  maxScore: number;
  earnedPoints?: number;
  maxPoints?: number;
  isCorrect: boolean;
  isPartial?: boolean;
  trueFalseCorrectCount?: number;
  correctStatementsCount?: number; // For Part II True/False (0..4)
  totalStatementsCount?: number; // For Part II True/False (4)
  statementBreakdown?: Array<{
    id?: string;
    key?: string;
    label?: string;
    studentChoice?: boolean | null;
    correctChoice?: boolean; // Only populated when answers are released
    isCorrect: boolean;
  }>;
  gradingStatus?: 'graded' | 'correct' | 'incorrect' | 'partial' | 'unanswered' | 'invalid_length' | 'pending_review';
  feedback?: string;
  explanation?: string;
  rubricNotes?: string;
  aiSuggestedScore?: number;
  aiFeedback?: string;
  teacherConfirmedScore?: number;
  teacherFeedback?: string;
  needsTeacherReview?: boolean;
  topicId?: string;
  topicName?: string;
  skillId?: string;
  skillName?: string;
  difficulty?: DifficultyLevel;
  subjectId?: string;
}

// Student Topic Analytics & Learning Status
export type MasteryStatus = 'Strong' | 'Developing' | 'Needs improvement' | 'Insufficient data';

export interface StudentTopicStat {
  id: string; // e.g., `${studentId}_${topicId}`
  studentId: string;
  studentName?: string;
  subjectId: string;
  subjectName?: string;
  topicId: string;
  topicName: string;
  skillStats?: Record<string, {
    skillId: string;
    skillName: string;
    totalQuestions: number;
    correctAnswers: number;
    accuracyRate: number;
    repeatedMistakesCount: number;
  }>;
  totalQuestions: number;
  correctAnswers: number;
  incorrectAnswers: number;
  accuracyRate: number; // 0 - 100 %
  averageScore: number; // Normalized to 10
  easyQuestions: { total: number; correct: number; accuracy: number };
  mediumQuestions: { total: number; correct: number; accuracy: number };
  hardQuestions: { total: number; correct: number; accuracy: number };
  questionTypeAccuracy?: Record<string, { total: number; correct: number; accuracy: number }>;
  recentScores: number[]; // Scores of the last 5 attempts/sessions
  trend: 'improving' | 'declining' | 'stable';
  status: MasteryStatus;
  evidenceCount: number; // Total attempts/questions assessed
  lastEvaluatedAt: string;
  updatedAt: string;
}

export interface StudentWeakness {
  id: string; // e.g., `wk_${studentId}_${topicId}`
  studentId: string;
  studentName?: string;
  subjectId: string;
  subjectName?: string;
  topicId: string;
  topicName: string;
  skillId?: string;
  skillName?: string;
  struggledDifficulty?: DifficultyLevel;
  status: MasteryStatus;
  trend: 'declining' | 'improving' | 'stable';
  evidenceCount: number;
  errorPatternDescription?: string;
  aiExplanation?: string;
  recommendedAction?: string;
  detectedAt: string;
  updatedAt: string;
}

export interface GeminiLearningAnalysis {
  studentId: string;
  studentName: string;
  generatedAt: string;
  overallSummary: string;
  knowledgeGaps: Array<{
    topicName: string;
    reason: string;
    evidence: string;
  }>;
  recurringMistakes: Array<{
    topicName: string;
    description: string;
    frequency: number;
  }>;
  improvements: Array<{
    topicName: string;
    progress: string;
  }>;
  revisionRecommendations: Array<{
    topicName: string;
    suggestedStrategy: string;
    priority: 'high' | 'medium' | 'low';
  }>;
  teacherSummary: string;
}

export interface PersonalizedPracticeSet {
  id: string;
  studentId: string;
  studentName: string;
  teacherId: string;
  title: string;
  subjectId: string;
  subjectName: string;
  weaknessId?: string;
  targetTopicId: string;
  targetTopicName: string;
  targetSkillId?: string;
  targetSkillName?: string;
  questionDistribution: {
    easy: number;
    medium: number;
    hard: number;
  };
  questionIds: string[];
  questions: Question[]; // Snapshot of selected questions
  status: 'draft' | 'approved' | 'assigned' | 'completed';
  assignedAt?: string;
  completedAt?: string;
  score?: number;
  maxScore?: number;
  percentage?: number;
  createdAt: string;
  updatedAt: string;
}

export interface ClassJoinRequest {
  id: string;
  classId: string;
  className: string;
  classCode: string;
  studentId: string;
  studentUid: string;
  studentName: string;
  studentEmail: string;
  teacherId: string;
  status: 'pending' | 'approved' | 'rejected';
  requestedAt: string;
  approvedAt?: string;
  approvedBy?: string;
  createdAt?: string;
  updatedAt?: string;
  reviewedAt?: string;
  reviewedBy?: string;
}

export interface ClassEnrollment {
  id: string;
  classId: string;
  studentId: string;
  studentUid: string;
  teacherId: string;
  requestedAt?: string;
  approvedAt?: string;
  approvedBy?: string;
  enrolledAt: string;
  status: 'pending' | 'approved' | 'rejected' | 'active' | 'dropped';
}

export type ClassAnnouncementPriority = 'reminder' | 'important' | 'general';
export type ClassAnnouncementLinkedType = 'assignment' | 'examination';
export type ClassAnnouncementAudienceType = 'all' | 'specific';

export interface ClassAnnouncement {
  id: string;
  classId: string;
  className?: string;
  teacherId: string;
  authorName?: string;
  title: string;
  content: string;
  priority: ClassAnnouncementPriority;
  isPinned: boolean;
  audienceType: ClassAnnouncementAudienceType;
  targetStudentIds?: string[];
  targetStudentNames?: string[];
  linkedItemType?: ClassAnnouncementLinkedType;
  linkedItemId?: string;
  linkedItemTitle?: string;
  dueAt?: string;
  createdAt: string;
  createdAtMs: number;
  updatedAt: string;
}




