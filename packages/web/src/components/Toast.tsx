'use client';

import React, { useEffect, useState } from 'react';

export type ToastType = 'success' | 'error' | 'info';

export interface ToastProps {
  id: string;
  message: string;
  type: ToastType;
  duration?: number;
  onDismiss: (id: string) => void;
}

const icons = {
  success: '✨',
  error: '💔',
  info: '🎀',
};

const typeStyles = {
  success: 'border-pink-300 bg-pink-50/90 text-pink-800 shadow-pink-100',
  error: 'border-red-300 bg-red-50/90 text-red-800 shadow-red-100',
  info: 'border-purple-300 bg-purple-50/90 text-purple-800 shadow-purple-100',
};

export const Toast: React.FC<ToastProps> = ({ id, message, type, duration = 3000, onDismiss }) => {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    requestAnimationFrame(() => setIsVisible(true));

    const timer = setTimeout(() => {
      setIsVisible(false);
      setTimeout(() => onDismiss(id), 300);
    }, duration);

    return () => clearTimeout(timer);
  }, [id, duration, onDismiss]);

  return (
    <div
      className={`
        flex items-center gap-3 px-5 py-3 rounded-2xl border backdrop-blur-md shadow-lg
        transition-all duration-300 ease-in-out transform
        ${typeStyles[type]}
        ${isVisible ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 -translate-y-4 scale-95'}
      `}
      role="alert"
    >
      <span className="text-xl select-none filter drop-shadow-sm">{icons[type]}</span>
      <p className="text-sm font-medium tracking-wide">{message}</p>
      <button
        onClick={() => {
          setIsVisible(false);
          setTimeout(() => onDismiss(id), 300);
        }}
        className="ml-2 opacity-40 hover:opacity-100 transition-opacity"
      >
        ✕
      </button>
    </div>
  );
};
