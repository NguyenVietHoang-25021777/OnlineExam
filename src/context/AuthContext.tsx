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
  loading: boolean;
  isSimulatingStudent: boolean;
  setIsSimulatingStudent: (simulating: boolean) => void;
  loginWithGoogle: () => Promise<void>;
  loginWithEmail: (email: string, pass: string) => Promise<void>;
  registerStudentAccount: (email: string, pass: string, name: string) => Promise<void>;
  logout: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  demoLoginAsTeacher: () => void;
  demoLoginAsStudent: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const TEACHER_EMAIL = 'nguyenviethoang474@gmail.com';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [isSimulatingStudent, setIsSimulatingStudent] = useState(false);

  // Load user profile from firestore or create default
  const loadOrCreateProfile = async (user: FirebaseUser, requestedRole?: UserRole) => {
    try {
      const userRef = doc(db, 'users', user.uid);
      const snap = await getDoc(userRef);

      if (snap.exists()) {
        const data = snap.data() as UserProfile;
        setProfile(data);
        return data;
      } else {
        // Enforce: Only the designated email can automatically get teacher role, others are student
        const isDesignatedTeacher = user.email?.toLowerCase() === TEACHER_EMAIL.toLowerCase();
        const roleToAssign: UserRole = isDesignatedTeacher ? 'teacher' : (requestedRole === 'teacher' ? 'student' : (requestedRole || 'student'));

        const newProfile: UserProfile = {
          uid: user.uid,
          email: user.email || '',
          displayName: user.displayName || (roleToAssign === 'teacher' ? 'Thầy Nguyễn Việt Hoàng' : 'Học sinh SmartExam'),
          role: roleToAssign,
          status: 'active',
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
      // Fallback in-memory profile
      const isDesignatedTeacher = user.email?.toLowerCase() === TEACHER_EMAIL.toLowerCase();
      const fallback: UserProfile = {
        uid: user.uid,
        email: user.email || '',
        displayName: user.displayName || (isDesignatedTeacher ? 'Thầy Nguyễn Việt Hoàng' : 'Học sinh SmartExam'),
        role: isDesignatedTeacher ? 'teacher' : 'student',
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
        // Check if demo user saved in session storage
        const savedDemo = sessionStorage.getItem('smartexam_demo_role');
        if (savedDemo === 'teacher') {
          setProfile({
            uid: 'demo_teacher_01',
            email: TEACHER_EMAIL,
            displayName: 'Thầy Nguyễn Việt Hoàng (Demo)',
            role: 'teacher',
            status: 'active',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          });
        } else if (savedDemo === 'student') {
          setProfile({
            uid: 'stu_1001',
            email: 'an.nguyen@student.smartexam.edu.vn',
            displayName: 'Nguyễn Văn An (Học sinh 10A1)',
            role: 'student',
            status: 'active',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          });
        } else {
          // Default to teacher demo if no user is signed in yet so the interface is immediately interactive
          setProfile({
            uid: 'demo_teacher_01',
            email: TEACHER_EMAIL,
            displayName: 'Thầy Nguyễn Việt Hoàng',
            role: 'teacher',
            status: 'active',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          });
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

  const registerStudentAccount = async (email: string, pass: string, name: string) => {
    setLoading(true);
    try {
      const res = await createUserWithEmailAndPassword(auth, email, pass);
      sessionStorage.removeItem('smartexam_demo_role');
      // Strictly enforce: Student registration CANNOT register as teacher
      const profileData: UserProfile = {
        uid: res.user.uid,
        email,
        displayName: name || 'Học sinh SmartExam',
        role: 'student',
        status: 'active',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      await setDoc(doc(db, 'users', res.user.uid), profileData);
      setProfile(profileData);
    } finally {
      setLoading(false);
    }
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

  const demoLoginAsTeacher = () => {
    sessionStorage.setItem('smartexam_demo_role', 'teacher');
    setIsSimulatingStudent(false);
    setProfile({
      uid: 'demo_teacher_01',
      email: TEACHER_EMAIL,
      displayName: 'Thầy Nguyễn Việt Hoàng (Giáo viên)',
      role: 'teacher',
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
      displayName: 'Nguyễn Văn An (Học sinh 10A1)',
      role: 'student',
      status: 'active',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
  };

  // Determine effective role (allows teacher to simulate/view student dashboard)
  const effectiveRole: UserRole = (profile?.role === 'teacher' && isSimulatingStudent)
    ? 'student'
    : (profile?.role || 'teacher');

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        profile,
        effectiveRole,
        loading,
        isSimulatingStudent,
        setIsSimulatingStudent,
        loginWithGoogle,
        loginWithEmail,
        registerStudentAccount,
        logout,
        resetPassword,
        demoLoginAsTeacher,
        demoLoginAsStudent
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
