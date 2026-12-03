import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import {
  User as FirebaseUser,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  onAuthStateChanged,
  updateProfile
} from 'firebase/auth';
import { doc, getDoc, setDoc, updateDoc, onSnapshot } from 'firebase/firestore';
import { auth, db } from '../firebase/config';
import { UserProfile, UserRole } from '../types';
import { parseApiJson } from '../utils/api';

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
  getIdToken: (forceRefresh?: boolean) => Promise<string | null>;
  applyForTeacherRole: (details: { schoolName?: string; subjectSpecialty?: string; phone?: string; bio?: string }) => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [isSimulatingStudent, setIsSimulatingStudent] = useState(false);
  const authSeqRef = useRef<number>(0);
  const isMountedRef = useRef<boolean>(true);

  // Load user profile from Firestore or initialize with safe defaults
  const loadOrCreateProfile = async (
    user: FirebaseUser,
    requestedRole?: 'student' | 'teacher',
    forceTokenRefresh?: boolean,
    explicitName?: string
  ) => {
    try {
      if (forceTokenRefresh) {
        await user.getIdToken(true).catch(() => null);
      }
      const token = await user.getIdToken().catch(() => null);

      // Consult backend authoritative state
      let serverRoleInfo: { role?: UserRole; teacherApprovalStatus?: string; isAdmin?: boolean; isTeacher?: boolean } | null = null;
      if (token) {
        try {
          const meRes = await fetch('/api/auth/me', {
            headers: { Authorization: `Bearer ${token}` }
          });
          const parsedMe = await parseApiJson(meRes, 'Không thể xác thực tài khoản');
          if (parsedMe.ok && parsedMe.data) {
            serverRoleInfo = parsedMe.data;
          }
        } catch (e) {
          console.warn('Could not reach /api/auth/me:', e);
        }
      }

      // 1. Check if user is in /admins collection (authoritative RBAC)
      const adminSnap = await getDoc(doc(db, 'admins', user.uid)).catch(() => null);
      const isRegisteredAdmin = Boolean((adminSnap && adminSnap.exists()) || serverRoleInfo?.isAdmin);

      // 2. Check if user is in /teachers collection
      const teacherSnap = await getDoc(doc(db, 'teachers', user.uid)).catch(() => null);
      const isApprovedTeacher = Boolean((teacherSnap && teacherSnap.exists()) || serverRoleInfo?.isTeacher || serverRoleInfo?.teacherApprovalStatus === 'approved');

      const userRef = doc(db, 'users', user.uid);
      const snap = await getDoc(userRef).catch(() => null);

      if (snap && snap.exists()) {
        const data = snap.data() as UserProfile;
        let finalRole: UserRole = data.role;
        let approvalStatus = data.teacherApprovalStatus || 'none';
        let nextRequestedRole = data.requestedRole;

        if (isRegisteredAdmin) {
          finalRole = 'admin';
          approvalStatus = 'approved';
        } else if (isApprovedTeacher || data.teacherApprovalStatus === 'approved' || data.role === 'teacher') {
          finalRole = 'teacher';
          approvalStatus = 'approved';
        } else if (requestedRole === 'teacher' && approvalStatus === 'none') {
          // Handle race where onAuthStateChanged created the user doc before register/login passed requestedRole='teacher'
          finalRole = 'student';
          nextRequestedRole = 'teacher';
          approvalStatus = 'pending';
        }

        // Canonical display name determination:
        // Priority: explicitName -> user.displayName -> data.displayName (if not generic) -> email prefix
        const isGenericName = (name?: string) =>
          !name || name === 'Người dùng SmartExam' || name === 'Học sinh SmartExam' || name === 'SmartExam User';

        let resolvedName = explicitName || user.displayName;
        if (!resolvedName && !isGenericName(data.displayName)) {
          resolvedName = data.displayName;
        }
        if (!resolvedName) {
          resolvedName = user.email ? user.email.split('@')[0] : 'Người dùng SmartExam';
        }

        const syncedProfile: UserProfile = {
          ...data,
          uid: data.uid || user.uid,
          role: finalRole,
          ...(nextRequestedRole ? { requestedRole: nextRequestedRole } : {}),
          teacherApprovalStatus: approvalStatus as any,
          displayName: resolvedName,
          email: user.email || data.email || ''
        };

        // Sync back if role, teacher request status, or display name was improved/promoted
        if (
          syncedProfile.role !== data.role ||
          syncedProfile.teacherApprovalStatus !== data.teacherApprovalStatus ||
          syncedProfile.requestedRole !== data.requestedRole ||
          syncedProfile.displayName !== data.displayName
        ) {
          await setDoc(userRef, syncedProfile, { merge: true }).catch(() => null);
        }

        if (requestedRole === 'teacher' && approvalStatus === 'pending' && data.teacherApprovalStatus !== 'pending') {
          const appRef = doc(db, 'teacher_applications', user.uid);
          await setDoc(
            appRef,
            {
              id: user.uid,
              userId: user.uid,
              userEmail: user.email || '',
              userName: resolvedName,
              status: 'pending',
              schoolName: '',
              subjectSpecialty: '',
              phone: '',
              bio: 'Đăng ký vai trò Giáo viên trực tiếp từ màn hình đăng ký',
              createdAt: new Date().toISOString()
            },
            { merge: true }
          ).catch((err) => console.warn('Could not auto-write teacher application document:', err));
        }

        // Also ensure student document in /students has the canonical name
        if (finalRole === 'student') {
          const stuRef = doc(db, 'students', user.uid);
          const stuSnap = await getDoc(stuRef).catch(() => null);
          if (stuSnap && stuSnap.exists()) {
            const stuData = stuSnap.data();
            if (isGenericName(stuData.fullName) && resolvedName && !isGenericName(resolvedName)) {
              await updateDoc(stuRef, { fullName: resolvedName, updatedAt: new Date().toISOString() }).catch(() => null);
            }
          } else {
            await setDoc(stuRef, {
              id: user.uid,
              userId: user.uid,
              teacherId: 'system',
              fullName: resolvedName,
              studentCode: `HS-${user.uid.substring(0, 6).toUpperCase()}`,
              email: user.email || '',
              classIds: [],
              status: 'active',
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString()
            }).catch(() => null);
          }
        }

        if (isMountedRef.current && auth.currentUser?.uid === user.uid) {
          setProfile(syncedProfile);
        }
        return syncedProfile;
      } else {
        // Safe Default Role Assignment
        let roleToAssign: UserRole = 'student';
        let approvalStatus: 'none' | 'pending' | 'approved' = 'none';
        let accountStatus: 'active' | 'pending' = 'active';

        if (isRegisteredAdmin) {
          roleToAssign = 'admin';
          approvalStatus = 'approved';
          accountStatus = 'active';
        } else if (isApprovedTeacher) {
          roleToAssign = 'teacher';
          approvalStatus = 'approved';
          accountStatus = 'active';
        } else if (requestedRole === 'teacher') {
          roleToAssign = 'student';
          approvalStatus = 'pending';
          accountStatus = 'active';
        }

        const canonicalName = explicitName || user.displayName || (user.email ? user.email.split('@')[0] : 'Thành viên mới');

        const newProfile: UserProfile = {
          uid: user.uid,
          email: user.email || '',
          displayName: canonicalName,
          role: roleToAssign,
          requestedRole: requestedRole || (isRegisteredAdmin ? 'admin' : (roleToAssign === 'teacher' ? 'teacher' : 'student')),
          teacherApprovalStatus: approvalStatus,
          status: accountStatus,
          photoURL: user.photoURL || undefined,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };

        await setDoc(userRef, newProfile).catch((e) => console.warn('Could not write user profile:', e));

        // Create student document for real student roster
        if (roleToAssign === 'student') {
          const stuRef = doc(db, 'students', user.uid);
          await setDoc(stuRef, {
            id: user.uid,
            userId: user.uid,
            teacherId: 'system',
            fullName: canonicalName,
            studentCode: `HS-${user.uid.substring(0, 6).toUpperCase()}`,
            email: user.email || '',
            classIds: [],
            status: 'active',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          }).catch(() => null);
        }

        // Auto-create teacher application document if requested teacher role
        if (requestedRole === 'teacher' && approvalStatus === 'pending') {
          const appRef = doc(db, 'teacher_applications', user.uid);
          await setDoc(appRef, {
            id: user.uid,
            userId: user.uid,
            userEmail: user.email || '',
            userName: canonicalName,
            status: 'pending',
            schoolName: '',
            subjectSpecialty: '',
            phone: '',
            bio: 'Đăng ký vai trò Giáo viên trực tiếp từ màn hình đăng ký',
            createdAt: new Date().toISOString()
          }).catch((err) => console.warn('Could not auto-write teacher application document:', err));
        }

        if (isMountedRef.current && auth.currentUser?.uid === user.uid) {
          setProfile(newProfile);
        }
        return newProfile;
      }
    } catch (err) {
      console.warn('Could not sync user profile in Firestore:', err);
      const fallbackName = explicitName || user.displayName || (user.email ? user.email.split('@')[0] : 'Người dùng SmartExam');
      const fallback: UserProfile = {
        uid: user.uid,
        email: user.email || '',
        displayName: fallbackName,
        role: 'student',
        status: 'active',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      if (isMountedRef.current && auth.currentUser?.uid === user.uid) {
        setProfile(fallback);
      }
      return fallback;
    }
  };

  useEffect(() => {
    isMountedRef.current = true;
    let unsubUserDoc: (() => void) | null = null;
    let unsubTeacherDoc: (() => void) | null = null;

    const cleanupDocListeners = () => {
      if (unsubUserDoc) { unsubUserDoc(); unsubUserDoc = null; }
      if (unsubTeacherDoc) { unsubTeacherDoc(); unsubTeacherDoc = null; }
    };

    const unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
      const reqSeq = ++authSeqRef.current;
      cleanupDocListeners();

      if (!isMountedRef.current) return;
      setCurrentUser(user);

      if (user) {
        setIsSimulatingStudent(false);
        setProfile((prev) => (prev && prev.uid === user.uid ? prev : null));

        await loadOrCreateProfile(user);

        // Guard against unmount, logout, or newer auth event completing while profile loaded
        if (!isMountedRef.current || reqSeq !== authSeqRef.current) return;

        // Real-time listener for /users/{uid}
        unsubUserDoc = onSnapshot(doc(db, 'users', user.uid), (snap) => {
          if (!isMountedRef.current || reqSeq !== authSeqRef.current) return;
          if (snap.exists()) {
            const data = snap.data() as UserProfile;
            setProfile((prev) => {
              const sameUserPrev = prev && prev.uid === user.uid ? prev : null;
              if (!sameUserPrev) return { ...data, uid: data.uid || user.uid };
              const isTeacherRole = (data.role === 'teacher' || data.teacherApprovalStatus === 'approved');
              const newRole = isTeacherRole
                ? (sameUserPrev.role === 'admin' ? 'admin' : 'teacher')
                : (sameUserPrev.role === 'admin' ? 'admin' : data.role);

              return {
                ...sameUserPrev,
                ...data,
                uid: data.uid || user.uid,
                role: newRole,
                teacherApprovalStatus: data.teacherApprovalStatus || sameUserPrev.teacherApprovalStatus
              };
            });
          }
        }, (err) => {
          console.warn('User doc snapshot listener notice:', err);
        });

        // Real-time listener for /teachers/{uid}
        unsubTeacherDoc = onSnapshot(doc(db, 'teachers', user.uid), (snap) => {
          if (!isMountedRef.current || reqSeq !== authSeqRef.current) return;
          if (snap.exists()) {
            setProfile((prev) => {
              if (!prev || prev.uid !== user.uid) return prev;
              if (prev.role === 'admin') return prev;
              return {
                ...prev,
                role: 'teacher',
                teacherApprovalStatus: 'approved'
              };
            });
          }
        }, (err) => {
          console.warn('Teacher doc snapshot listener notice:', err);
        });

      } else {
        setProfile(null);
        setIsSimulatingStudent(false);
      }

      if (isMountedRef.current && reqSeq === authSeqRef.current) {
        setLoading(false);
      }
    });

    return () => {
      isMountedRef.current = false;
      authSeqRef.current += 1;
      unsubscribeAuth();
      cleanupDocListeners();
    };
  }, []);

  const loginWithGoogle = async (requestedRole?: 'student' | 'teacher') => {
    setLoading(true);
    try {
      const provider = new GoogleAuthProvider();
      const result = await signInWithPopup(auth, provider);
      const cleanName = result.user.displayName || result.user.email?.split('@')[0] || '';
      await loadOrCreateProfile(result.user, requestedRole, true, cleanName);

      if (requestedRole === 'teacher') {
        const token = await result.user.getIdToken(true).catch(() => null);
        if (token) {
          await fetch('/api/teachers/apply', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({
              schoolName: '',
              subjectSpecialty: '',
              phone: '',
              bio: `Đăng ký vai trò Giáo viên qua tài khoản Google: ${cleanName}`
            })
          }).catch((e) => console.warn('Could not submit teacher application via Google:', e));
        }
      }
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
      const cleanName = name.trim();
      const res = await createUserWithEmailAndPassword(auth, email, pass);

      // Crucial: Update Firebase Authentication profile displayName immediately
      await updateProfile(res.user, { displayName: cleanName }).catch((err) =>
        console.warn('Could not update Firebase Auth displayName:', err)
      );

      // Write authoritative user profile and student document
      await loadOrCreateProfile(res.user, requestedRole, true, cleanName);

      // If requested teacher, automatically submit teacher application in backend
      if (requestedRole === 'teacher') {
        const token = await res.user.getIdToken(true).catch(() => null);
        if (token) {
          await fetch('/api/teachers/apply', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({
              schoolName: '',
              subjectSpecialty: '',
              phone: '',
              bio: `Đăng ký tài khoản Giáo viên mới: ${cleanName}`
            })
          }).catch((e) => console.warn('Could not auto-submit teacher application to backend:', e));
        }
      }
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

  const getIdToken = async (forceRefresh?: boolean): Promise<string | null> => {
    const activeUser = currentUser || auth.currentUser;
    if (activeUser) {
      return await activeUser.getIdToken(forceRefresh);
    }
    return null;
  };

  const refreshProfile = async () => {
    const activeUser = currentUser || auth.currentUser;
    if (activeUser) {
      await loadOrCreateProfile(activeUser, undefined, true);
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
    const parsed = await parseApiJson<{ success?: boolean; error?: string; message?: string; status?: string }>(
      res,
      'Gửi yêu cầu xét duyệt thất bại'
    );
    if (!parsed.ok || !parsed.data?.success) {
      throw new Error(parsed.error || parsed.data?.error || 'Gửi yêu cầu xét duyệt thất bại');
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
