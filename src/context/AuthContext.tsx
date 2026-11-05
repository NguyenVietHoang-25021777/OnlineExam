import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  User as FirebaseUser,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  onAuthStateChanged
} from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { auth, db } from '../firebase/config';
import { UserProfile, UserRole } from '../types';

interface AuthContextType {
  currentUser: FirebaseUser | null;
  profile: UserProfile | null;
  effectiveRole: UserRole;
  isAdmin: boolean;
  isTeacher: boolean;
  isStudent: boolean;
  isTeacherPendingApproval: boolean;
  loading: boolean;
  isSimulatingStudent: boolean;
  setIsSimulatingStudent: (simulating: boolean) => void;
  loginWithGoogle: (requestedRole?: 'student' | 'teacher') => Promise<void>;
  loginWithEmail: (email: string, pass: string) => Promise<void>;
  registerUserAccount: (email: string, pass: string, name: string, requestedRole: 'student' | 'teacher') => Promise<void>;
  registerStudentAccount: (email: string, pass: string, name: string) => Promise<void>;
  logout: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  getIdToken: () => Promise<string | null>;
  applyForTeacherRole: (details: { schoolName?: string; subjectSpecialty?: string; phone?: string; bio?: string }) => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const PRIMARY_TEACHER_EMAIL = 'nguyenviethoang474@gmail.com';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [isSimulatingStudent, setIsSimulatingStudent] = useState(false);

