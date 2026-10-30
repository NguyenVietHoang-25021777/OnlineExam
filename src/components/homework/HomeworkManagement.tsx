import React, { useState, useEffect, useMemo } from 'react';
import {
  FileText,
  Plus,
  Calendar,
  Clock,
  CheckCircle2,
  Users,
  Search,
  Filter,
  Upload,
  Edit2,
  Trash2,
  Paperclip,
  Award,
  MessageSquare,
  AlertCircle,
  X,
  ExternalLink
} from 'lucide-react';
import { Assignment, HomeworkSubmission, ClassRoom, Subject, Student } from '../../types';
import {
  fetchAssignments,
  createAssignment,
  updateAssignment,
  deleteAssignment,
  fetchHomeworkSubmissions,
  gradeHomework
} from '../../services/dbService';

interface HomeworkManagementProps {
  teacherId: string;
  classes: ClassRoom[];
  subjects: Subject[];
  students: Student[];
  showToast: (msg: string, type?: 'success' | 'error') => void;
}

export const HomeworkManagement: React.FC<HomeworkManagementProps> = ({
  teacherId,
  classes,
  subjects,
  students,
  showToast
}) => {
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterClass, setFilterClass] = useState<string>('all');
  const [filterSubject, setFilterSubject] = useState<string>('all');

  // Modal states
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isSubmissionsModalOpen, setIsSubmissionsModalOpen] = useState(false);
  const [activeAssignment, setActiveAssignment] = useState<Assignment | null>(null);
  const [submissions, setSubmissions] = useState<HomeworkSubmission[]>([]);
  const [loadingSubmissions, setLoadingSubmissions] = useState(false);

  // Grading form state
  const [gradingSubmission, setGradingSubmission] = useState<HomeworkSubmission | null>(null);
  const [gradeInput, setGradeInput] = useState<number>(10);
  const [feedbackInput, setFeedbackInput] = useState<string>('');
  const [isGrading, setIsGrading] = useState(false);

  // New assignment form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [subjectId, setSubjectId] = useState(subjects[0]?.id || '');
  const [selectedClassIds, setSelectedClassIds] = useState<string[]>(classes.map(c => c.id));
  const [deadline, setDeadline] = useState('');
  const [totalPoints, setTotalPoints] = useState(10);
  const [requirements, setRequirements] = useState('');
  const [attachmentName, setAttachmentName] = useState('');
  const [attachmentUrl, setAttachmentUrl] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Load assignments
  const loadData = async () => {
    try {
      setLoading(true);
      const res = await fetchAssignments(teacherId);
      setAssignments(res);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [teacherId]);

  // Filtered assignments
  const filteredAssignments = useMemo(() => {
    return assignments.filter(a => {
      if (filterClass !== 'all' && !a.classIds.includes(filterClass)) return false;
      if (filterSubject !== 'all' && a.subjectId !== filterSubject) return false;
      if (searchTerm) {
        const text = (a.title + ' ' + (a.description || '')).toLowerCase();
        if (!text.includes(searchTerm.toLowerCase())) return false;
      }
      return true;
    });
  }, [assignments, filterClass, filterSubject, searchTerm]);

  // Open submissions list for an assignment
  const handleViewSubmissions = async (assignment: Assignment) => {
    setActiveAssignment(assignment);
    setIsSubmissionsModalOpen(true);
    setLoadingSubmissions(true);
    try {
      const subs = await fetchHomeworkSubmissions(assignment.id, undefined, teacherId);
      setSubmissions(subs);
    } catch (err) {
      console.error(err);
      showToast('Lỗi khi tải danh sách bài nộp', 'error');
    } finally {
      setLoadingSubmissions(false);
    }
  };

  // Open grading modal
  const handleOpenGrade = (sub: HomeworkSubmission) => {
    setGradingSubmission(sub);
    setGradeInput(sub.grade !== undefined ? sub.grade : activeAssignment?.totalPoints || 10);
    setFeedbackInput(sub.feedback || '');
  };

  const handleSaveGrade = async () => {
    if (!gradingSubmission) return;
    setIsGrading(true);
    try {
      await gradeHomework(gradingSubmission.id, gradeInput, feedbackInput);
      setSubmissions(prev =>
        prev.map(s =>
          s.id === gradingSubmission.id
            ? { ...s, grade: gradeInput, feedback: feedbackInput, status: 'graded' }
            : s
        )
      );
      setGradingSubmission(null);
      showToast('Đã lưu điểm và nhận xét thành công!');
    } catch (err) {
      showToast('Lỗi khi lưu điểm.', 'error');
    } finally {
      setIsGrading(false);
    }
  };

  const handleCreateAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !subjectId || selectedClassIds.length === 0) return;

    setIsSaving(true);
    try {
      const sub = subjects.find(s => s.id === subjectId);
      const classNames = selectedClassIds.map(
        cid => classes.find(c => c.id === cid)?.name || 'Lớp'
      );

      const attachments = attachmentName.trim()
        ? [{ name: attachmentName.trim(), url: attachmentUrl || '#' }]
        : [];

      const newAsg = await createAssignment(teacherId, {
        title: title.trim(),
        description: description.trim(),
        subjectId,
        subjectName: sub?.name || 'Môn học',
        classIds: selectedClassIds,
        classNames,
        deadline: deadline || new Date(Date.now() + 7 * 86400000).toISOString(),
        totalPoints,
        submissionRequirements: requirements.trim(),
        attachments,
        status: 'published'
      });

      setAssignments(prev => [newAsg, ...prev]);
      setIsCreateModalOpen(false);
      showToast(`Đã giao bài tập "${newAsg.title}"!`);

      // Reset
      setTitle('');
      setDescription('');
      setRequirements('');
      setAttachmentName('');
      setAttachmentUrl('');
    } catch (err) {
      showToast('Lỗi khi tạo bài tập.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Bạn có chắc chắn muốn xóa bài tập này không?')) return;
    try {
      await deleteAssignment(id);
      setAssignments(prev => prev.filter(a => a.id !== id));
      showToast('Đã xóa bài tập.');
    } catch (err) {
      showToast('Lỗi khi xóa bài tập.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <FileText className="w-6 h-6 text-indigo-600" />
            <span>Quản Lý Bài Tập Về Nhà</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Giao bài tập, đính kèm học liệu, thu thập bài nộp và chấm điểm chi tiết
          </p>
        </div>

        <button
          onClick={() => setIsCreateModalOpen(true)}
          className="px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs flex items-center justify-center gap-2 transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>Giao bài tập mới</span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            placeholder="Tìm theo tên bài tập hoặc nội dung..."
            className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            value={filterClass}
            onChange={e => setFilterClass(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white"
          >
            <option value="all">Tất cả lớp học</option>
            {classes.map(c => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={filterSubject}
            onChange={e => setFilterSubject(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white"
          >
            <option value="all">Tất cả môn học</option>
            {subjects.map(s => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Assignments List */}
      {loading ? (
        <div className="p-12 text-center text-slate-400">Đang tải danh sách bài tập...</div>
      ) : filteredAssignments.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-12 text-center shadow-xs">
          <FileText className="w-10 h-10 text-slate-300 mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-700">Chưa có bài tập nào được tạo</p>
          <p className="text-xs text-slate-400 mt-1">
            Bấm nút &quot;Giao bài tập mới&quot; để tạo bài tập giao cho học sinh làm ở nhà.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredAssignments.map(asg => {
            const isClosed = new Date(asg.deadline).getTime() < Date.now();
            return (
              <div
                key={asg.id}
                className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs hover:shadow-md transition-shadow flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-indigo-50 text-indigo-700">
                      {asg.subjectName}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        isClosed ? 'bg-slate-100 text-slate-500' : 'bg-emerald-100 text-emerald-700'
                      }`}
                    >
                      {isClosed ? 'Đã hết hạn' : 'Đang mở nộp'}
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-slate-900 line-clamp-2">{asg.title}</h3>

                  <p className="text-xs text-slate-600 line-clamp-3">
                    {asg.description || 'Không có mô tả chi tiết.'}
                  </p>

                  <div className="pt-2 border-t border-slate-100 text-xs space-y-1 text-slate-500">
                    <div className="flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-slate-400" />
                      <span>Lớp: {asg.classNames?.join(', ') || 'Nhiều lớp'}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      <span>
                        Hạn nộp:{' '}
                        <strong className="text-slate-700">
                          {new Date(asg.deadline).toLocaleDateString('vi-VN')}
                        </strong>
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Award className="w-3.5 h-3.5 text-slate-400" />
                      <span>Thang điểm: {asg.totalPoints} đ</span>
                    </div>
                  </div>

                  {asg.attachments && asg.attachments.length > 0 && (
                    <div className="pt-2 text-xs flex items-center gap-1.5 text-indigo-600 font-medium">
                      <Paperclip className="w-3.5 h-3.5" />
                      <span>Đính kèm: {asg.attachments[0].name}</span>
                    </div>
                  )}
                </div>

                <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between">
                  <button
                    onClick={() => handleViewSubmissions(asg)}
                    className="px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-50 hover:bg-indigo-100 text-indigo-700 flex items-center gap-1 transition-colors"
                  >
                    <span>Bài nộp ({asg.submissionsCount || 0})</span>
                  </button>

                  <button
                    onClick={() => handleDelete(asg.id)}
                    className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition-colors"
                    title="Xóa bài tập"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal 1: Create Assignment */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl border border-slate-100 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-base text-slate-900">Giao Bài Tập Về Nhà Mới</h3>
              <button
                onClick={() => setIsCreateModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateAssignment} className="space-y-4 pt-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Tiêu đề bài tập <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  placeholder="VD: Bài tập tuần 5 - Lập trình hàm trong Python"
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Môn học *</label>
                <select
                  value={subjectId}
                  onChange={e => setSubjectId(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500"
                >
                  {subjects.map(s => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.code})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Mô tả & Hướng dẫn làm bài
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  placeholder="Nêu rõ yêu cầu học sinh làm các bài nào, lưu ý cách trình bày..."
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Hạn nộp bài</label>
                  <input
                    type="datetime-local"
                    value={deadline}
                    onChange={e => setDeadline(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Thang điểm</label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={totalPoints}
                    onChange={e => setTotalPoints(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1.5">
                  Lớp được giao bài *
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {classes.map(c => {
                    const isSelected = selectedClassIds.includes(c.id);
                    return (
                      <button
                        type="button"
                        key={c.id}
                        onClick={() =>
                          setSelectedClassIds(prev =>
                            isSelected ? prev.filter(id => id !== c.id) : [...prev, c.id]
                          )
                        }
                        className={`px-2.5 py-1 rounded-lg border ${
                          isSelected
                            ? 'bg-indigo-600 text-white border-indigo-600 font-semibold'
                            : 'bg-slate-50 text-slate-600 border-slate-200'
                        }`}
                      >
                        {c.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Document attachment */}
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                <label className="block font-semibold text-slate-700">Tệp học liệu đính kèm (Tùy chọn)</label>
                <input
                  type="text"
                  value={attachmentName}
                  onChange={e => setAttachmentName(e.target.value)}
                  placeholder="Tên tệp (VD: Phieu_bai_tap_chuong_3.pdf)"
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isSaving || !title.trim() || selectedClassIds.length === 0}
                  className="px-5 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-xs"
                >
                  {isSaving ? 'Đang tạo...' : 'Xuất bản bài tập'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 2: View Submissions & Grade */}
      {isSubmissionsModalOpen && activeAssignment && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[90vh] flex flex-col shadow-2xl border border-slate-100 overflow-hidden">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-base flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                  Danh Sách Bài Nộp: {activeAssignment.title}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Thang điểm: {activeAssignment.totalPoints} | Đã nộp: {submissions.length} bài
                </p>
              </div>
              <button
                onClick={() => setIsSubmissionsModalOpen(false)}
                className="p-1 text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 flex-1 overflow-y-auto space-y-4">
              {loadingSubmissions ? (
                <div className="p-12 text-center text-slate-400">Đang tải bài nộp...</div>
              ) : submissions.length === 0 ? (
                <div className="p-12 text-center text-slate-400 text-xs">
                  Chưa có học sinh nào nộp bài tập này.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                  {submissions.map(sub => (
                    <div key={sub.id} className="p-4 hover:bg-slate-50 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-900 text-sm">{sub.studentName}</span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              sub.status === 'graded'
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-blue-100 text-blue-700'
                            }`}
                          >
                            {sub.status === 'graded' ? 'Đã chấm điểm' : 'Chờ chấm'}
                          </span>
                        </div>
                        <p className="text-slate-600 line-clamp-2">
                          Nội dung: &quot;{sub.content || 'Nộp tệp đính kèm'}&quot;
                        </p>
                        <span className="text-[11px] text-slate-400">
                          Nộp lúc: {new Date(sub.submittedAt).toLocaleString('vi-VN')}
                        </span>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        {sub.grade !== undefined && (
                          <div className="text-right">
                            <span className="text-base font-bold text-emerald-600">
                              {sub.grade}
                            </span>
                            <span className="text-slate-400">/{activeAssignment.totalPoints} đ</span>
                          </div>
                        )}

                        <button
                          onClick={() => handleOpenGrade(sub)}
                          className="px-3 py-1.5 rounded-xl font-bold text-indigo-600 bg-indigo-50 hover:bg-indigo-100 transition-colors flex items-center gap-1"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                          <span>{sub.status === 'graded' ? 'Sửa điểm' : 'Chấm điểm'}</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="px-6 py-3 bg-slate-50 border-t border-slate-200 flex justify-end">
              <button
                onClick={() => setIsSubmissionsModalOpen(false)}
                className="px-4 py-1.5 text-xs font-semibold text-slate-700 bg-slate-200 hover:bg-slate-300 rounded-lg"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal 3: Grade Specific Submission */}
      {gradingSubmission && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-100 text-xs space-y-4">
            <h3 className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
              <Award className="w-4 h-4 text-indigo-600" />
              Chấm Điểm Bài Nộp: {gradingSubmission.studentName}
            </h3>

            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
              <span className="font-semibold text-slate-700">Nội dung học sinh nộp:</span>
              <p className="text-slate-800 mt-1 whitespace-pre-wrap">
                {gradingSubmission.content || '(Học sinh nộp kèm file)'}
              </p>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Điểm số (Thang {activeAssignment?.totalPoints || 10})
              </label>
              <input
                type="number"
                min={0}
                max={activeAssignment?.totalPoints || 10}
                step="0.25"
                value={gradeInput}
                onChange={e => setGradeInput(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 font-bold text-indigo-600"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Lời phê / Nhận xét của giáo viên
              </label>
              <textarea
                rows={3}
                value={feedbackInput}
                onChange={e => setFeedbackInput(e.target.value)}
                placeholder="VD: Bài làm tốt, thuật toán tối ưu. Cần chú ý thêm định dạng biến..."
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setGradingSubmission(null)}
                className="px-3 py-1.5 font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleSaveGrade}
                disabled={isGrading}
                className="px-4 py-1.5 font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-xs"
              >
                {isGrading ? 'Đang lưu...' : 'Lưu điểm & Phản hồi'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
