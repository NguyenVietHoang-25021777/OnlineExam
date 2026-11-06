import React, { useState } from 'react';
import {
  Sparkles,
  BookOpen,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Target,
  ArrowRight,
  Layers,
  Check,
  Send,
  Loader2
} from 'lucide-react';
import { StudentWeakness, Question, PersonalizedPracticeSet } from '../../types';
import { generatePersonalizedPracticeSet } from '../../services/dbService';

interface PracticeGeneratorModalProps {
  isOpen: boolean;
  onClose: () => void;
  weakness: StudentWeakness;
  teacherId: string;
  studentId: string;
  studentName: string;
  questionBank: Question[];
  onCreated: (newPractice: PersonalizedPracticeSet) => void;
}

export const PracticeGeneratorModal: React.FC<PracticeGeneratorModalProps> = ({
  isOpen,
  onClose,
  weakness,
  teacherId,
  studentId,
  studentName,
  questionBank,
  onCreated
}) => {
  const [easyCount, setEasyCount] = useState<number>(5);
  const [mediumCount, setMediumCount] = useState<number>(5);
  const [hardCount, setHardCount] = useState<number>(3);
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  // Question bank availability stats
  const availableEasy = questionBank.filter(
    q => q.status === 'approved' && q.difficulty === 'easy' && (q.topicId === weakness.topicId || q.subjectId === weakness.subjectId)
  ).length;

  const availableMedium = questionBank.filter(
    q => q.status === 'approved' && q.difficulty === 'medium' && (q.topicId === weakness.topicId || q.subjectId === weakness.subjectId)
  ).length;

  const availableHard = questionBank.filter(
    q => q.status === 'approved' && q.difficulty === 'hard' && (q.topicId === weakness.topicId || q.subjectId === weakness.subjectId)
  ).length;

  const handleGenerate = async () => {
    setErrorMsg(null);
    setIsGenerating(true);
    try {
      const practice = await generatePersonalizedPracticeSet(
        teacherId,
        studentId,
        studentName,
        weakness,
        questionBank,
        { easy: easyCount, medium: mediumCount, hard: hardCount }
      );
      onCreated(practice);
      onClose();
    } catch (err: any) {
      console.error(err);
      setErrorMsg('Không thể tạo bộ đề luyện tập.');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-xl w-full overflow-hidden">
        {/* Header */}
        <div className="px-6 py-5 bg-gradient-to-r from-indigo-900 to-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-indigo-600/30 text-indigo-400 rounded-2xl border border-indigo-500/30">
              <Target className="w-5 h-5 text-indigo-300" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">Sinh Đề Luyện Tập Cá Nhân Hóa</h3>
              <p className="text-xs text-indigo-200">
                Khắc phục lỗ hổng kiến thức: <strong className="text-white">{weakness.topicName}</strong>
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition"
          >
            ✕
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-5">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center justify-between">
              <span>{errorMsg}</span>
              <button onClick={() => setErrorMsg(null)} className="text-rose-500 hover:text-rose-700 font-bold">✕</button>
            </div>
          )}
          {/* Target Student info */}
          <div className="p-4 rounded-2xl bg-indigo-50/60 border border-indigo-100 flex items-center justify-between text-xs">
            <div>
              <span className="text-slate-500 block">Học sinh mục tiêu:</span>
              <span className="font-bold text-indigo-950 text-sm">{studentName}</span>
            </div>
            <div className="text-right">
              <span className="text-slate-500 block">Chuyên đề trọng tâm:</span>
              <span className="font-bold text-slate-800">{weakness.topicName}</span>
            </div>
          </div>

          {/* Workflow Explanation */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs space-y-2">
            <h4 className="font-bold text-slate-800 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
              Quy trình cá nhân hóa tự động (10 bước chuẩn SmartExam):
            </h4>
            <ul className="space-y-1 text-slate-600 list-disc list-inside">
              <li>Ưu tiên câu hỏi học sinh chưa từng làm từ Ngân hàng câu hỏi.</li>
              <li>Bố trí tăng dần độ khó: Khởi động dễ → Củng cố thông hiểu → Nâng cao vận dụng.</li>
              <li>Tự động loại trừ trùng lặp không cần thiết.</li>
              <li>Giáo viên có quyền xem xét, phê duyệt hoặc giao ngay cho học sinh.</li>
            </ul>
          </div>

          {/* Difficulty Distribution Sliders */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Cấu trúc phân bổ câu hỏi (Gợi ý chuẩn: 5 Dễ - 5 Vừa - 3 Khó):
            </h4>

            {/* Easy */}
            <div className="p-3 rounded-xl border border-slate-200 bg-white flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-slate-800 block">1. Nhận biết (Dễ)</span>
                <span className="text-[11px] text-slate-400">Ngân hàng khả dụng: {availableEasy} câu</span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={easyCount}
                  onChange={(e) => setEasyCount(Math.max(1, parseInt(e.target.value) || 1))}
                  className="w-16 px-2.5 py-1 text-xs font-bold text-center border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                />
                <span className="text-xs text-slate-500 font-medium">câu</span>
              </div>
            </div>

            {/* Medium */}
            <div className="p-3 rounded-xl border border-slate-200 bg-white flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-slate-800 block">2. Thông hiểu (Vừa)</span>
                <span className="text-[11px] text-slate-400">Ngân hàng khả dụng: {availableMedium} câu</span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={mediumCount}
                  onChange={(e) => setMediumCount(Math.max(1, parseInt(e.target.value) || 1))}
                  className="w-16 px-2.5 py-1 text-xs font-bold text-center border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                />
                <span className="text-xs text-slate-500 font-medium">câu</span>
              </div>
            </div>

            {/* Hard */}
            <div className="p-3 rounded-xl border border-slate-200 bg-white flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-slate-800 block">3. Vận dụng (Khó)</span>
                <span className="text-[11px] text-slate-400">Ngân hàng khả dụng: {availableHard} câu</span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={0}
                  max={15}
                  value={hardCount}
                  onChange={(e) => setHardCount(Math.max(0, parseInt(e.target.value) || 0))}
                  className="w-16 px-2.5 py-1 text-xs font-bold text-center border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                />
                <span className="text-xs text-slate-500 font-medium">câu</span>
              </div>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200/60 text-xs text-amber-800 flex items-center justify-between">
            <span>Tổng số câu bài luyện tập:</span>
            <strong className="text-sm font-bold text-amber-900">{easyCount + mediumCount + hardCount} câu hỏi</strong>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800"
          >
            Hủy
          </button>
          <button
            onClick={handleGenerate}
            disabled={isGenerating}
            className="px-5 py-2.5 text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl shadow-md transition disabled:opacity-50 flex items-center gap-1.5"
          >
            {isGenerating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Đang trích xuất câu hỏi tối ưu...</span>
              </>
            ) : (
              <>
                <Send className="w-4 h-4" />
                <span>Tạo & Đưa vào danh sách duyệt</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
