'use client';

import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, CheckCircle, AlertCircle, Info, AlertTriangle, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

export type ToastType = 'success' | 'error' | 'info' | 'warning' | 'loading';

export interface ToastProps {
  id: string;
  message: string;
  type?: ToastType;
  onClose: (id: string) => void;
}

const toastVariants = {
  success: {
    icon: <CheckCircle className="text-emerald-500" size={20} />,
    bg: 'bg-emerald-50',
    border: 'border-emerald-100',
    text: 'text-emerald-900',
  },
  error: {
    icon: <AlertCircle className="text-rose-500" size={20} />,
    bg: 'bg-rose-50',
    border: 'border-rose-100',
    text: 'text-rose-900',
  },
  warning: {
    icon: <AlertTriangle className="text-amber-500" size={20} />,
    bg: 'bg-amber-50',
    border: 'border-amber-100',
    text: 'text-amber-900',
  },
  info: {
    icon: <Info className="text-indigo-500" size={20} />,
    bg: 'bg-indigo-50',
    border: 'border-indigo-100',
    text: 'text-indigo-900',
  },
  loading: {
    icon: <Loader2 className="text-blue-500 animate-spin" size={20} />,
    bg: 'bg-blue-50',
    border: 'border-blue-100',
    text: 'text-blue-900',
  },
};

export function Toast({ id, message, type = 'info', onClose }: ToastProps) {
  const variant = toastVariants[type];

  React.useEffect(() => {
    if (type === 'loading') return;
    const timer = setTimeout(() => {
      onClose(id);
    }, 5000);
    return () => clearTimeout(timer);
  }, [id, onClose, type]);

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: -50, scale: 0.3 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.5, transition: { duration: 0.2 } }}
      className={cn(
        "flex items-center gap-3 px-4 py-3 rounded-2xl border shadow-lg min-w-[300px] max-w-md",
        variant.bg,
        variant.border
      )}
    >
      <div className="shrink-0">{variant.icon}</div>
      <p className={cn("text-sm font-bold flex-1", variant.text)}>{message}</p>
      <button
        onClick={() => onClose(id)}
        className="shrink-0 p-1 hover:bg-black/5 rounded-full transition-colors"
      >
        <X size={16} className="text-slate-400" />
      </button>
    </motion.div>
  );
}

export function ToastContainer({ toasts, onClose }: { toasts: ToastProps[], onClose: (id: string) => void }) {
  return (
    <div className="fixed top-6 right-6 z-[100] flex flex-col gap-3 pointer-events-none">
      <AnimatePresence mode="popLayout">
        {toasts.map((toast) => (
          <div key={toast.id} className="pointer-events-auto">
            <Toast {...toast} onClose={onClose} />
          </div>
        ))}
      </AnimatePresence>
    </div>
  );
}
