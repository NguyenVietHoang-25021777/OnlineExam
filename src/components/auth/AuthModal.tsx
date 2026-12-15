import React, { useEffect } from 'react';
import { motion } from 'motion/react';
import { AuthFormCard, type AuthMode, type RegisterRole } from './AuthFormCard';

interface AuthModalProps {
  onClose: () => void;
  initialMode?: AuthMode;
  initialRole?: RegisterRole;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  onClose,
  initialMode = 'login',
  initialRole = 'student',
}) => {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 8 }}
        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-[440px] my-8"
      >
        <AuthFormCard
          initialMode={initialMode}
          initialRole={initialRole}
          onClose={onClose}
          variant="modal"
        />
      </motion.div>
    </div>
  );
};
