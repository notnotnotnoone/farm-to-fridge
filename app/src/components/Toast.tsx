import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';

type Show = (text: string, undo?: () => void) => void;
const ToastContext = createContext<Show>(() => {});
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ text: string; undo?: () => void } | null>(null);
  const timer = useRef(0);
  const show = useCallback<Show>((text, undo) => {
    clearTimeout(timer.current);
    setToast({ text, undo });
    timer.current = window.setTimeout(() => setToast(null), 6000);
  }, []);
  return (
    <ToastContext.Provider value={show}>
      {children}
      <div id="toast" role="status" className={toast ? 'on' : ''}>
        <span>{toast?.text}</span>
        {toast?.undo && (
          <button onClick={() => { toast.undo!(); setToast(null); }}>Undo</button>
        )}
      </div>
    </ToastContext.Provider>
  );
}
