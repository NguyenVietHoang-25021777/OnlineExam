import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  MessageSquare,
  Minimize2,
  X,
  ChevronDown,
  School,
  Sparkles,
  PlusCircle,
  ShieldAlert,
} from 'lucide-react';
import {
  ClassJoinRequest,
  ClassRoom,
  Student,
  UserRole,
} from '../../types';
import { useAuth } from '../../context/AuthContext';
import { subscribeToClassMessages } from '../../services/dbService';
import { canUserAccessClassChat } from '../../utils/leaderboardUtils';
import { ClassChatPanel } from './ClassChatPanel';

const SESSION_CHAT_OPEN_KEY = 'smartexam_floating_chat_open';
const SESSION_CHAT_CLASS_KEY = 'smartexam_floating_chat_class_id';
const SESSION_CHAT_LAST_SEEN_KEY = 'smartexam_floating_chat_last_seen';

export const OPEN_FLOATING_CHAT_EVENT = 'smartexam:open-floating-chat';

/**
 * Helper to programmatically open the Floating Class Chat Widget from anywhere in the app
 * (e.g., clicking "Trò chuyện" on a class card in ClassManagement or StudentClassesView).
 */
export function openFloatingClassChat(classId?: string): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent(OPEN_FLOATING_CHAT_EVENT, {
      detail: { classId },
    })
  );
}

