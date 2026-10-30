import React from 'react';
import { Award, CheckCircle2, Clock, Calendar, ChevronRight, Play } from 'lucide-react';
import { Student, Examination, ExamAttempt } from '../../types';
import { useAuth } from '../../context/AuthContext';

interface StudentExamsViewProps {
  students: Student[];
  examinations?: Examination[];
  examAttempts?: ExamAttempt[];
  onStartExam?: (exam: Examination) => void;
}

export const StudentExamsView: React.FC<StudentExamsViewProps> = ({
  students,
  examinations = [],
  examAttempts = [],
  onStartExam
}) => {
  const { profile } = useAuth();
  const currentStudent =
    students.find(s => s.userId === profile?.uid || s.email === profile?.email) || students[0];

  // Completed attempts for this student
  const studentAttempts = examAttempts.filter(
    a => a.studentId === currentStudent?.id && (a.status === 'submitted' || a.status === 'timeout')
  );

  // Active exams student can take
  const activeExams = examinations.filter(e => e.status === 'active');

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <Award className="w-4 h-4" />
            </div>
            <h1 className="text-xl font-bold text-slate-900">Lịch Sử Làm Bài & Kết Quả Thi</h1>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Học sinh: <strong>{currentStudent?.fullName || 'Nguyễn Văn An'}</strong> (
            {currentStudent?.studentCode || 'HS2025-001'})
          </p>
        </div>

        <div className="text-xs text-slate-500">
          Đã hoàn thành: <strong>{studentAttempts.length}</strong> bài thi
        </div>
      </div>

      {/* Available Exams to Take Right Now */}
      {activeExams.length > 0 && (
        <div className="bg-gradient-to-r from-indigo-50 to-blue-50 rounded-2xl border border-indigo-100 p-5 space-y-3">
          <h2 className="text-sm font-bold text-indigo-950 flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-indigo-600" />
            <span>Kỳ thi đang mở làm bài trực tuyến</span>
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {activeExams.map(ex => (
              <div
                key={ex.id}
                className="bg-white p-4 rounded-xl border border-indigo-200/60 shadow-xs flex items-center justify-between gap-3"
              >
                <div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700">
                    {ex.subjectName}
                  </span>
                  <h3 className="text-xs font-bold text-slate-900 mt-1">{ex.title}</h3>
                  <p className="text-[11px] text-slate-400">
                    {ex.durationMinutes} phút &bull; {ex.totalQuestions} câu hỏi
                  </p>
                </div>

                <button
                  onClick={() => onStartExam && onStartExam(ex)}
                  className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs flex items-center gap-1 transition-colors shrink-0"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Vào thi</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Past Submissions Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
            Danh sách bài kiểm tra đã hoàn thành ({studentAttempts.length})
          </span>
          <span className="text-xs font-semibold text-emerald-600">
            Trắc nghiệm chấm tự động
          </span>
        </div>

        {studentAttempts.length === 0 ? (
          <div className="p-12 text-center text-slate-400 text-xs">
            Bạn chưa hoàn thành bài kiểm tra nào. Khi nộp bài thi, kết quả và điểm số sẽ hiển thị tại đây.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {studentAttempts.map(att => (
              <div
                key={att.id}
                className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/50 transition-colors"
              >
                <div className="space-y-1">
                  <div className="flex items-center space-x-2">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-blue-100 text-blue-800">
                      {att.subjectName || 'Bài kiểm tra'}
                    </span>
                    <span className="text-xs text-slate-400 flex items-center space-x-1">
                      <Calendar className="w-3.5 h-3.5" />
                      <span>
                        {att.submitTime
                          ? new Date(att.submitTime).toLocaleString('vi-VN')
                          : new Date(att.createdAt).toLocaleDateString('vi-VN')}
                      </span>
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-slate-900">{att.examTitle || 'Kỳ thi'}</h3>
                  <div className="text-[11px] text-slate-400">
                    Mất tiêu điểm/chuyển tab: <strong>{att.focusLossCount || 0} lần</strong>
                  </div>
                </div>

                <div className="flex items-center space-x-4">
                  <div className="text-right">
                    <span className="text-2xl font-black text-indigo-600">
                      {att.score !== undefined ? att.score : '--'}
                    </span>
                    <span className="text-xs text-slate-400">/{att.maxScore || 10}</span>
                    <div>
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                          att.passed
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {att.passed ? 'Đạt chuẩn' : 'Chưa đạt'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
