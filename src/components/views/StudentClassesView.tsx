import React from 'react';
import { School, BookOpen, Users, Calendar, Award } from 'lucide-react';
import { ClassRoom, Student, Subject } from '../../types';
import { useAuth } from '../../context/AuthContext';

interface StudentClassesViewProps {
  classes: ClassRoom[];
  students: Student[];
  subjects: Subject[];
}

export const StudentClassesView: React.FC<StudentClassesViewProps> = ({
  classes,
  students,
  subjects
}) => {
  const { profile } = useAuth();

  const currentStudent = students.find(s => s.userId === profile?.uid || s.email === profile?.email)
    || students[0];

  const myClasses = classes.filter(c =>
    currentStudent?.classIds?.includes(c.id) || c.studentIds?.includes(currentStudent?.id || '')
  );

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs">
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

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {myClasses.length > 0 ? (
          myClasses.map(cls => {
            const classmates = students.filter(s =>
              cls.studentIds?.includes(s.id) || s.classIds?.includes(cls.id)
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
                      Mã lớp: <span className="font-mono font-semibold">{cls.code}</span> &bull; {cls.grade}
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
                    Một số bạn cùng lớp tiêu biểu:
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
          <div className="col-span-full py-16 text-center text-slate-400 bg-white rounded-2xl border border-slate-200">
            <School className="w-8 h-8 mx-auto mb-2 text-slate-300" />
            <p className="font-semibold text-slate-700">Chưa được xếp vào lớp học nào</p>
          </div>
        )}
      </div>
    </div>
  );
};
