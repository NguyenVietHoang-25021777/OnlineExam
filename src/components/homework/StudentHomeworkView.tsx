import React, { useState, useEffect } from 'react';
import {
  FileText,
  Calendar,
  Clock,
  CheckCircle2,
  Award,
  Upload,
  MessageSquare,
  AlertCircle,
  Paperclip,
  Send,
  X
} from 'lucide-react';
import { Assignment, HomeworkSubmission, Student } from '../../types';
import { fetchAssignments, fetchHomeworkSubmissions, submitHomework } from '../../services/dbService';

interface StudentHomeworkViewProps {
  student: Student;
  showToast: (msg: string, type?: 'success' | 'error') => void;
}

export const StudentHomeworkView: React.FC<StudentHomeworkViewProps> = ({ student, showToast }) => {
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [submissions, setSubmissions] = useState<HomeworkSubmission[]>([]);
  const [loading, setLoading] = useState(true);

  // Submit modal
  const [activeAssignment, setActiveAssignment] = useState<Assignment | null>(null);
  const [contentInput, setContentInput] = useState('');
  const [fileNameInput, setFileNameInput] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);
      const [asgs, subs] = await Promise.all([
        fetchAssignments('', true),
        fetchHomeworkSubmissions(undefined, student.id)
      ]);
      // Filter assignments assigned to student's class
      const relevantAsgs = asgs.filter(a => {
        if (!student.classIds || student.classIds.length === 0) return true;
        return a.classIds.some(cid => student.classIds.includes(cid));
      });
      setAssignments(relevantAsgs);
      setSubmissions(subs);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [student]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeAssignment || (!contentInput.trim() && !fileNameInput.trim())) return;

    setIsSubmitting(true);
    try {
      const attachments = fileNameInput.trim()
        ? [{ name: fileNameInput.trim(), url: '#' }]
        : [];

      const newSub = await submitHomework({
        assignmentId: activeAssignment.id,
        assignmentTitle: activeAssignment.title,
        studentId: student.id,
        studentName: student.fullName,
        teacherId: activeAssignment.teacherId,
        content: contentInput.trim(),
        attachments,
        submittedAt: new Date().toISOString()
      });

      setSubmissions(prev => [newSub, ...prev.filter(s => s.assignmentId !== activeAssignment.id)]);
      setActiveAssignment(null);
      setContentInput('');
      setFileNameInput('');
      showToast('Đã nộp bài tập về nhà thành công!');
    } catch (err) {
      showToast('Lỗi khi nộp bài tập.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <FileText className="w-6 h-6 text-indigo-600" />
            <span>Bài Tập Về Nhà Của Tôi</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Học sinh: <strong>{student.fullName}</strong> ({student.studentCode || 'HS2025-001'})
          </p>
        </div>

        <div className="text-xs text-slate-500">
          Tổng số bài được giao: <strong>{assignments.length}</strong> bài
        </div>
      </div>

      {loading ? (
        <div className="p-12 text-center text-slate-400">Đang tải danh sách bài tập...</div>
      ) : assignments.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-12 text-center shadow-xs">
          <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-700">Tuyệt vời! Không có bài tập nào còn tồn đọng.</p>
          <p className="text-xs text-slate-400 mt-1">Giáo viên chưa giao thêm bài tập mới cho lớp bạn.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {assignments.map(asg => {
            const submission = submissions.find(s => s.assignmentId === asg.id);
            const isGraded = submission?.status === 'graded';
            const isSubmitted = !!submission;
            const isOverdue = new Date(asg.deadline).getTime() < Date.now();

            return (
              <div
                key={asg.id}
                className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-indigo-50 text-indigo-700">
                      {asg.subjectName}
                    </span>

                    {isGraded ? (
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700">
                        Đã chấm điểm
                      </span>
                    ) : isSubmitted ? (
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-700">
                        Đã nộp bài
                      </span>
                    ) : isOverdue ? (
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700">
                        Hết hạn nộp
                      </span>
                    ) : (
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-700">
                        Chưa nộp
                      </span>
                    )}
                  </div>

                  <h3 className="text-base font-bold text-slate-900">{asg.title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-line">
                    {asg.description}
                  </p>

                  <div className="text-xs space-y-1 text-slate-500 pt-2 border-t border-slate-100">
                    <div className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      <span>
                        Hạn nộp: <strong>{new Date(asg.deadline).toLocaleDateString('vi-VN')}</strong>
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Award className="w-3.5 h-3.5 text-slate-400" />
                      <span>Thang điểm: {asg.totalPoints} đ</span>
                    </div>
                  </div>

                  {/* Feedback / Grade highlight box */}
                  {isGraded && (
                    <div className="p-3 bg-gradient-to-r from-emerald-50 to-teal-50 border border-emerald-200 rounded-xl space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-emerald-800 flex items-center gap-1">
                          <Award className="w-4 h-4 text-emerald-600" />
                          Kết quả chấm điểm:
                        </span>
                        <span className="text-sm font-black text-emerald-600">
                          {submission.grade} / {asg.totalPoints} đ
                        </span>
                      </div>
                      {submission.feedback && (
                        <p className="text-xs text-emerald-900 mt-1 italic">
                          &quot;{submission.feedback}&quot;
                        </p>
                      )}
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                  {isSubmitted ? (
                    <div className="text-xs text-slate-500 flex items-center gap-1">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span>
                        Đã nộp ngày {new Date(submission.submittedAt).toLocaleDateString('vi-VN')}
                      </span>
                    </div>
                  ) : (
                    <span className="text-xs text-amber-600 font-medium">Cần hoàn thành</span>
                  )}

                  <button
                    onClick={() => {
                      setActiveAssignment(asg);
                      setContentInput(submission?.content || '');
                    }}
                    className={`px-4 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                      isSubmitted
                        ? 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                        : 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs'
                    }`}
                  >
                    {isSubmitted ? 'Xem lại / Nộp lại' : 'Nộp bài ngay'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Submit Modal */}
      {activeAssignment && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 text-xs space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="font-bold text-base text-slate-900">
                Nộp Bài Tập: {activeAssignment.title}
              </h3>
              <button
                onClick={() => setActiveAssignment(null)}
                className="p-1 text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
              <span className="font-bold text-slate-700">Yêu cầu từ giáo viên:</span>
              <p className="text-slate-600 leading-relaxed">{activeAssignment.description}</p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Nội dung câu trả lời hoặc lời giải
                </label>
                <textarea
                  rows={5}
                  value={contentInput}
                  onChange={e => setContentInput(e.target.value)}
                  placeholder="Gõ lời giải, liên kết mã nguồn hoặc ghi chú bài làm..."
                  className="w-full p-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500 text-xs"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Đính kèm tên tệp bài làm (Tùy chọn)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={fileNameInput}
                    onChange={e => setFileNameInput(e.target.value)}
                    placeholder="VD: bai_tap_tuan_5_NguyenVanAn.py"
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-300 bg-white"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setActiveAssignment(null)}
                  className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || (!contentInput.trim() && !fileNameInput.trim())}
                  className="px-5 py-2 font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-xs flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{isSubmitting ? 'Đang gửi...' : 'Gửi bài nộp'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
