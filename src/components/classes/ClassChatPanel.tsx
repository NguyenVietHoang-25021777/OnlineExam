import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  MessageSquare,
  Send,
  Trash2,
  RotateCcw,
  AlertCircle,
  Loader2,
  ChevronUp,
  ArrowDown,
  ShieldCheck,
  GraduationCap,
  Sparkles,
  WifiOff,
  CheckCircle2,
  X,
} from 'lucide-react';
import {
  ClassJoinRequest,
  ClassMessage,
  ClassRoom,
  Student,
  UserRole,
} from '../../types';
import { useAuth } from '../../context/AuthContext';
import {
  DEFAULT_CHAT_PAGE_SIZE,
  deleteClassMessage,
  sendClassMessage,
  subscribeToClassMessages,
} from '../../services/dbService';
import { canUserAccessClassChat } from '../../utils/leaderboardUtils';

interface ClassChatPanelProps {
  classRoom: ClassRoom;
  students?: Student[];
  currentStudent?: Student | null;
  enrolledClassIds?: string[];
  joinRequests?: ClassJoinRequest[];
  showToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
  compact?: boolean;
  initialDraft?: string;
  onDraftChange?: (classId: string, draft: string) => void;
  onMessagesSeen?: (classId: string, latestTimestampMs: number) => void;
}

