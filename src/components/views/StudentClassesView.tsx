import React, { useState } from 'react';
import { School, BookOpen, Users, Calendar, PlusCircle, CheckCircle2, AlertCircle, ArrowRight } from 'lucide-react';
import { ClassRoom, Student, Subject } from '../../types';
import { useAuth } from '../../context/AuthContext';
import { updateClass } from '../../services/dbService';

interface StudentClassesViewProps {
  classes: ClassRoom[];
  students: Student[];
  subjects: Subject[];
  onRefresh?: () => void;
}

export const StudentClassesView: React.FC<StudentClassesViewProps> = ({
  classes,
  students,
  subjects,
  onRefresh
}) => {
  const { profile } = useAuth();
  const [showJoinModal, setShowJoinModal] = useState(false);
  const [classCodeInput, setClassCodeInput] = useState('');
  const [joining, setJoining] = useState(false);
  const [joinMsg, setJoinMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const studentUid = profile?.uid || 'stu_1001';
  const currentStudent = students.find(s => s.userId === profile?.uid || s.email === profile?.email)
    || students[0];

  const myClasses = classes.filter(c =>
    currentStudent?.classIds?.includes(c.id) ||
    c.studentIds?.includes(currentStudent?.id || '') ||
    c.studentIds?.includes(studentUid)
  );

  const handleJoinClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!classCodeInput.trim()) return;
    setJoining(true);
    setJoinMsg(null);

    const codeToSearch = classCodeInput.trim().toUpperCase();

    try {
      // Find class matching code
      const targetClass = classes.find(c =>
        c.code?.toUpperCase() === codeToSearch ||
        c.id.toUpperCase() === codeToSearch ||
        c.name.toUpperCase() === codeToSearch
      );

      if (!targetClass) {
        setJoinMsg({ type: 'error', text: `Không tìm thấy lớp học với mã "${classCodeInput}". Vui lòng kiểm tra lại mã do giáo viên cung cấp.` });
        setJoining(false);
        return;
      }

      // Check if already in class
      if (targetClass.studentIds?.includes(studentUid) || targetClass.studentIds?.includes(currentStudent?.id || '')) {
        setJoinMsg({ type: 'error', text: `Bạn đã tham gia lớp "${targetClass.name}" rồi.` });
        setJoining(false);
        return;
      }

      // Add to class
      const updatedStudentIds = [...(targetClass.studentIds || []), studentUid];
      if (currentStudent?.id && !updatedStudentIds.includes(currentStudent.id)) {
        updatedStudentIds.push(currentStudent.id);
      }

      await updateClass(targetClass.id, { studentIds: updatedStudentIds });

      setJoinMsg({ type: 'success', text: `Chúc mừng bạn đã tham gia thành công lớp ${targetClass.name}!` });
      setClassCodeInput('');
      if (onRefresh) onRefresh();
      setTimeout(() => {
        setShowJoinModal(false);
        setJoinMsg(null);
      }, 1500);
    } catch (err: any) {
      console.error(err);
      setJoinMsg({ type: 'error', text: err.message || 'Không thể tham gia lớp học lúc này.' });
    } finally {
      setJoining(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center">
              <School className="w-4 h-4" />
            </div>
            <h1 className="text-xl font-bold text-slate-900">Lớp Học Của Tôi</h1>
            <span className="text-xs px-2.5 py-0.5 rounded-full font-bold bg-blue-50 text-blue-700 border border-blue-200">
              {myClasses.length} lớp tham gia
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Danh sách lớp học, giáo viên phụ trách và bạn cùng lớp
          </p>
        </div>

        <button
          onClick={() => setShowJoinModal(true)}
          className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs transition-colors flex items-center justify-center space-x-1.5 shadow-sm shadow-blue-500/20"
        >
          <PlusCircle className="w-4 h-4" />
          <span>Tham gia lớp bằng mã</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {myClasses.length > 0 ? (
          myClasses.map(cls => {
            const classmates = students.filter(s =>
              cls.studentIds?.includes(s.id) || s.classIds?.includes(cls.id) || cls.studentIds?.includes(s.userId || '')
            );
            const classSubjects = subjects.filter(sub => cls.subjectIds?.includes(sub.id));

            return (
              <div
                key={cls.id}
                className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6 space-y-4"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">{cls.name}</h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Mã lớp: <span className="font-mono font-semibold text-blue-600">{cls.code}</span> &bull; {cls.grade}
                    </p>
                  </div>
                  <span className="text-xs px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 font-semibold border border-emerald-200">
                    Đang theo học
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 text-xs space-y-2 border border-slate-100">
                  <div className="flex items-center justify-between text-slate-600">
                    <span className="flex items-center space-x-1.5">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      <span>Niên khóa:</span>
                    </span>
                    <strong className="text-slate-800">{cls.academicYear}</strong>
                  </div>
                  <div className="flex items-center justify-between text-slate-600">
                    <span className="flex items-center space-x-1.5">
                      <Users className="w-3.5 h-3.5 text-slate-400" />
                      <span>Sĩ số bạn cùng lớp:</span>
                    </span>
                    <strong className="text-blue-600">{classmates.length} học sinh</strong>
                  </div>
                </div>

                <div>
                  <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-2 flex items-center space-x-1">
                    <BookOpen className="w-3.5 h-3.5 text-blue-600" />
                    <span>Môn học trong chương trình:</span>
                  </h3>
                  <div className="flex flex-wrap gap-1.5">
                    {classSubjects.map(sub => (
                      <span
                        key={sub.id}
                        className="text-xs font-semibold px-2.5 py-1 rounded-lg text-white shadow-2xs"
                        style={{ backgroundColor: sub.color || '#3b82f6' }}
                      >
                        {sub.name}
                      </span>
                    ))}
                  </div>
                </div>

                <div>
                  <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-2">
                    Một số bạn cùng lớp:
                  </h3>
                  <div className="flex flex-wrap gap-1.5">
                    {classmates.slice(0, 6).map(mate => (
                      <span
                        key={mate.id}
                        className="text-[11px] px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 border border-slate-200"
                      >
                        {mate.fullName}
                      </span>
                    ))}
                    {classmates.length > 6 && (
                      <span className="text-[11px] px-2 py-1 rounded-lg bg-slate-50 text-slate-500 italic">
                        +{classmates.length - 6} bạn khác
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        ) : (
          <div className="col-span-full py-16 text-center text-slate-400 bg-white rounded-2xl border border-slate-200 p-8">
            <School className="w-10 h-10 mx-auto mb-3 text-slate-300" />
            <h3 className="font-bold text-sm text-slate-700">Bạn chưa tham gia lớp học nào</h3>
            <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
              Hãy hỏi thầy cô giáo mã lớp học (ví dụ: CLS-10A1) và bấm "Tham gia lớp bằng mã" ở trên để ghi danh.
            </p>
            <button
              onClick={() => setShowJoinModal(true)}
              className="mt-4 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs inline-flex items-center space-x-1.5"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Nhập mã lớp ngay</span>
            </button>
          </div>
        )}
      </div>

      {/* Join Class Modal */}
      {showJoinModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center space-x-2">
                <School className="w-5 h-5 text-blue-600" />
                <h3 className="font-bold text-sm text-slate-900">Tham gia lớp học mới</h3>
              </div>
              <button
                onClick={() => { setShowJoinModal(false); setJoinMsg(null); }}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                ✕
              </button>
            </div>

            {joinMsg && (
              <div className={`mt-4 p-3 rounded-xl text-xs flex items-start space-x-2 ${
                joinMsg.type === 'success'
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                  : 'bg-rose-50 text-rose-800 border border-rose-200'
              }`}>
                {joinMsg.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
                )}
                <span>{joinMsg.text}</span>
              </div>
            )}

            <form onSubmit={handleJoinClass} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Mã lớp học (Class Code)
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ví dụ: CLS-10A1 hoặc 10A1"
                  value={classCodeInput}
                  onChange={e => setClassCodeInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs font-mono uppercase tracking-wider border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  Mã lớp học do giáo viên phụ trách môn/chủ nhiệm cung cấp.
                </p>
              </div>

              <div className="flex justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => { setShowJoinModal(false); setJoinMsg(null); }}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Hủy bỏ
                </button>
                <button
                  type="submit"
                  disabled={joining || !classCodeInput.trim()}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs flex items-center space-x-1.5 shadow-sm disabled:opacity-50"
                >
                  <span>{joining ? 'Đang kiểm tra...' : 'Tham gia lớp'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
