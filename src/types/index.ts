export type UserRole = 'teacher' | 'student';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  phoneNumber?: string;
  status: 'active' | 'inactive';
  photoURL?: string;
  createdAt: string;
  updatedAt: string;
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
  createdAt: string;
  updatedAt: string;
  averageScore?: number;
  examHistory?: StudentExamHistoryItem[];
}

export interface ClassRoom {
  id: string;
  teacherId: string;
  name: string; // e.g. 10A1, 10A2
  code: string; // e.g. CLS-10A1
  grade: string; // e.g. Lớp 10, Lớp 11
  academicYear: string; // e.g. 2025-2026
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
}

export interface Assignment {
  id: string;
  teacherId: string;
  classIds: string[];
  classNames?: string[];
  studentIds?: string[];
  subjectId: string;
  subjectName: string;
  title: string;
  description: string;
  deadline: string;
  totalPoints: number;
  attachments: FileAttachment[];
  submissionRequirements?: string;
  status: 'published' | 'draft' | 'closed';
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
  studentName: string;
  teacherId: string;
  content: string;
  attachments: FileAttachment[];
  status: 'submitted' | 'graded' | 'late';
  grade?: number;
  maxScore?: number;
  feedback?: string;
  submittedAt: string;
  gradedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Examination {
  id: string;
  teacherId: string;
  title: string;
  description?: string;
  classIds: string[];
  classNames?: string[];
  studentIds?: string[];
  subjectId: string;
  subjectName: string;
  durationMinutes: number;
  totalQuestions: number;
  totalPoints: number;
  startTime?: string;
  deadline?: string;
  status: 'draft' | 'scheduled' | 'active' | 'completed' | 'archived';
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  allowNavigation: boolean;
  questions: Question[]; // Immutable snapshot of questions at time of publishing
  submissionsCount?: number;
  averageScore?: number;
  scheduledDate?: string;
  createdAt: string;
  updatedAt: string;
}

export interface StudentAnswerItem {
  questionId: string;
  answer: string | string[];
  markedForReview?: boolean;
  updatedAt: string;
}

export interface ExamAttempt {
  id: string;
  examId: string;
  examTitle?: string;
  subjectName?: string;
  studentId: string;
  studentName: string;
  teacherId: string;
  startTime: string;
  submitTime?: string;
  deadline: string;
  status: 'in_progress' | 'submitted' | 'timeout' | 'abandoned';
  answers: Record<string, StudentAnswerItem>; // map questionId -> answer
  randomizedQuestionIds: string[];
  randomizedOptionsMap?: Record<string, string[]>; // questionId -> optionIds order
  score?: number;
  maxScore?: number;
  percentage?: number;
  passed?: boolean;
  lastSavedAt?: string;
  focusLossCount?: number;
  createdAt: string;
  updatedAt: string;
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

export interface QuestionOption {
  id: string; // 'A', 'B', 'C', 'D' or 'opt_1'
  text: string;
  isCorrect?: boolean;
}

export interface Question {
  id: string;
  teacherId: string;
  questionText: string;
  content?: string; // alias for questionText
  subjectId: string;
  subjectName: string;
  topicId?: string;
  topicName?: string;
  skillId?: string;
  skillName?: string;
  questionType: QuestionType;
  type?: QuestionType; // alias for questionType
  difficulty: DifficultyLevel;
  options: QuestionOption[];
  correctAnswer?: string | string[]; // Can be option ID ('A') or text or array
  points: number;
  explanation?: string;
  tags: string[];
  images: string[];
  sourceDocumentId?: string;
  sourceFileName?: string;
  sourcePage?: number;
  status: 'draft' | 'approved' | 'archived';
  usageCount: number;
  isUncertain?: boolean;
  uncertaintyReason?: string;
  confidenceScore?: number; // 0 to 1
  createdAt: string;
  updatedAt: string;
}

export interface UploadedDocument {
  id: string;
  teacherId: string;
  fileName: string;
  title?: string; // alias
  fileType: 'pdf' | 'docx' | 'xlsx' | 'jpg' | 'jpeg' | 'png';
  fileSize: number;
  fileUrl: string;
  storagePath: string;
  subjectId?: string;
  status: 'uploaded' | 'processing' | 'extracted' | 'error' | 'failed';
  extractedQuestionsCount: number;
  extractedCount?: number; // alias
  errorMsg?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ExtractedQuestionDraft extends Omit<Question, 'id' | 'teacherId' | 'createdAt' | 'updatedAt' | 'usageCount'> {
  tempId: string;
  approved: boolean;
}

