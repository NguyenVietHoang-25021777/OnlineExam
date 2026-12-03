import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  Users,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Lock,
  Sparkles,
  Database,
  Search,
  Filter,
  RefreshCw,
  HardDrive,
  Clock,
  UserCheck,
  UserX,
  FileText
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { doc, setDoc, updateDoc, deleteDoc } from 'firebase/firestore';
import { db } from '../../firebase/config';
import { parseApiJson } from '../../utils/api';

interface UserRecord {
  uid: string;
  email: string;
  displayName: string;
  role: 'admin' | 'teacher' | 'student';
  requestedRole?: 'admin' | 'teacher' | 'student';
  teacherApprovalStatus?: 'none' | 'pending' | 'approved' | 'rejected' | 'revoked';
  status: 'active' | 'suspended' | 'inactive';
  updatedAt?: string;
}

interface AdminStats {
  totalAdmins: number;
  totalApprovedTeachers: number;
  pendingTeacherRequests: number;
  totalUploadedFiles: number;
  storageUsedMB: number;
  storageLimitMB: number;
  aiDailyLimitPerTeacher: number;
  systemStatus: string;
  bootstrapLocked: boolean;
}

export const AdminDashboard: React.FC = () => {
  const { getIdToken, profile, refreshProfile } = useAuth();
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [reconciling, setReconciling] = useState(false);
  const [activeTab, setActiveTab] = useState<'approvals' | 'users' | 'quotas'>('approvals');
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [processingUid, setProcessingUid] = useState<string | null>(null);
  const [actionSuccessMsg, setActionSuccessMsg] = useState('');
  const [actionErrorMsg, setActionErrorMsg] = useState('');
  const [bootstrapStatus, setBootstrapStatus] = useState<{ bootstrapLocked: boolean; bootstrappedAt: string | null } | null>(null);

  const showNotification = (msg: string, isError = false) => {
    if (isError) {
      setActionErrorMsg(msg);
      setTimeout(() => setActionErrorMsg(''), 4000);
    } else {
      setActionSuccessMsg(msg);
      setTimeout(() => setActionSuccessMsg(''), 4000);
    }
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const token = await getIdToken();
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      };

      // 1. Fetch bootstrap status (admin-authenticated)
      const bootRes = await fetch('/api/admin/check-bootstrap-status', { headers }).catch(() => null);
      if (bootRes) {
        const parsedBoot = await parseApiJson(bootRes);
        if (parsedBoot.ok && parsedBoot.data) {
          setBootstrapStatus(parsedBoot.data);
        }
      }

      // 2. Fetch stats
      const statsRes = await fetch('/api/admin/stats', { headers }).catch(() => null);
      if (statsRes) {
        const parsedStats = await parseApiJson(statsRes);
        if (parsedStats.ok && parsedStats.data) {
          setStats(parsedStats.data);
        }
      }

      // 3. Fetch users
      const usersRes = await fetch('/api/admin/users', { headers }).catch(() => null);
      if (usersRes) {
        const parsedUsers = await parseApiJson(usersRes);
        if (parsedUsers.ok && parsedUsers.data) {
          setUsers(parsedUsers.data.users || []);
        }
      }
    } catch (err: any) {
      console.error('Error loading admin dashboard data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleApproveTeacher = async (uid: string, email: string, displayName: string) => {
    setProcessingUid(uid);
    try {
      const token = await getIdToken();
      const res = await fetch(`/api/admin/teachers/${uid}/approve`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ email, displayName })
      });
      const parsed = await parseApiJson(res, 'Lỗi khi phê duyệt giáo viên.');
      if (!parsed.ok) throw new Error(parsed.error || 'Lỗi khi phê duyệt giáo viên.');

      // Directly sync to Firestore so Firestore Security Rules recognize the approved teacher immediately
      try {
        await setDoc(doc(db, 'teachers', uid), {
          uid,
          email: email || '',
          displayName: displayName || '',
          approvedAt: new Date().toISOString()
        });
        await updateDoc(doc(db, 'users', uid), {
          role: 'teacher',
          status: 'active',
          teacherApprovalStatus: 'approved',
          updatedAt: new Date().toISOString()
        });
      } catch (firestoreErr) {
        console.warn('Firestore teacher direct sync warning:', firestoreErr);
      }

      showNotification(`Đã phê duyệt quyền Giáo viên cho ${displayName || email}`);
      await loadData();
      await refreshProfile();
    } catch (err: any) {
      showNotification(err.message, true);
    } finally {
      setProcessingUid(null);
    }
  };

  const handleRevokeTeacher = async (uid: string) => {
    setProcessingUid(uid);
    try {
      const token = await getIdToken();
      const res = await fetch(`/api/admin/teachers/${uid}/revoke`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        }
      });
      const parsed = await parseApiJson(res, 'Lỗi khi thu hồi quyền.');
      if (!parsed.ok) throw new Error(parsed.error || 'Lỗi khi thu hồi quyền.');

      // Remove from Firestore /teachers and downgrade role in /users
      try {
        await deleteDoc(doc(db, 'teachers', uid));
        await updateDoc(doc(db, 'users', uid), {
          role: 'student',
          teacherApprovalStatus: 'revoked',
          updatedAt: new Date().toISOString()
        });
      } catch (firestoreErr) {
        console.warn('Firestore teacher revoke sync warning:', firestoreErr);
      }

      showNotification(`Đã thu hồi quyền Giáo viên`);
      await loadData();
    } catch (err: any) {
      showNotification(err.message, true);
    } finally {
      setProcessingUid(null);
    }
  };

  const handleRejectTeacher = async (uid: string) => {
    setProcessingUid(uid);
    try {
      const token = await getIdToken();
      const res = await fetch(`/api/admin/teachers/${uid}/reject`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        }
      });
      const parsed = await parseApiJson(res, 'Lỗi khi từ chối yêu cầu.');
      if (!parsed.ok) throw new Error(parsed.error || 'Lỗi khi từ chối yêu cầu.');

      try {
        await deleteDoc(doc(db, 'teachers', uid)).catch(() => null);
        await updateDoc(doc(db, 'users', uid), {
          role: 'student',
          teacherApprovalStatus: 'rejected',
          updatedAt: new Date().toISOString()
        }).catch(() => null);
      } catch (firestoreErr) {
        console.warn('Firestore reject sync warning:', firestoreErr);
      }

      showNotification('Đã từ chối yêu cầu xét duyệt Giáo viên');
      await loadData();
    } catch (err: any) {
      showNotification(err.message, true);
    } finally {
      setProcessingUid(null);
    }
  };

  const handleToggleStatus = async (uid: string, currentStatus: string) => {
    setProcessingUid(uid);
    const newStatus = currentStatus === 'suspended' ? 'active' : 'suspended';
    try {
      const token = await getIdToken();
      const res = await fetch(`/api/admin/users/${uid}/status`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ status: newStatus })
      });
      const parsed = await parseApiJson(res, 'Lỗi khi cập nhật trạng thái.');
      if (!parsed.ok) throw new Error(parsed.error || 'Lỗi khi cập nhật trạng thái.');

      showNotification(`Đã chuyển trạng thái tài khoản thành: ${newStatus === 'active' ? 'Hoạt động' : 'Đã khóa'}`);
      await loadData();
    } catch (err: any) {
      showNotification(err.message, true);
    } finally {
      setProcessingUid(null);
    }
  };

  const handleOneTimeAdminBootstrap = async () => {
    try {
      const token = await getIdToken();
      if (!profile?.uid || !profile?.email) {
        throw new Error('Không tìm thấy thông tin tài khoản quản trị viên đang đăng nhập.');
      }
      const res = await fetch('/api/admin/setup-initial-admin', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          adminUid: profile.uid,
          adminEmail: profile.email
        })
      });
      const parsed = await parseApiJson(res, 'Không thể thiết lập Admin ban đầu.');
      if (!parsed.ok) throw new Error(parsed.error || 'Không thể thiết lập Admin ban đầu.');

      showNotification('Đã hoàn tất thiết lập Quản trị viên ban đầu và khóa an toàn vĩnh viễn!');
      await loadData();
    } catch (err: any) {
      showNotification(err.message, true);
    }
  };

  const handleReconcileTeachers = async () => {
    setReconciling(true);
    try {
      const token = await getIdToken();
      const res = await fetch('/api/admin/reconcile-teachers', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        }
      });
      const parsed = await parseApiJson<{ reconciledCount?: number }>(res, 'Lỗi đối soát quyền giáo viên.');
      if (!parsed.ok) throw new Error(parsed.error || 'Lỗi đối soát quyền giáo viên.');

      showNotification(`Đối soát hoàn tất! Đã đồng bộ ${parsed.data?.reconciledCount || 0} giáo viên vào cơ sở dữ liệu.`);
      await loadData();
      await refreshProfile();
    } catch (err: any) {
      showNotification(err.message, true);
    } finally {
      setReconciling(false);
    }
  };

  const pendingApprovals = users.filter(
    u =>
      u.role !== 'admin' &&
      u.role !== 'teacher' &&
      (u.teacherApprovalStatus === 'pending' ||
        (u.requestedRole === 'teacher' &&
          (!u.teacherApprovalStatus || u.teacherApprovalStatus === 'none')))
  );

  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, roleFilter]);

  const filteredUsers = users.filter(u => {
    const matchesSearch =
      (u.displayName || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (u.email || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (u.uid || '').toLowerCase().includes(searchQuery.toLowerCase());
    const matchesRole = roleFilter === 'all' || u.role === roleFilter;
    return matchesSearch && matchesRole;
  });

  const totalPages = Math.ceil(filteredUsers.length / pageSize) || 1;
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const paginatedUsers = filteredUsers.slice((safeCurrentPage - 1) * pageSize, safeCurrentPage * pageSize);

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Top Banner & Header */}
      <div className="bg-gradient-to-r from-purple-800 via-indigo-900 to-slate-900 rounded-2xl p-6 text-white shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center space-x-3.5">
            <div className="w-12 h-12 rounded-xl bg-purple-500/20 border border-purple-400/30 flex items-center justify-center text-purple-200">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h1 className="text-xl font-bold tracking-tight">SmartExam BQT & Quản Trị Hệ Thống</h1>
                <span className="px-2 py-0.5 rounded-full bg-purple-500/30 border border-purple-400/30 text-purple-200 text-[10px] font-bold uppercase">
                  Admin Master
                </span>
              </div>
              <p className="text-xs text-purple-200 mt-1">
                Phê duyệt giáo viên, bảo vệ phân quyền (RBAC), kiểm soát dung lượng và hạn mức AI.
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={loadData}
              disabled={loading}
              className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold text-white flex items-center space-x-1.5 transition-colors border border-white/10"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Làm mới</span>
            </button>
          </div>
        </div>

        {/* Bootstrap Security Status */}
        <div className="mt-5 pt-4 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-center space-x-2">
            <Lock className="w-4 h-4 text-emerald-400" />
            <span>
              Trạng thái khởi tạo Admin ban đầu: {bootstrapStatus?.bootstrapLocked ? (
                <strong className="text-emerald-300">ĐÃ KHÓA AN TOÀN VĨNH VIỄN (Chống leo thang đặc quyền)</strong>
              ) : (
                <strong className="text-amber-300">Chưa khóa (Khuyên dùng: kích hoạt khóa ngay)</strong>
              )}
            </span>
          </div>
          {!bootstrapStatus?.bootstrapLocked && (
            <button
              onClick={handleOneTimeAdminBootstrap}
              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs shadow-xs transition-colors"
            >
              Khóa An Toàn Admin Ban Đầu Ngay
            </button>
          )}
        </div>
      </div>

      {/* Notifications */}
      {actionSuccessMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center space-x-2 shadow-xs">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{actionSuccessMsg}</span>
        </div>
      )}

      {actionErrorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center space-x-2 shadow-xs">
          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{actionErrorMsg}</span>
        </div>
      )}

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Hồ sơ chờ duyệt</span>
            <UserCheck className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900">{stats?.pendingTeacherRequests ?? pendingApprovals.length}</div>
          <p className="text-[11px] text-amber-700 mt-1 font-medium">Yêu cầu đăng ký Giáo viên mới</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Giáo viên hợp lệ</span>
            <Users className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900">{stats?.totalApprovedTeachers ?? 0}</div>
          <p className="text-[11px] text-slate-500 mt-1">Được cấp quyền quản lý lớp & đề</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Lưu trữ Supabase</span>
            <HardDrive className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900">{stats?.storageUsedMB || 0} / {stats?.storageLimitMB || 1024} MB</div>
          <p className="text-[11px] text-emerald-600 mt-1 font-medium">{stats?.totalUploadedFiles || 0} tệp tin an toàn</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Hạn mức AI Gemini</span>
            <Sparkles className="w-4 h-4 text-purple-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900">{stats?.aiDailyLimitPerTeacher || 20} lượt / ngày</div>
          <p className="text-[11px] text-purple-600 mt-1 font-medium">Tránh cạn quota API</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 space-x-4">
        <button
          onClick={() => setActiveTab('approvals')}
          className={`py-3 px-2 text-xs font-bold border-b-2 transition-colors flex items-center space-x-1.5 ${
            activeTab === 'approvals'
              ? 'border-purple-600 text-purple-700'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <span>Xét duyệt Giáo viên</span>
          {pendingApprovals.length > 0 && (
            <span className="px-1.5 py-0.2 rounded-full bg-amber-500 text-white text-[10px]">
              {pendingApprovals.length}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('users')}
          className={`py-3 px-2 text-xs font-bold border-b-2 transition-colors ${
            activeTab === 'users'
              ? 'border-purple-600 text-purple-700'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Danh sách Người dùng ({users.length})
        </button>

        <button
          onClick={() => setActiveTab('quotas')}
          className={`py-3 px-2 text-xs font-bold border-b-2 transition-colors ${
            activeTab === 'quotas'
              ? 'border-purple-600 text-purple-700'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Chính sách An ninh & Hạn mức
        </button>
      </div>

      {/* TAB 1: PENDING TEACHER APPROVALS */}
      {activeTab === 'approvals' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-800">Danh sách đăng ký Giáo viên chờ xét duyệt</h2>
              <p className="text-xs text-slate-500">
                Chỉ sau khi được Quản trị viên duyệt, tài khoản mới có quyền tạo đề thi, quản lý lớp và dùng AI.
              </p>
            </div>
            <button
              onClick={handleReconcileTeachers}
              disabled={reconciling || loading}
              className="px-3 py-1.5 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 text-xs font-semibold flex items-center space-x-1.5 transition-colors shadow-xs disabled:opacity-50 self-start sm:self-auto"
              title="Đồng bộ lại toàn bộ quyền Giáo viên từ hệ thống vào Firestore"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${reconciling ? 'animate-spin' : ''}`} />
              <span>{reconciling ? 'Đang đối soát...' : 'Đối soát & Đồng bộ quyền Giáo viên'}</span>
            </button>
          </div>

          {pendingApprovals.length === 0 ? (
            <div className="p-12 text-center text-slate-500">
              <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-2 opacity-80" />
              <p className="text-sm font-semibold text-slate-700">Không có hồ sơ nào đang chờ duyệt</p>
              <p className="text-xs text-slate-400 mt-0.5">Tất cả yêu cầu đăng ký đã được xử lý.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100 text-slate-700 font-semibold uppercase tracking-wider text-[11px] border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">Giáo viên</th>
                    <th className="py-3 px-4">Email & UID</th>
                    <th className="py-3 px-4">Trạng thái hiện tại</th>
                    <th className="py-3 px-4">Thời gian</th>
                    <th className="py-3 px-4 text-right">Hành động</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pendingApprovals.map(u => (
                    <tr key={u.uid} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-4 font-semibold text-slate-900">{u.displayName}</td>
                      <td className="py-3.5 px-4 text-slate-600">
                        <div>{u.email}</div>
                        <div className="text-[10px] text-slate-400 font-mono mt-0.5">{u.uid}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                          Chờ Quản trị duyệt
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-slate-500">
                        {u.updatedAt && !Number.isNaN(new Date(u.updatedAt).getTime())
                          ? new Date(u.updatedAt).toLocaleString('vi-VN')
                          : '—'}
                      </td>
                      <td className="py-3.5 px-4 text-right space-x-2">
                        <button
                          onClick={() => handleApproveTeacher(u.uid, u.email, u.displayName)}
                          disabled={processingUid === u.uid}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs transition-colors inline-flex items-center space-x-1 shadow-xs disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Phê duyệt</span>
                        </button>
                        <button
                          onClick={() => handleRejectTeacher(u.uid)}
                          disabled={processingUid === u.uid}
                          className="px-3 py-1.5 rounded-lg bg-slate-200 hover:bg-rose-100 hover:text-rose-700 text-slate-700 font-semibold text-xs transition-colors inline-flex items-center space-x-1 disabled:opacity-50"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Từ chối</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: USER MANAGEMENT */}
      {activeTab === 'users' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          {/* Filter Bar */}
          <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row gap-3 items-center justify-between">
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
              <input
                type="text"
                placeholder="Tìm theo tên, email, UID..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-purple-500 focus:outline-hidden"
              />
            </div>

            <div className="flex items-center space-x-2 w-full sm:w-auto">
              <Filter className="w-4 h-4 text-slate-400" />
              <select
                value={roleFilter}
                onChange={e => setRoleFilter(e.target.value)}
                className="text-xs border border-slate-300 rounded-xl px-3 py-2 bg-white focus:outline-hidden"
              >
                <option value="all">Tất cả vai trò</option>
                <option value="admin">Quản trị viên (Admin)</option>
                <option value="teacher">Giáo viên (Teacher)</option>
                <option value="student">Học sinh (Student)</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 text-slate-700 font-semibold uppercase tracking-wider text-[11px] border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Họ và tên</th>
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 px-4">Vai trò</th>
                  <th className="py-3 px-4">Trạng thái</th>
                  <th className="py-3 px-4 text-right">Quản trị</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500">
                      Không tìm thấy tài khoản phù hợp với điều kiện tìm kiếm.
                    </td>
                  </tr>
                ) : (
                  paginatedUsers.map(u => (
                    <tr key={u.uid} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4 font-semibold text-slate-900">{u.displayName}</td>
                      <td className="py-3 px-4 text-slate-600 font-mono text-[11px]">{u.email}</td>
                      <td className="py-3 px-4">
                        {u.role === 'admin' ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-purple-800">
                            Admin
                          </span>
                        ) : u.role === 'teacher' ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800">
                            Giáo viên
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                            Học sinh
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        {u.status === 'suspended' ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800">
                            Đã khóa
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                            Hoạt động
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right space-x-2">
                        {u.role !== 'admin' && (
                          <button
                            onClick={() => handleToggleStatus(u.uid, u.status)}
                            disabled={processingUid === u.uid}
                            className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                              u.status === 'suspended'
                                ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                            }`}
                          >
                            {u.status === 'suspended' ? 'Mở khóa' : 'Khóa'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Controls */}
          {filteredUsers.length > pageSize && (
            <div className="p-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
              <div>
                Hiển thị <strong>{Math.min(filteredUsers.length, (safeCurrentPage - 1) * pageSize + 1)}</strong> - <strong>{Math.min(filteredUsers.length, safeCurrentPage * pageSize)}</strong> trên tổng số <strong>{filteredUsers.length}</strong> người dùng
              </div>
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                  disabled={safeCurrentPage <= 1}
                  className="px-3 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-white text-xs font-semibold transition-colors"
                >
                  Trang trước
                </button>
                <span className="font-semibold text-slate-800">
                  {safeCurrentPage} / {totalPages}
                </span>
                <button
                  onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                  disabled={safeCurrentPage >= totalPages}
                  className="px-3 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-white text-xs font-semibold transition-colors"
                >
                  Trang sau
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: QUOTAS & POLICIES */}
      {activeTab === 'quotas' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
            <div className="flex items-center space-x-2 text-purple-700 font-bold mb-3">
              <Sparkles className="w-5 h-5" />
              <h3>Chính Sách Hạn Mức Gemini AI</h3>
            </div>
            <ul className="space-y-3 text-xs text-slate-600">
              <li className="flex items-start space-x-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                <span><strong>Hạn mức trích xuất:</strong> 20 lượt trích xuất tài liệu / giáo viên / ngày.</span>
              </li>
              <li className="flex items-start space-x-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                <span><strong>Giới hạn dung lượng:</strong> Tối đa 25MB cho mỗi tệp PDF/Word/Excel.</span>
              </li>
              <li className="flex items-start space-x-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                <span><strong>Bảo vệ thời gian chờ:</strong> 10 giây timeout tự động chuyển đổi mô hình dự phòng.</span>
              </li>
              <li className="flex items-start space-x-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                <span><strong>Phòng ngừa lạm dụng:</strong> Tối đa 15 yêu cầu trong 10 phút từ một địa chỉ IP.</span>
              </li>
            </ul>
          </div>

          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
            <div className="flex items-center space-x-2 text-blue-700 font-bold mb-3">
              <Lock className="w-5 h-5" />
              <h3>Bảo Vệ Đa Người Dùng & Cách Ly Dữ Liệu</h3>
            </div>
            <ul className="space-y-3 text-xs text-slate-600">
              <li className="flex items-start space-x-2">
                <CheckCircle2 className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />
                <span><strong>Quy tắc Firestore ABAC:</strong> Ngăn chặn hoàn toàn việc người dùng tự nâng quyền.</span>
              </li>
              <li className="flex items-start space-x-2">
                <CheckCircle2 className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />
                <span><strong>Bảo mật đáp án:</strong> Học sinh không thể đọc ngân hàng đáp án trước khi hoàn thành bài thi.</span>
              </li>
              <li className="flex items-start space-x-2">
                <CheckCircle2 className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />
                <span><strong>Kho lưu trữ Supabase Storage riêng tư:</strong> Tải lên/tải xuống qua Signed URL có thời hạn.</span>
              </li>
              <li className="flex items-start space-x-2">
                <CheckCircle2 className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />
                <span><strong>Độc lập giữa các giáo viên:</strong> Giáo viên A không có quyền truy cập dữ liệu của Giáo viên B.</span>
              </li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
};