export const ClassChatPanel: React.FC<ClassChatPanelProps> = ({
  classRoom,
  students = [],
  currentStudent = null,
  enrolledClassIds = [],
  joinRequests = [],
  showToast,
  compact = false,
  initialDraft = '',
  onDraftChange,
  onMessagesSeen,
}) => {
  const { currentUser, profile: userProfile, effectiveRole: authEffectiveRole } = useAuth();
  const [messages, setMessages] = useState<ClassMessage[]>([]);
  const [failedMessages, setFailedMessages] = useState<ClassMessage[]>([]);
  const [pageSize, setPageSize] = useState<number>(DEFAULT_CHAT_PAGE_SIZE);
  const [hasMoreOlder, setHasMoreOlder] = useState<boolean>(false);
  const [totalServerCount, setTotalServerCount] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadingOlder, setLoadingOlder] = useState<boolean>(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [inputText, setInputText] = useState<string>(initialDraft);
  const [isSending, setIsSending] = useState<boolean>(false);
  const [deletingMessage, setDeletingMessage] = useState<ClassMessage | null>(null);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [isNearBottom, setIsNearBottom] = useState<boolean>(true);
  const [reconnectNonce, setReconnectNonce] = useState<number>(0);

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const prevLastMsgIdRef = useRef<string | null>(null);
  const isNearBottomRef = useRef<boolean>(true);
  isNearBottomRef.current = isNearBottom;

  const effectiveUid = currentUser?.uid || currentStudent?.id || '';
  const effectiveRole: UserRole =
    authEffectiveRole || userProfile?.role || (currentStudent ? 'student' : 'teacher');
  const effectiveName = useMemo(() => {
    if (effectiveRole === 'student' && currentStudent?.fullName) {
      return currentStudent.fullName;
    }
    if (userProfile?.displayName) return userProfile.displayName;
    if (currentUser?.displayName) return currentUser.displayName;
    const matchedStu = students.find(
      s => s.id === effectiveUid || s.userId === effectiveUid
    );
    if (matchedStu?.fullName) return matchedStu.fullName;
    return effectiveRole === 'teacher' ? 'Giáo viên' : 'Học sinh';
  }, [effectiveRole, currentStudent, userProfile, currentUser, students, effectiveUid]);

  const effectiveAvatar = userProfile?.photoURL || currentUser?.photoURL || undefined;

  // Verify access permissions for this class
  const accessCheck = useMemo(
    () =>
      canUserAccessClassChat({
        classRoom,
        userUid: effectiveUid,
        userRole: effectiveRole,
        student: currentStudent,
        enrolledClassIds,
        joinRequests,
      }),
    [classRoom, effectiveUid, effectiveRole, currentStudent, enrolledClassIds, joinRequests]
  );

  // Reset pagination & state when switching classes
  useEffect(() => {
    setPageSize(DEFAULT_CHAT_PAGE_SIZE);
    setMessages([]);
    setFailedMessages([]);
    setUnreadCount(0);
    setConnectionError(null);
    setInputText(initialDraft || '');
    prevLastMsgIdRef.current = null;
  }, [classRoom.id]);

  // Real-time subscription to class messages
  useEffect(() => {
    if (!accessCheck.allowed || !classRoom?.id) {
      setLoading(false);
      return;
    }

    setLoading(true);
    const unsub = subscribeToClassMessages(
      classRoom.id,
      pageSize,
      (serverMessages, hasOlder, totalCount) => {
        setMessages(serverMessages);
        setHasMoreOlder(hasOlder);
        setTotalServerCount(totalCount);
        setLoading(false);
        setLoadingOlder(false);
        setConnectionError(null);

        // Remove any failed local messages that have now been confirmed on server
        const serverIds = new Set(serverMessages.map(m => m.id));
        setFailedMessages(prev => prev.filter(fm => !serverIds.has(fm.id)));

        // Auto-scroll or increment unread indicator when a new message arrives
        const latestMsg = serverMessages[serverMessages.length - 1];
        if (latestMsg) {
          onMessagesSeen?.(classRoom.id, latestMsg.createdAtMs || Date.now());
          const prevId = prevLastMsgIdRef.current;
          prevLastMsgIdRef.current = latestMsg.id;

          if (!prevId) {
            // Initial load -> scroll to bottom
            requestAnimationFrame(() => scrollToBottom('auto'));
          } else if (prevId !== latestMsg.id) {
            if (isNearBottomRef.current || latestMsg.senderId === effectiveUid) {
              requestAnimationFrame(() => scrollToBottom('smooth'));
              setUnreadCount(0);
            } else {
              setUnreadCount(c => c + 1);
            }
          }
        }
      },
      err => {
        setLoading(false);
        setLoadingOlder(false);
        setConnectionError(
          err?.message || 'Mất kết nối thời gian thực tới phòng trò chuyện lớp học.'
        );
      }
    );

    return () => unsub();
  }, [classRoom.id, pageSize, accessCheck.allowed, effectiveUid, reconnectNonce]);

  const scrollToBottom = (behavior: ScrollBehavior = 'smooth') => {
    const el = scrollContainerRef.current;
    if (!el) return;
    el.scrollTo({
      top: el.scrollHeight,
      behavior,
    });
    setUnreadCount(0);
    setIsNearBottom(true);
  };

  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const near = distanceFromBottom < 90;
    setIsNearBottom(near);
    if (near && unreadCount > 0) {
      setUnreadCount(0);
    }
  };

  const handleLoadOlderMessages = () => {
    if (!hasMoreOlder || loadingOlder) return;
    setLoadingOlder(true);
    setPageSize(prev => prev + DEFAULT_CHAT_PAGE_SIZE);
  };

  // Combine server messages and any local failed messages for display
  const combinedMessages = useMemo(() => {
    const serverIds = new Set(messages.map(m => m.id));
    const pendingFailed = failedMessages.filter(
      fm => fm.classId === classRoom.id && !serverIds.has(fm.id)
    );
    return [...messages, ...pendingFailed].sort((a, b) => a.createdAtMs - b.createdAtMs);
  }, [messages, failedMessages, classRoom.id]);

  const handleSendMessage = async (retryMsg?: ClassMessage) => {
    if (!accessCheck.allowed) {
      showToast?.(accessCheck.reason || 'Bạn không có quyền gửi tin nhắn.', 'error');
      return;
    }

    const rawText = retryMsg ? retryMsg.content : inputText;
    const trimmed = rawText.trim();
    if (!trimmed) return;

    if (trimmed.length > 2000) {
      showToast?.('Nội dung tin nhắn không được vượt quá 2000 ký tự.', 'error');
      return;
    }

    const tempId =
      retryMsg?.id ||
      `msg_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;

    if (!retryMsg) {
      setInputText('');
      onDraftChange?.(classRoom.id, '');
    } else {
      // Mark retrying message as sending
      setFailedMessages(prev =>
        prev.map(m =>
          m.id === retryMsg.id
            ? { ...m, deliveryStatus: 'sending', errorMessage: undefined }
            : m
        )
      );
    }

    setIsSending(true);
    try {
      await sendClassMessage({
        messageId: tempId,
        classId: classRoom.id,
        className: classRoom.name,
        content: trimmed,
        senderId: effectiveUid,
        senderName: effectiveName,
        senderRole: effectiveRole,
        senderAvatar: effectiveAvatar,
      });

      setFailedMessages(prev => prev.filter(m => m.id !== tempId));
      requestAnimationFrame(() => scrollToBottom('smooth'));
    } catch (err: any) {
      const errMsg =
        err?.message || 'Gửi tin nhắn thất bại do lỗi mạng. Nhấn Thử gửi lại.';
      const failedRecord: ClassMessage = {
        id: tempId,
        classId: classRoom.id,
        className: classRoom.name,
        senderId: effectiveUid,
        senderName: effectiveName,
        senderRole: effectiveRole,
        senderAvatar: effectiveAvatar,
        content: trimmed,
        createdAt: retryMsg?.createdAt || new Date().toISOString(),
        createdAtMs: retryMsg?.createdAtMs || Date.now(),
        deliveryStatus: 'failed',
        errorMessage: errMsg,
      };
      setFailedMessages(prev => [
        ...prev.filter(m => m.id !== tempId),
        failedRecord,
      ]);
      requestAnimationFrame(() => scrollToBottom('smooth'));
    } finally {
      setIsSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!isSending && inputText.trim()) {
        handleSendMessage();
      }
    }
  };

  const handleConfirmDeleteMessage = async () => {
    if (!deletingMessage || !accessCheck.canModerate) return;
    setIsDeleting(true);
    try {
      await deleteClassMessage(deletingMessage.id, classRoom.id);
      setDeletingMessage(null);
      showToast?.('Đã xóa tin nhắn khỏi lớp học.', 'success');
    } catch (err: any) {
      showToast?.(err?.message || 'Không thể xóa tin nhắn.', 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  const formatMessageTime = (iso: string) => {
    try {
      const date = new Date(iso);
      const now = new Date();
      const isToday =
        date.getDate() === now.getDate() &&
        date.getMonth() === now.getMonth() &&
        date.getFullYear() === now.getFullYear();

      if (isToday) {
        return date.toLocaleTimeString('vi-VN', {
          hour: '2-digit',
          minute: '2-digit',
        });
      }
      return date.toLocaleString('vi-VN', {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return '';
    }
  };

  if (!accessCheck.allowed) {
    return (
      <div className="bg-white rounded-2xl border border-rose-200 p-8 text-center shadow-sm">
        <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto mb-3">
          <AlertCircle className="w-6 h-6" />
        </div>
        <h3 className="text-base font-bold text-slate-900">
          Không có quyền truy cập Trò chuyện lớp học
        </h3>
        <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
          {accessCheck.reason ||
            'Chỉ giáo viên phụ trách và học sinh đã được duyệt vào lớp mới được xem và gửi tin nhắn.'}
        </p>
      </div>
    );
  }

  return (
    <div
      className={
        compact
          ? 'bg-white flex-1 min-h-0 flex flex-col overflow-hidden'
          : 'bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col h-[600px] max-h-[78vh]'
      }
    >
      {/* Chat Header (shown in full mode; in compact mode FloatingClassChatWidget renders the top header) */}
      {!compact ? (
        <div className="px-5 py-3.5 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-500/20 border border-blue-400/30 flex items-center justify-center text-blue-300">
              <MessageSquare className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm sm:text-base font-bold">
                  Trò chuyện lớp {classRoom.name}
                </h3>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  Trực tuyến
                </span>
              </div>
              <p className="text-[11px] text-slate-300">
                Mã lớp: <strong className="font-mono">{classRoom.code}</strong> •{' '}
                {totalServerCount} tin nhắn trong lớp
                {accessCheck.canModerate
                  ? ' • Quyền Giáo viên: Có thể kiểm duyệt và xóa tin nhắn vi phạm'
                  : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="px-2.5 py-1 rounded-lg bg-white/10 text-slate-200 font-medium">
              Tài khoản: <strong className="text-white">{effectiveName}</strong>
            </span>
          </div>
        </div>
      ) : (
        <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-200/80 flex items-center justify-between gap-2 text-[11px] text-slate-600 shrink-0">
          <div className="flex items-center gap-1.5 truncate">
            <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
            <span className="font-semibold text-slate-700 truncate">{classRoom.name}</span>
            <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200/60">
              {classRoom.code}
            </span>
          </div>
          <span className="text-slate-400 shrink-0">
            {totalServerCount} tin nhắn{accessCheck.canModerate ? ' • Kiểm duyệt GV' : ''}
          </span>
        </div>
      )}

      {/* Connection Error Banner */}
      {connectionError && (
        <div className="px-4 py-2.5 bg-rose-50 border-b border-rose-200 text-rose-800 text-xs flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <WifiOff className="w-4 h-4 text-rose-600 shrink-0" />
            <span className="font-medium">{connectionError}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              setConnectionError(null);
              setReconnectNonce(n => n + 1);
            }}
            className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold text-[11px] cursor-pointer"
          >
            Kết nối lại
          </button>
        </div>
      )}

      {/* Messages Viewport */}
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3 bg-slate-50/70 relative"
      >
        {/* Pagination: Load Older Messages */}
        {hasMoreOlder && (
          <div className="flex justify-center pb-2">
            <button
              type="button"
              disabled={loadingOlder}
              onClick={handleLoadOlderMessages}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-white hover:bg-blue-50 text-blue-600 border border-slate-200 shadow-xs text-xs font-bold transition cursor-pointer disabled:opacity-50"
            >
              {loadingOlder ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Đang tải tin nhắn cũ...</span>
                </>
              ) : (
                <>
                  <ChevronUp className="w-3.5 h-3.5" />
                  <span>
                    Tải tin nhắn cũ hơn (Đang hiển thị {messages.length}/{totalServerCount})
                  </span>
                </>
              )}
            </button>
          </div>
        )}

        {loading ? (
          <div className="h-full flex flex-col items-center justify-center text-slate-400 py-12">
            <Loader2 className="w-8 h-8 animate-spin text-blue-600 mb-2" />
            <p className="text-xs font-semibold text-slate-600">
              Đang tải cuộc trò chuyện của lớp {classRoom.name}...
            </p>
          </div>
        ) : combinedMessages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center py-12 px-4">
            <div className="w-14 h-14 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mb-3 border border-blue-100">
              <Sparkles className="w-7 h-7" />
            </div>
            <h4 className="text-sm font-bold text-slate-800">
              Chưa có tin nhắn nào trong lớp {classRoom.name}
            </h4>
            <p className="text-xs text-slate-500 max-w-sm mt-1">
              Hãy gửi lời chào đầu tiên hoặc đặt câu hỏi trao đổi bài tập, lịch thi cùng giáo viên và các bạn trong lớp!
            </p>
          </div>
        ) : (
          combinedMessages.map(msg => {
            const isOwn = msg.senderId === effectiveUid;
            const isTeacherSender =
              msg.senderRole === 'teacher' || msg.senderRole === 'admin';
            const isFailed = msg.deliveryStatus === 'failed';
            const initials = (msg.senderName || 'U').trim().charAt(0).toUpperCase();

            return (
              <div
                key={msg.id}
                className={`flex items-start gap-2.5 group ${
                  isOwn ? 'flex-row-reverse' : 'flex-row'
                }`}
              >
                {/* Avatar */}
                {msg.senderAvatar ? (
                  <img
                    src={msg.senderAvatar}
                    alt={msg.senderName}
                    className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0 mt-0.5"
                  />
                ) : (
                  <div
                    className={`w-8 h-8 rounded-full font-bold text-xs flex items-center justify-center shrink-0 mt-0.5 shadow-xs ${
                      isTeacherSender
                        ? 'bg-gradient-to-tr from-amber-500 to-orange-600 text-white'
                        : isOwn
                        ? 'bg-gradient-to-tr from-blue-600 to-indigo-600 text-white'
                        : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {initials}
                  </div>
                )}

                {/* Message Content Column */}
                <div
                  className={`flex flex-col max-w-[80%] sm:max-w-[70%] ${
                    isOwn ? 'items-end' : 'items-start'
                  }`}
                >
                  {/* Sender Name + Role Badge + Timestamp */}
                  <div
                    className={`flex flex-wrap items-center gap-1.5 mb-1 text-[11px] ${
                      isOwn ? 'flex-row-reverse' : 'flex-row'
                    }`}
                  >
                    <span className="font-bold text-slate-700">
                      {isOwn ? `${msg.senderName} (Bạn)` : msg.senderName}
                    </span>

                    {isTeacherSender ? (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-extrabold bg-amber-100 text-amber-800 border border-amber-200">
                        <ShieldCheck className="w-3 h-3 text-amber-600" />
                        <span>{msg.senderRole === 'admin' ? 'Quản trị viên' : 'Giáo viên'}</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-slate-200/80 text-slate-600">
                        <GraduationCap className="w-3 h-3" />
                        <span>Học sinh</span>
                      </span>
                    )}

                    <span className="text-slate-400">
                      {formatMessageTime(msg.createdAt)}
                    </span>
                  </div>

                  {/* Bubble + Teacher Moderation Actions */}
                  <div
                    className={`flex items-center gap-1.5 ${
                      isOwn ? 'flex-row-reverse' : 'flex-row'
                    }`}
                  >
                    <div
                      className={`px-4 py-2.5 rounded-2xl text-xs sm:text-sm whitespace-pre-wrap break-words leading-relaxed shadow-xs ${
                        isFailed
                          ? 'bg-rose-50 text-rose-900 border border-rose-300'
                          : isOwn
                          ? 'bg-blue-600 text-white rounded-tr-xs'
                          : isTeacherSender
                          ? 'bg-amber-50/90 text-slate-900 border border-amber-200 rounded-tl-xs'
                          : 'bg-white text-slate-800 border border-slate-200/90 rounded-tl-xs'
                      }`}
                    >
                      {msg.content}
                    </div>

                    {/* Teacher / Admin Delete Inappropriate Message Button */}
                    {accessCheck.canModerate && !isFailed && (
                      <button
                        type="button"
                        onClick={() => setDeletingMessage(msg)}
                        title="Xóa tin nhắn này (Quyền Giáo viên)"
                        className="opacity-70 sm:opacity-0 group-hover:opacity-100 p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Failed Message Delivery State + Retry Button */}
                  {isFailed && (
                    <div className="mt-1.5 flex items-center gap-2 text-[11px] text-rose-600 font-semibold">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>Gửi thất bại</span>
                      <button
                        type="button"
                        onClick={() => handleSendMessage(msg)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-600 hover:bg-rose-700 text-white font-bold cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Thử gửi lại</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setFailedMessages(prev => prev.filter(m => m.id !== msg.id))
                        }
                        className="text-slate-400 hover:text-slate-600 px-1"
                      >
                        Hủy
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Unread / New Message Floating Indicator when scrolled up */}
      {unreadCount > 0 && !isNearBottom && (
        <div className="px-4 py-1.5 bg-blue-600 text-white text-xs font-bold flex items-center justify-between cursor-pointer shrink-0"
          onClick={() => scrollToBottom('smooth')}
        >
          <span>Có {unreadCount} tin nhắn mới trong lớp học</span>
          <span className="inline-flex items-center gap-1 underline">
            <span>Cuộn xuống xem ngay</span>
            <ArrowDown className="w-3.5 h-3.5" />
          </span>
        </div>
      )}

      {/* Composer Footer */}
      <div className={compact ? 'p-2.5 bg-white border-t border-slate-200 shrink-0' : 'p-3.5 bg-white border-t border-slate-200 shrink-0'}>
        <div className="flex items-end gap-2">
          <div className="flex-1 relative">
            <textarea
              rows={compact ? 1 : 2}
              value={inputText}
              onChange={e => {
                setInputText(e.target.value);
                onDraftChange?.(classRoom.id, e.target.value);
              }}
              onKeyDown={handleKeyDown}
              placeholder={
                compact
                  ? `Nhắn tin tới ${classRoom.name}... (Enter để gửi)`
                  : `Nhập tin nhắn tới lớp ${classRoom.name}... (Nhấn Enter để gửi, Shift + Enter để xuống dòng)`
              }
              maxLength={2000}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none text-xs sm:text-sm resize-none"
            />
            {!compact && (
              <span className="absolute right-2.5 bottom-2 text-[10px] text-slate-400 font-mono">
                {inputText.length}/2000
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={!inputText.trim() || isSending}
            onClick={() => handleSendMessage()}
            className={`${
              compact ? 'px-3 py-2.5' : 'px-4 py-3'
            } rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition cursor-pointer shrink-0`}
            title="Gửi tin nhắn (Enter)"
          >
            {isSending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
            {!compact && <span className="hidden sm:inline">Gửi tin nhắn</span>}
          </button>
        </div>
        <div className="flex items-center justify-between text-[10px] text-slate-400 mt-1 px-0.5">
          <span>
            <strong className="text-slate-600">Enter</strong> gửi •{' '}
            <strong className="text-slate-600">Shift+Enter</strong> xuống dòng
          </span>
          <span className="flex items-center gap-1 text-emerald-600 font-medium">
            <CheckCircle2 className="w-3 h-3" />
            <span>Trực tuyến</span>
          </span>
        </div>
      </div>

      {/* Teacher Delete Message Confirmation Modal */}
      {deletingMessage && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-100 animate-fadeIn">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-3 text-rose-600">
                <div className="w-10 h-10 rounded-full bg-rose-100 flex items-center justify-center shrink-0">
                  <Trash2 className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-slate-900">
                  Xác nhận xóa tin nhắn
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDeletingMessage(null)}
                className="p-1 text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed mb-3">
              Bạn có chắc chắn muốn xóa tin nhắn của{' '}
              <strong>{deletingMessage.senderName}</strong> khỏi cuộc trò chuyện lớp{' '}
              <strong>{classRoom.name}</strong>?
            </p>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 italic mb-5 line-clamp-3">
              &ldquo;{deletingMessage.content}&rdquo;
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setDeletingMessage(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmDeleteMessage}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                {isDeleting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Đang xóa...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Xóa vĩnh viễn</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
