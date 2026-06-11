/**
 * Toast Notification Component
 * 
 * Stackable toast notifications with auto-dismiss, smooth animations,
 * and four variants: success, error, warning, info.
 * 
 * Usage:
 *   import { ToastProvider, useToast } from '@/components/Toast';
 *   
 *   // Wrap app:
 *   <ToastProvider><App /></ToastProvider>
 *   
 *   // In any component:
 *   const { addToast } = useToast();
 *   addToast('Link copied!', 'success');
 */

import { createContext, useContext, useState, useCallback, useRef } from 'react';

const ToastContext = createContext(null);

let toastIdCounter = 0;

/**
 * ToastProvider — wraps the app and manages toast state.
 */
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timersRef = useRef({});

  const removeToast = useCallback((id) => {
    if (timersRef.current[id]) {
      clearTimeout(timersRef.current[id]);
      delete timersRef.current[id];
    }
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  const addToast = useCallback((message, type = 'info', duration = 5000) => {
    const id = ++toastIdCounter;
    const toast = { id, message, type };

    setToasts(prev => [...prev, toast]);

    // Auto-dismiss
    if (duration > 0) {
      timersRef.current[id] = setTimeout(() => {
        removeToast(id);
      }, duration);
    }

    return id;
  }, [removeToast]);

  return (
    <ToastContext.Provider value={{ addToast, removeToast }}>
      {children}
      <div className="toast-container" id="toast-container">
        {toasts.map(toast => (
          <div
            key={toast.id}
            className={`toast toast--${toast.type}`}
            role="alert"
          >
            <span>{getToastIcon(toast.type)}</span>
            <span>{toast.message}</span>
            <button
              className="toast__close"
              onClick={() => removeToast(toast.id)}
              aria-label="Dismiss"
            >
              ✕
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

/**
 * useToast — hook to trigger toast notifications from any component.
 */
export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    // Return no-op if outside provider (prevents crashes during init)
    return {
      addToast: () => {},
      removeToast: () => {},
    };
  }
  return context;
}

function getToastIcon(type) {
  switch (type) {
    case 'success': return '✅';
    case 'error': return '❌';
    case 'warning': return '⚠️';
    case 'info': return 'ℹ️';
    default: return 'ℹ️';
  }
}

export default ToastProvider;
