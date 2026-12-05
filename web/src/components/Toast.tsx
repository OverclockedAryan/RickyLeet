import { useCallback, useState } from 'react';
import { CircleAlert, CircleCheck, Info, TriangleAlert, X } from 'lucide-react';
import { prefersReducedMotion } from '../hooks';

export type ToastTone = 'info' | 'success' | 'warning' | 'error';
export type ToastMessage = { id: number; message: string; tone: ToastTone; closing?: boolean };

const icons = { info: Info, success: CircleCheck, warning: TriangleAlert, error: CircleAlert };
const exitMs = 220;
let nextId = 0;

/** Warnings and errors stay until the visitor dismisses them. */
export const isPersistent = (tone: ToastTone) => tone === 'warning' || tone === 'error';

/**
 * Adds a toast to the stack. A message already on screen stays in place instead of replaying its
 * entrance. Past `limit`, the oldest earlier info or success toasts make room; warnings and errors
 * are never pushed out, so the stack can briefly exceed `limit` when they fill it.
 */
export function addToast(list: ToastMessage[], toast: ToastMessage, limit: number): ToastMessage[] {
  if (list.some(item => item.message === toast.message && !item.closing)) return list;
  const next = [...list, toast];
  const visible = () => next.filter(item => !item.closing).length;
  while (visible() > limit) {
    const oldest = next.findIndex(item => item !== toast && !item.closing && !isPersistent(item.tone));
    if (oldest < 0) break;
    next.splice(oldest, 1);
  }
  return next;
}

/** A short stack of notifications, so a success never hides a warning or error raised alongside it. */
export function useToasts(limit = 3) {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const dismiss = useCallback((id: number) => {
    setToasts(list => list.map(toast => toast.id === id ? { ...toast, closing: true } : toast));
    window.setTimeout(() => setToasts(list => list.filter(toast => toast.id !== id)), prefersReducedMotion() ? 0 : exitMs);
  }, []);
  const notify = useCallback((message: string, tone: ToastTone = 'info') => setToasts(list => addToast(list, { id: ++nextId, message, tone }, limit)), [limit]);
  return { toasts, notify, dismiss };
}

/**
 * Info and success toasts dismiss themselves when their timer bar runs out (hovering pauses it);
 * warnings and errors stay until dismissed.
 */
export function ToastStack({ toasts, onDismiss }: { toasts: ToastMessage[]; onDismiss: (id: number) => void }) {
  return <div className="toast-region" role="status" aria-live="polite">
    {toasts.map(toast => <ToastItem key={toast.id} toast={toast} onDismiss={onDismiss}/>)}
  </div>;
}

function ToastItem({ toast, onDismiss }: { toast: ToastMessage; onDismiss: (id: number) => void }) {
  const Icon = icons[toast.tone];
  const persistent = isPersistent(toast.tone);
  const dismiss = () => onDismiss(toast.id);
  // The shell collapses its height on exit so the toasts below close the gap smoothly.
  return <div className={`toast-shell${toast.closing ? ' closing' : ''}`} inert={!!toast.closing}>
    <div className="toast-clip">
      <div className="toast-pad">
        <div className={`toast ${toast.tone}`}>
          <Icon size={16} className="toast-icon" aria-hidden="true"/>
          <span className="toast-text">{toast.message}</span>
          <button className="toast-close" onClick={dismiss} aria-label="Dismiss notification"><X size={15}/></button>
          {!persistent && !toast.closing && <span className="toast-timer" onAnimationEnd={dismiss} aria-hidden="true"/>}
        </div>
      </div>
    </div>
  </div>;
}