  // Load user profile from Firestore or initialize with safe defaults
  const loadOrCreateProfile = async (user: FirebaseUser, requestedRole?: 'student' | 'teacher') => {
    try {
      const isDesignatedMaster = user.email?.toLowerCase() === PRIMARY_TEACHER_EMAIL.toLowerCase();

      // 1. Check if user is in /admins collection
      const adminSnap = await getDoc(doc(db, 'admins', user.uid)).catch(() => null);
      const isRegisteredAdmin = (adminSnap && adminSnap.exists()) || isDesignatedMaster;

      // 2. Check if user is in /teachers collection
      const teacherSnap = await getDoc(doc(db, 'teachers', user.uid)).catch(() => null);
      const isApprovedTeacher = teacherSnap && teacherSnap.exists();

      const userRef = doc(db, 'users', user.uid);
      const snap = await getDoc(userRef).catch(() => null);

      if (snap && snap.exists()) {
        const data = snap.data() as UserProfile;
        let finalRole: UserRole = data.role;
        let approvalStatus = data.teacherApprovalStatus || 'none';

        if (isRegisteredAdmin) {
          finalRole = 'admin';
          approvalStatus = 'approved';
          // Ensure /admins doc exists for master
          if (isDesignatedMaster && (!adminSnap || !adminSnap.exists())) {
            await setDoc(doc(db, 'admins', user.uid), {
              uid: user.uid,
              email: user.email || PRIMARY_TEACHER_EMAIL,
              displayName: user.displayName || 'Quản trị viên Hệ thống',
              createdAt: new Date().toISOString(),
              grantedBy: 'system_bootstrap'
            }).catch(() => null);
          }
        } else if (isApprovedTeacher) {
          finalRole = 'teacher';
          approvalStatus = 'approved';
        }

        const syncedProfile: UserProfile = {
          ...data,
          role: finalRole,
          teacherApprovalStatus: approvalStatus,
          displayName: user.displayName || data.displayName || 'Người dùng SmartExam',
          email: user.email || data.email || ''
        };

        // Sync back if role was promoted
        if (syncedProfile.role !== data.role || syncedProfile.teacherApprovalStatus !== data.teacherApprovalStatus) {
          await setDoc(userRef, syncedProfile, { merge: true }).catch(() => null);
        }

        setProfile(syncedProfile);
        return syncedProfile;
      } else {
        // Safe Default Role Assignment
        // Newly registered users ALWAYS receive role: 'student' unless designated master
        let roleToAssign: UserRole = 'student';
        let approvalStatus: 'none' | 'pending' | 'approved' = 'none';
        let accountStatus: 'active' | 'pending' = 'active';

        if (isRegisteredAdmin) {
          roleToAssign = 'admin';
          approvalStatus = 'approved';
          accountStatus = 'active';

          // Record in /admins collection
          await setDoc(doc(db, 'admins', user.uid), {
            uid: user.uid,
            email: user.email || PRIMARY_TEACHER_EMAIL,
            displayName: user.displayName || 'Thầy Nguyễn Việt Hoàng (Quản trị viên)',
            createdAt: new Date().toISOString(),
            grantedBy: 'system_bootstrap'
          }).catch(() => null);
        } else if (requestedRole === 'teacher') {
          roleToAssign = 'student';
          approvalStatus = 'pending';
          accountStatus = 'active';
        }

        const newProfile: UserProfile = {
          uid: user.uid,
          email: user.email || '',
          displayName: user.displayName || (roleToAssign === 'admin' ? 'Thầy Nguyễn Việt Hoàng (Quản trị viên)' : (requestedRole === 'teacher' ? 'Giáo viên (Chờ duyệt)' : 'Học sinh SmartExam')),
          role: roleToAssign,
          requestedRole: requestedRole || (isRegisteredAdmin ? 'admin' : 'student'),
          teacherApprovalStatus: approvalStatus,
          status: accountStatus,
          photoURL: user.photoURL || undefined,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };

        await setDoc(userRef, newProfile).catch((e) => console.warn('Could not write user profile:', e));
        setProfile(newProfile);
        return newProfile;
      }
    } catch (err) {
      console.warn('Could not sync user profile in Firestore:', err);
      const isDesignatedMaster = user.email?.toLowerCase() === PRIMARY_TEACHER_EMAIL.toLowerCase();
      const fallback: UserProfile = {
        uid: user.uid,
        email: user.email || '',
        displayName: user.displayName || (isDesignatedMaster ? 'Thầy Nguyễn Việt Hoàng (Quản trị viên)' : 'Người dùng SmartExam'),
        role: isDesignatedMaster ? 'admin' : 'student',
        status: 'active',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      setProfile(fallback);
      return fallback;
    }
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      if (user) {
        await loadOrCreateProfile(user);
      } else {
        setProfile(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const loginWithGoogle = async (requestedRole?: 'student' | 'teacher') => {
    setLoading(true);
    try {
      const provider = new GoogleAuthProvider();
      const result = await signInWithPopup(auth, provider);
      await loadOrCreateProfile(result.user, requestedRole);
    } finally {
      setLoading(false);
    }
  };

  const loginWithEmail = async (email: string, pass: string) => {
    setLoading(true);
    try {
      const res = await signInWithEmailAndPassword(auth, email, pass);
      await loadOrCreateProfile(res.user);
    } finally {
      setLoading(false);
    }
  };

  // Multi-user registration with role specification and privilege escalation prevention
  const registerUserAccount = async (
    email: string,
    pass: string,
    name: string,
    requestedRole: 'student' | 'teacher'
  ) => {
    setLoading(true);
    try {
      const res = await createUserWithEmailAndPassword(auth, email, pass);
      await loadOrCreateProfile(res.user, requestedRole);
    } finally {
      setLoading(false);
    }
  };

  // Backward compatibility alias for registerStudentAccount
  const registerStudentAccount = async (email: string, pass: string, name: string) => {
    return registerUserAccount(email, pass, name, 'student');
  };

  const logout = async () => {
    try {
      await signOut(auth);
    } catch {
      // ignore
    }
    setCurrentUser(null);
    setProfile(null);
    setIsSimulatingStudent(false);
  };

  const resetPassword = async (email: string) => {
    await sendPasswordResetEmail(auth, email);
  };

  const getIdToken = async (): Promise<string | null> => {
    if (currentUser) {
      return await currentUser.getIdToken();
    }
    return null;
  };

  const refreshProfile = async () => {
    if (currentUser) {
      await loadOrCreateProfile(currentUser);
    }
  };

  const applyForTeacherRole = async (details: { schoolName?: string; subjectSpecialty?: string; phone?: string; bio?: string }) => {
    if (!currentUser) throw new Error('Vui lòng đăng nhập để gửi đơn xét duyệt giáo viên');
    const token = await currentUser.getIdToken();
    const res = await fetch('/api/teachers/apply', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify(details)
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Gửi yêu cầu xét duyệt thất bại');
    }
    await refreshProfile();
  };

  // Effective role determination
  const isAdmin = profile?.role === 'admin';
  const isTeacher = profile?.role === 'teacher';
  const isStudent = profile?.role === 'student' || (!isAdmin && !isTeacher);
  const isTeacherPendingApproval = profile?.requestedRole === 'teacher' && profile?.teacherApprovalStatus === 'pending';

  const effectiveRole: UserRole = isAdmin
    ? (isSimulatingStudent ? 'student' : 'admin')
    : isTeacher
    ? (isSimulatingStudent ? 'student' : 'teacher')
    : 'student';

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        profile,
        effectiveRole,
        isAdmin,
        isTeacher,
        isStudent,
        isTeacherPendingApproval,
        loading,
        isSimulatingStudent,
        setIsSimulatingStudent,
        loginWithGoogle,
        loginWithEmail,
        registerUserAccount,
        registerStudentAccount,
        logout,
        resetPassword,
        getIdToken,
        applyForTeacherRole,
        refreshProfile
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