interface FloatingClassChatWidgetProps {
  classes: ClassRoom[];
  students?: Student[];
  currentStudent?: Student | null;
  enrolledClassIds?: string[];
  joinRequests?: ClassJoinRequest[];
  isTakingExam?: boolean;
  onNavigateToClasses?: () => void;
  showToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const FloatingClassChatWidget: React.FC<FloatingClassChatWidgetProps> = ({
  classes = [],
  students = [],
  currentStudent = null,
  enrolledClassIds = [],
  joinRequests = [],
  isTakingExam = false,
  onNavigateToClasses,
  showToast,
}) => {
  const { currentUser, profile: userProfile, effectiveRole: authEffectiveRole } = useAuth();

  const effectiveUid = currentUser?.uid || currentStudent?.id || '';
  const effectiveRole: UserRole =
    userProfile?.role || authEffectiveRole || (currentStudent ? 'student' : 'teacher');

  // Read initial open/selected state from sessionStorage (never storing message content)
  const [isOpen, setIsOpen] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(SESSION_CHAT_OPEN_KEY) === '1';
    } catch {
      return false;
    }
  });

  const [selectedClassId, setSelectedClassId] = useState<string>(() => {
    try {
      return sessionStorage.getItem(SESSION_CHAT_CLASS_KEY) || '';
    } catch {
      return '';
    }
  });

  // Preserve unsent draft text per class in memory while navigating/minimizing
  const [draftsByClass, setDraftsByClass] = useState<Record<string, string>>({});

  // Track unread message counts per class
  const [unreadByClass, setUnreadByClass] = useState<Record<string, number>>({});
  const lastSeenMapRef = useRef<Record<string, number>>((() => {
    try {
      const raw = sessionStorage.getItem(SESSION_CHAT_LAST_SEEN_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  })());

  // Compute all classes the current user is authorized to access in Class Chat
  const accessibleClasses = useMemo(() => {
    if (!effectiveUid) return [];
    return classes
      .filter(c => c && c.status !== 'archived')
      .filter(cls => {
        const check = canUserAccessClassChat({
          classRoom: cls,
          userUid: effectiveUid,
          userRole: effectiveRole,
          student: currentStudent,
          enrolledClassIds,
          joinRequests,
        });
        return check.allowed;
      });
  }, [classes, effectiveUid, effectiveRole, currentStudent, enrolledClassIds, joinRequests]);

  // Auto-select class when accessibleClasses changes:
  // - If user belongs to 1 class, automatically select that class.
  // - If user belongs to multiple classes, keep valid selectedClassId or default to first accessible class.
  useEffect(() => {
    if (accessibleClasses.length === 0) {
      if (selectedClassId) setSelectedClassId('');
      return;
    }
    if (accessibleClasses.length === 1) {
      if (selectedClassId !== accessibleClasses[0].id) {
        setSelectedClassId(accessibleClasses[0].id);
      }
      return;
    }
    const stillValid = accessibleClasses.some(c => c.id === selectedClassId);
    if (!stillValid) {
      setSelectedClassId(accessibleClasses[0].id);
    }
  }, [accessibleClasses, selectedClassId]);

  // Persist open state & selectedClassId to sessionStorage
  useEffect(() => {
    try {
      sessionStorage.setItem(SESSION_CHAT_OPEN_KEY, isOpen ? '1' : '0');
    } catch {
      // ignore storage errors
    }
  }, [isOpen]);

  useEffect(() => {
    try {
      if (selectedClassId) {
        sessionStorage.setItem(SESSION_CHAT_CLASS_KEY, selectedClassId);
      }
    } catch {
      // ignore
    }
  }, [selectedClassId]);

  // Listen for custom event to open floating chat for a specific class
  useEffect(() => {
    const handleOpenEvent = (e: Event) => {
      if (isTakingExam) {
        showToast?.(
          'Trò chuyện lớp học tạm khóa trong thời gian làm bài thi để đảm bảo tính minh bạch.',
          'info'
        );
        return;
      }
      const customEvt = e as CustomEvent<{ classId?: string }>;
      const targetClassId = customEvt.detail?.classId;
      if (targetClassId && accessibleClasses.some(c => c.id === targetClassId)) {
        setSelectedClassId(targetClassId);
      }
      setIsOpen(true);
    };

    window.addEventListener(OPEN_FLOATING_CHAT_EVENT, handleOpenEvent);
    return () => window.removeEventListener(OPEN_FLOATING_CHAT_EVENT, handleOpenEvent);
  }, [accessibleClasses, isTakingExam, showToast]);

  // Automatically close chat panel when entering exam mode
  useEffect(() => {
    if (isTakingExam && isOpen) {
      setIsOpen(false);
    }
  }, [isTakingExam, isOpen]);

  const markClassMessagesSeen = useCallback((classId: string, timestampMs: number = Date.now()) => {
    if (!classId) return;
    const prevSeen = lastSeenMapRef.current[classId] || 0;
    const nextSeen = Math.max(prevSeen, timestampMs, Date.now());
    lastSeenMapRef.current = {
      ...lastSeenMapRef.current,
      [classId]: nextSeen,
    };
    try {
      sessionStorage.setItem(
        SESSION_CHAT_LAST_SEEN_KEY,
        JSON.stringify(lastSeenMapRef.current)
      );
    } catch {
      // ignore
    }
    setUnreadByClass(prev => {
      if (!prev[classId]) return prev;
      const next = { ...prev };
      delete next[classId];
      return next;
    });
  }, []);

  // When opening the panel or switching to a class while open, mark that class as seen
  useEffect(() => {
    if (isOpen && selectedClassId) {
      markClassMessagesSeen(selectedClassId, Date.now());
    }
  }, [isOpen, selectedClassId, markClassMessagesSeen]);

  // Background real-time listeners across authorized classes to compute unread message badge
  useEffect(() => {
    if (!effectiveUid || accessibleClasses.length === 0 || isTakingExam) {
      setUnreadByClass({});
      return;
    }

    const unsubscribers: Array<() => void> = [];

    for (const cls of accessibleClasses) {
      // Initialize baseline timestamp if not set so historical messages before login don't flood badge
      if (!lastSeenMapRef.current[cls.id]) {
        lastSeenMapRef.current[cls.id] = Date.now();
      }

      const unsub = subscribeToClassMessages(
        cls.id,
        15,
        messages => {
          if (isOpen && selectedClassId === cls.id) {
            const latest = messages[messages.length - 1];
            if (latest) {
              lastSeenMapRef.current[cls.id] = Math.max(
                lastSeenMapRef.current[cls.id] || 0,
                latest.createdAtMs || Date.now()
              );
            }
            setUnreadByClass(prev => {
              if (!prev[cls.id]) return prev;
              const next = { ...prev };
              delete next[cls.id];
              return next;
            });
            return;
          }

          const lastSeenMs = lastSeenMapRef.current[cls.id] || 0;
          const unreadMsgs = messages.filter(
            m => m.senderId !== effectiveUid && (m.createdAtMs || 0) > lastSeenMs
          );
          setUnreadByClass(prev => {
            const prevCount = prev[cls.id] || 0;
            if (prevCount === unreadMsgs.length) return prev;
            return {
              ...prev,
              [cls.id]: unreadMsgs.length,
            };
          });
        }
      );

      unsubscribers.push(unsub);
    }

    return () => {
      unsubscribers.forEach(u => u());
    };
  }, [accessibleClasses, effectiveUid, isOpen, selectedClassId, isTakingExam]);

  const handleDraftChange = useCallback((classId: string, text: string) => {
    setDraftsByClass(prev => ({
      ...prev,
      [classId]: text,
    }));
  }, []);

  const totalUnreadCount = useMemo(
    () =>
      Object.values(unreadByClass).reduce<number>(
        (sum, count) => sum + (Number(count) || 0),
        0
      ),
    [unreadByClass]
  );

  const selectedClass = useMemo(
    () => accessibleClasses.find(c => c.id === selectedClassId) || accessibleClasses[0] || null,
    [accessibleClasses, selectedClassId]
  );

  if (!effectiveUid) return null;

  // Exam Security Policy: During an active exam, hide chat panel and prevent students from opening chat
  if (isTakingExam) {
    return (
      <div
        className="fixed bottom-4 right-4 z-40 pointer-events-auto"
        title="Trò chuyện lớp học tạm khóa trong lúc làm bài thi"
      >
        <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-slate-900/90 text-slate-300 border border-slate-700 shadow-lg text-[11px] font-semibold">
          <ShieldAlert className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span className="hidden sm:inline">Chat lớp học đang khóa (Chế độ thi)</span>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-40 flex flex-col items-end pointer-events-none"
      data-testid="floating-class-chat-widget"
    >
      {/* FLOATING CHAT PANEL (Anchored above the floating button) */}
      {isOpen && (
        <div
          className="pointer-events-auto mb-3 w-[calc(100vw-2rem)] sm:w-[400px] md:w-[430px] h-[520px] sm:h-[560px] max-h-[calc(100vh-6rem)] bg-white rounded-2xl border border-slate-200/90 shadow-2xl flex flex-col overflow-hidden animate-fadeIn"
          role="dialog"
          aria-label="Trò chuyện lớp học nổi"
        >
          {/* Top Widget Header */}
          <div className="px-4 py-3 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-blue-500/20 border border-blue-400/30 flex items-center justify-center text-blue-300 shrink-0">
                <MessageSquare className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h3 className="text-xs sm:text-sm font-bold truncate">
                    Trò chuyện lớp học
                  </h3>
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 shrink-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    Live
                  </span>
                </div>
                <p className="text-[10px] text-slate-300 truncate">
                  {accessibleClasses.length > 0
                    ? `${accessibleClasses.length} lớp học đang kết nối`
                    : 'Chưa tham gia lớp học nào'}
                </p>
              </div>
            </div>

            {/* Minimize & Close Controls */}
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                title="Thu nhỏ cửa sổ trò chuyện"
                aria-label="Thu nhỏ trò chuyện"
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition cursor-pointer"
              >
                <Minimize2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                title="Đóng cửa sổ trò chuyện"
                aria-label="Đóng trò chuyện"
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Class Selector Bar (shown when user belongs to >= 2 classes) */}
          {accessibleClasses.length > 1 && (
            <div className="px-3.5 py-2.5 bg-slate-100/90 border-b border-slate-200 flex items-center justify-between gap-2 shrink-0">
              <label
                htmlFor="floating-chat-class-select"
                className="text-[11px] font-bold text-slate-600 flex items-center gap-1.5 shrink-0"
              >
                <School className="w-3.5 h-3.5 text-blue-600" />
                <span>Lớp học:</span>
              </label>
              <div className="relative flex-1 min-w-0">
                <select
                  id="floating-chat-class-select"
                  value={selectedClass?.id || ''}
                  onChange={e => setSelectedClassId(e.target.value)}
                  className="w-full appearance-none pl-3 pr-8 py-1.5 rounded-xl bg-white border border-slate-300 text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer truncate"
                >
                  {accessibleClasses.map(cls => {
                    const clsUnread = unreadByClass[cls.id] || 0;
                    return (
                      <option key={cls.id} value={cls.id}>
                        {cls.name} ({cls.code}){clsUnread > 0 ? ` • ${clsUnread} tin mới` : ''}
                      </option>
                    );
                  })}
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>
          )}

          {/* Panel Body: Empty State if 0 classes, otherwise Active Class Chat */}
          {accessibleClasses.length === 0 || !selectedClass ? (
            <div className="flex-1 p-6 flex flex-col items-center justify-center text-center bg-slate-50/60">
              <div className="w-14 h-14 rounded-2xl bg-blue-50 text-blue-600 border border-blue-100 flex items-center justify-center mb-3">
                <Sparkles className="w-7 h-7" />
              </div>
              <h4 className="text-sm font-bold text-slate-800">
                {effectiveRole === 'student'
                  ? 'Bạn chưa tham gia lớp học chính thức nào'
                  : 'Chưa có lớp học nào đang hoạt động'}
              </h4>
              <p className="text-xs text-slate-500 mt-1.5 max-w-xs leading-relaxed">
                {effectiveRole === 'student'
                  ? 'Hãy nhập mã lớp do giáo viên cung cấp trong mục "Lớp học của tôi". Sau khi được duyệt, bạn có thể trò chuyện trực tiếp tại đây ở bất kỳ trang nào.'
                  : 'Hãy khởi tạo lớp học mới trong mục "Quản lý lớp học" để bắt đầu trao đổi thời gian thực cùng học sinh.'}
              </p>
              {onNavigateToClasses && (
                <button
                  type="button"
                  onClick={() => {
                    onNavigateToClasses();
                    setIsOpen(false);
                  }}
                  className="mt-4 inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm transition cursor-pointer"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>
                    {effectiveRole === 'student' ? 'Tham gia lớp học ngay' : 'Đi tới Quản lý lớp học'}
                  </span>
                </button>
              )}
            </div>
          ) : (
            <ClassChatPanel
              classRoom={selectedClass}
              students={students}
              currentStudent={currentStudent}
              enrolledClassIds={enrolledClassIds}
              joinRequests={joinRequests}
              showToast={showToast}
              compact={true}
              initialDraft={draftsByClass[selectedClass.id] || ''}
              onDraftChange={handleDraftChange}
              onMessagesSeen={markClassMessagesSeen}
            />
          )}
        </div>
      )}

      {/* FLOATING ACTION BUTTON (Bottom-Right Corner) */}
      <button
        type="button"
        onClick={() => setIsOpen(prev => !prev)}
        aria-label={isOpen ? 'Thu nhỏ trò chuyện lớp học' : 'Mở trò chuyện lớp học'}
        data-testid="floating-class-chat-button"
        className={`pointer-events-auto group relative flex items-center gap-2.5 px-4 py-3 rounded-full font-bold text-xs sm:text-sm shadow-xl transition-all duration-200 cursor-pointer ${
          isOpen
            ? 'bg-slate-900 hover:bg-slate-800 text-white ring-4 ring-slate-900/15'
            : 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white shadow-blue-600/30 hover:shadow-blue-600/40 hover:-translate-y-0.5'
        }`}
      >
        <div className="relative flex items-center justify-center">
          {isOpen ? (
            <Minimize2 className="w-5 h-5" />
          ) : (
            <MessageSquare className="w-5 h-5" />
          )}

          {/* Unread Message Badge */}
          {!isOpen && totalUnreadCount > 0 && (
            <span
              data-testid="floating-chat-unread-badge"
              className="absolute -top-2.5 -right-2.5 min-w-[20px] h-5 px-1.5 rounded-full bg-rose-500 text-white text-[10px] font-extrabold flex items-center justify-center border-2 border-white shadow-sm animate-bounce"
            >
              {totalUnreadCount > 99 ? '99+' : totalUnreadCount}
            </span>
          )}
        </div>

        <span className="tracking-tight">
          {isOpen
            ? 'Thu nhỏ Chat'
            : selectedClass
            ? `Chat: ${selectedClass.name}`
            : 'Trò chuyện lớp học'}
        </span>

        {!isOpen && accessibleClasses.length > 0 && (
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
        )}
      </button>
    </div>
  );
};
