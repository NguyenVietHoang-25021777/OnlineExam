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
  loginWithGoogle: () => Promise<void>;
  loginWithEmail: (email: string, pass: string) => Promise<void>;
  registerUserAccount: (email: string, pass: string, name: string, requestedRole: 'student' | 'teacher') => Promise<void>;
  registerStudentAccount: (email: string, pass: string, name: string) => Promise<void>; // Backward compatibility
  logout: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  getIdToken: () => Promise<string | null>;
  demoLoginAsTeacher: () => void;
  demoLoginAsStudent: () => void;
  demoLoginAsAdmin: () => void;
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
      // 1. Check if user is in /admins collection
      const adminSnap = await getDoc(doc(db, 'admins', user.uid)).catch(() => null);
      const isRegisteredAdmin = adminSnap && adminSnap.exists();
      const isDesignatedMaster = user.email?.toLowerCase() === PRIMARY_TEACHER_EMAIL.toLowerCase();

      const userRef = doc(db, 'users', user.uid);
      const snap = await getDoc(userRef);

      if (snap.exists()) {
        const data = snap.data() as UserProfile;
        // Elevate to admin if in admins collection or master email
        let updatedRole = data.role;
        if (isRegisteredAdmin) {
          updatedRole = 'admin';
        } else if (isDesignatedMaster && data.role !== 'admin') {
          updatedRole = 'teacher';
        }

        const syncedProfile: UserProfile = {
          ...data,
          role: updatedRole
        };
        setProfile(syncedProfile);
        return syncedProfile;
      } else {
        // Safe Default Role Assignment (Requirement 4: Prevent Privilege Escalation)
        // Newly registered users ALWAYS receive a safe default role: 'student'
        // If they requested teacher, their role remains 'student' with status 'pending' until approved
        let roleToAssign: UserRole = 'student';
        let approvalStatus: 'none' | 'pending' | 'approved' = 'none';
        let accountStatus: 'active' | 'pending' = 'active';

        if (isRegisteredAdmin) {
          roleToAssign = 'admin';
          approvalStatus = 'approved';
          accountStatus = 'active';
        } else if (isDesignatedMaster) {
          roleToAssign = 'teacher';
          approvalStatus = 'approved';
          accountStatus = 'active';
        } else if (requestedRole === 'teacher') {
          // SAFE DEFAULT: Cannot become teacher directly without approval
          roleToAssign = 'student';
          approvalStatus = 'pending';
          accountStatus = 'pending';
        }

        const newProfile: UserProfile = {
          uid: user.uid,
          email: user.email || '',
          displayName: user.displayName || (roleToAssign === 'teacher' ? 'Thầy Nguyễn Việt Hoàng' : (requestedRole === 'teacher' ? 'Giáo viên (Chờ duyệt)' : 'Học sinh SmartExam')),
          role: roleToAssign,
          requestedRole: requestedRole || (isDesignatedMaster ? 'teacher' : 'student'),
          teacherApprovalStatus: approvalStatus,
          status: accountStatus,
          photoURL: user.photoURL || undefined,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };

        await setDoc(userRef, newProfile);
        setProfile(newProfile);
        return newProfile;
      }
    } catch (err) {
      console.warn('Could not sync user profile in Firestore:', err);
      const isDesignatedMaster = user.email?.toLowerCase() === PRIMARY_TEACHER_EMAIL.toLowerCase();
      const fallback: UserProfile = {
        uid: user.uid,
        email: user.email || '',
        displayName: user.displayName || (isDesignatedMaster ? 'Thầy Nguyễn Việt Hoàng' : 'Người dùng SmartExam'),
        role: isDesignatedMaster ? 'teacher' : 'student',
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
        // If not authenticated, check if user explicitly activated demo in session
        const savedDemo = sessionStorage.getItem('smartexam_demo_role');
        if (savedDemo === 'admin') {
          setProfile({
            uid: 'demo_admin_01',
            email: PRIMARY_TEACHER_EMAIL,
            displayName: 'Quản trị viên Hệ thống (Demo)',
            role: 'admin',
            status: 'active',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          });
        } else if (savedDemo === 'teacher') {
          setProfile({
            uid: 'demo_teacher_01',
            email: PRIMARY_TEACHER_EMAIL,
            displayName: 'Thầy Nguyễn Việt Hoàng (Demo Giáo viên)',
            role: 'teacher',
            teacherApprovalStatus: 'approved',
            status: 'active',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          });
        } else if (savedDemo === 'student') {
          setProfile({
            uid: 'stu_1001',
            email: 'an.nguyen@student.smartexam.edu.vn',
            displayName: 'Nguyễn Văn An (Demo Học sinh)',
            role: 'student',
            status: 'active',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          });
        } else {
          // Public visitor by default: no user signed in
          setProfile(null);
        }
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const loginWithGoogle = async () => {
    setLoading(true);
    try {
      const provider = new GoogleAuthProvider();
      const result = await signInWithPopup(auth, provider);
      sessionStorage.removeItem('smartexam_demo_role');
      await loadOrCreateProfile(result.user);
    } finally {
      setLoading(false);
    }
  };

  const loginWithEmail = async (email: string, pass: string) => {
    setLoading(true);
    try {
      const res = await signInWithEmailAndPassword(auth, email, pass);
      sessionStorage.removeItem('smartexam_demo_role');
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
      sessionStorage.removeItem('smartexam_demo_role');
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
    sessionStorage.removeItem('smartexam_demo_role');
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
    const savedDemo = sessionStorage.getItem('smartexam_demo_role');
    if (savedDemo) {
      return `test_token_${savedDemo}`;
    }
    return null;
  };

  const refreshProfile = async () => {
    if (currentUser) {
      await loadOrCreateProfile(currentUser);
    }
  };

  // Quick interactive preview logins
  const demoLoginAsAdmin = () => {
    sessionStorage.setItem('smartexam_demo_role', 'admin');
    setIsSimulatingStudent(false);
    setProfile({
      uid: 'demo_admin_01',
      email: PRIMARY_TEACHER_EMAIL,
      displayName: 'Quản trị viên Hệ thống (Demo)',
      role: 'admin',
      status: 'active',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
  };

  const demoLoginAsTeacher = () => {
    sessionStorage.setItem('smartexam_demo_role', 'teacher');
    setIsSimulatingStudent(false);
    setProfile({
      uid: 'demo_teacher_01',
      email: PRIMARY_TEACHER_EMAIL,
      displayName: 'Thầy Nguyễn Việt Hoàng (Demo Giáo viên)',
      role: 'teacher',
      teacherApprovalStatus: 'approved',
      status: 'active',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
  };

  const demoLoginAsStudent = () => {
    sessionStorage.setItem('smartexam_demo_role', 'student');
    setIsSimulatingStudent(true);
    setProfile({
      uid: 'stu_1001',
      email: 'an.nguyen@student.smartexam.edu.vn',
      displayName: 'Nguyễn Văn An (Demo Học sinh)',
      role: 'student',
      status: 'active',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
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
        demoLoginAsTeacher,
        demoLoginAsStudent,
        demoLoginAsAdmin,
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
