import React, { useMemo } from 'react';
import {
  ClipboardList,
  Clock,
  CheckCircle2,
  Play,
  Award,
  Calendar,
  BookOpen,
  FileText,
  MessageSquare
} from 'lucide-react';
import { Examination, ExamAttempt, Assignment, HomeworkSubmission, Student } from '../../types';

interface StudentExamsViewProps {
  examinations: Examination[];
  attempts: ExamAttempt[];
  assignments?: Assignment[];
  homeworkSubmissions?: HomeworkSubmission[];
  approvedClassIds?: string[];
  student: Student;
  onStartExam: (exam: Examination) => void;
}

const StudentExamsView: React.FC<StudentExamsViewProps> = ({
  examinations,
  attempts,
  assignments = [],
  homeworkSubmissions = [],
  approvedClassIds = [],
  student,
  onStartExam
}) => {
  const effectiveClassIds = useMemo(() => {
    const set = new Set<string>(approvedClassIds);
    (student.classIds || []).forEach(cid => set.add(cid));
    if (student.classId) set.add(student.classId);
    return set;
  }, [approvedClassIds, student]);

  // Filter exams strictly by student's approved classes
  const myExams = useMemo(() => {
    return examinations.filter(e => {
      if (!['published', 'scheduled', 'active', 'completed'].includes(e.status)) return false;
      const cIds = e.classIds || (e.classId ? [e.classId] : []);
      return cIds.some(cid => effectiveClassIds.has(cid));
    });
  }, [examinations, effectiveClassIds]);

  const myAttempts = useMemo(
    () => attempts.filter(a => a.studentId === student.id),
    [attempts, student.id]
  );

  const myHomeworkSubmissions = useMemo(
    () => homeworkSubmissions.filter(s => s.studentId === student.id),
    [homeworkSubmissions, student.id]
  );

  // Accurate Average Grade Calculation (Requirement 4):
  // Only include valid, graded submissions (exclude unsubmitted & ungraded work, never treat missing grades as 0)
  const gradeSummary = useMemo(() => {
    const scores10: number[] = [];

    // Deduplicate exam attempts by examId
    const seenExamIds = new Set<string>();
    for (const att of myAttempts) {
      if (seenExamIds.has(att.examId)) continue;
      if ((att.status === 'submitted' || att.status === 'timeout') && typeof att.score === 'number' && !Number.isNaN(att.score)) {
        seenExamIds.add(att.examId);
        const maxPts = att.maxScore && att.maxScore > 0 ? att.maxScore : 10;
        scores10.push(Number(((att.score / maxPts) * 10).toFixed(2)));
      }
    }

    // Deduplicate homework submissions by assignmentId
    const seenAsgIds = new Set<string>();
    for (const sub of myHomeworkSubmissions) {
      if (seenAsgIds.has(sub.assignmentId)) continue;
      if (sub.status === 'graded' && typeof sub.grade === 'number' && !Number.isNaN(sub.grade)) {
        seenAsgIds.add(sub.assignmentId);
        const asg = assignments.find(a => a.id === sub.assignmentId);
        const maxPts = asg?.totalPoints && asg.totalPoints > 0 ? asg.totalPoints : 10;
        scores10.push(Number(((sub.grade / maxPts) * 10).toFixed(2)));
      }
    }

    const average =
      scores10.length > 0
        ? Number((scores10.reduce((sum, v) => sum + v, 0) / scores10.length).toFixed(1))
        : null;

    return {
      average,
      gradedCount: scores10.length
    };
  }, [myAttempts, myHomeworkSubmissions, assignments]);

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-blue-600 to-indigo-700 rounded-3xl p-6 text-white shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold mb-2">
            <Award className="w-3.5 h-3.5" />
            Hồ sơ Kết quả Học tập: {student.fullName}
          </span>
          <h2 className="text-2xl font-bold">Kết quả Bài tập & Bài thi</h2>
          <p className="text-xs text-blue-100 mt-1">
            Điểm trung bình chỉ tính trên các bài tập và bài thi đã có điểm chấm chính thức.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="bg-white/10 backdrop-blur-md px-5 py-3 rounded-2xl border border-white/15 text-center">
            <p className="text-xs text-blue-100">Điểm TB tích lũy</p>
            <p className="text-2xl font-black">
              {gradeSummary.average !== null ? `${gradeSummary.average} / 10` : 'Chưa có điểm'}
            </p>
          </div>
          <div className="bg-white/10 backdrop-blur-md px-5 py-3 rounded-2xl border border-white/15 text-center">
            <p className="text-xs text-blue-100">Số bài đã chấm</p>
            <p className="text-2xl font-black">{gradeSummary.gradedCount}</p>
          </div>
        </div>
      </div>

      {/* Section 1: Graded & Submitted Homework Results */}
      <div className="space-y-3">
        <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
          <FileText className="w-5 h-5 text-indigo-600" />
          <span>Kết quả Bài tập về nhà ({myHomeworkSubmissions.length})</span>
        </h3>

        {myHomeworkSubmissions.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center">
            <p className="text-xs text-slate-500">Bạn chưa có bài tập nào đã nộp.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {myHomeworkSubmissions.map(sub => {
              const asg = assignments.find(a => a.id === sub.assignmentId);
              const maxPoints = asg?.totalPoints || 10;
              return (
                <div
                  key={sub.id}
                  className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="px-2.5 py-0.5 rounded-md text-xs font-bold bg-indigo-50 text-indigo-700">
                        Bài tập (Homework)
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                          sub.status === 'graded'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-blue-50 text-blue-700 border border-blue-200'
                        }`}
                      >
                        {sub.status === 'graded' ? 'Đã chấm điểm' : 'Đã nộp (Chờ chấm)'}
                      </span>
                    </div>
                    <h4 className="text-base font-bold text-slate-800">{sub.assignmentTitle}</h4>
                    <p className="text-xs text-slate-500 mt-1">
                      Nộp lúc: {new Date(sub.submittedAt).toLocaleString('vi-VN')}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-100 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-600">Kết quả chấm:</span>
                      {sub.status === 'graded' && typeof sub.grade === 'number' ? (
                        <span className="text-base font-black text-emerald-600">
                          {sub.grade} / {maxPoints} điểm
                        </span>
                      ) : (
                        <span className="text-xs font-semibold text-slate-500">
                          Đang chờ giáo viên chấm
                        </span>
                      )}
                    </div>
                    {sub.feedback && (
                      <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 text-xs text-emerald-900 flex items-start gap-2">
                        <MessageSquare className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        <div>
                          <span className="font-bold">Nhận xét: </span>
                          <span>{sub.feedback}</span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Section 2: Examinations & Attempts */}
      <div className="space-y-3">
        <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
          <ClipboardList className="w-5 h-5 text-blue-600" />
          <span>Kết quả Bài thi trực tuyến ({myExams.length})</span>
        </h3>

        {myExams.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
            <ClipboardList className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <h4 className="text-sm font-bold text-slate-700">Chưa có bài thi nào trong lớp của bạn</h4>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {myExams.map(exam => {
              const attempt = myAttempts.find(a => a.examId === exam.id);
              const isCompleted =
                attempt && (attempt.status === 'submitted' || attempt.status === 'timeout');
              const isInProgress = attempt && attempt.status === 'in_progress';

              return (
                <div
                  key={exam.id}
                  className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm hover:shadow-md transition flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700">
                        {exam.subjectName}
                      </span>
                      {isCompleted ? (
                        <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Đã hoàn thành
                        </span>
                      ) : isInProgress ? (
                        <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full bg-amber-100 text-amber-700">
                          <Clock className="w-3.5 h-3.5" />
                          Đang làm dở
                        </span>
                      ) : (
                        <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
                          Chưa làm
                        </span>
                      )}
                    </div>

                    <h3 className="text-base font-bold text-slate-800 mb-1">{exam.title}</h3>
                    <p className="text-xs text-slate-500 line-clamp-2 mb-4">
                      {exam.description || 'Đề kiểm tra kiến thức trực tuyến.'}
                    </p>

                    <div className="grid grid-cols-2 gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs">
                      <div className="flex items-center gap-2 text-slate-600">
                        <Clock className="w-4 h-4 text-blue-500" />
                        <span>
                          Thời gian: <strong>{exam.durationMinutes} phút</strong>
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-slate-600">
                        <BookOpen className="w-4 h-4 text-indigo-500" />
                        <span>
                          Số câu: <strong>{exam.totalQuestions} câu</strong>
                        </span>
                      </div>
                      {exam.deadline && (
                        <div className="col-span-2 flex items-center gap-2 text-slate-600">
                          <Calendar className="w-4 h-4 text-rose-500" />
                          <span>
                            Hạn đóng đề: <strong>{new Date(exam.deadline).toLocaleString('vi-VN')}</strong>
                          </span>
                        </div>
                      )}
                    </div>

                    {attempt?.feedback && (
                      <div className="mt-3 p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 text-xs text-emerald-900 flex items-start gap-2">
                        <MessageSquare className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        <div>
                          <span className="font-bold">Nhận xét của GV: </span>
                          <span>{attempt.feedback}</span>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                    {isCompleted ? (
                      <div className="flex items-center justify-between w-full">
                        <div>
                          <span className="text-xs text-slate-400 block">Điểm đạt được</span>
                          <span className="text-lg font-black text-emerald-600">
                            {attempt.score} / {attempt.maxScore} điểm ({attempt.percentage}%)
                          </span>
                        </div>
                        <span
                          className={`px-3 py-1 rounded-xl text-xs font-bold ${
                            attempt.passed
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {attempt.passed ? 'ĐẠT YÊU CẦU' : 'CẦN CỐ GẮNG'}
                        </span>
                      </div>
                    ) : (
                      <button
                        onClick={() => onStartExam(exam)}
                        className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-md shadow-blue-600/20 transition cursor-pointer"
                      >
                        <Play className="w-4 h-4 fill-current" />
                        <span>{isInProgress ? 'Tiếp tục làm bài' : 'Bắt đầu làm bài ngay'}</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export { StudentExamsView };
export default StudentExamsView;
