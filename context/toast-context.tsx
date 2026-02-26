'use client';

import React, { createContext, useContext, useState, useCallback } from 'react';
import { ToastContainer, ToastType, ToastProps } from '@/components/ui/toast';

interface ToastContextType {
  showToast: (message: string, type?: ToastType) => string;
  updateToast: (id: string, message: string, type?: ToastType) => void;
  removeToast: (id: string) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Omit<ToastProps, 'onClose'>[]>([]);

  const showToast = useCallback((message: string, type: ToastType = 'info') => {
    const id = Math.random().toString(36).substr(2, 9);
    setToasts((prev) => [...prev, { id, message, type }]);
    return id;
  }, []);

  const updateToast = useCallback((id: string, message: string, type: ToastType = 'info') => {
    setToasts((prev) => prev.map(t => t.id === id ? { ...t, message, type } : t));
  }, []);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
  }, []);

  return (
    <ToastContext.Provider value={{ showToast, updateToast, removeToast }}>
      {children}
      <ToastContainer 
        toasts={toasts.map(t => ({ ...t, onClose: removeToast }))} 
        onClose={removeToast} 
      />
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
}
