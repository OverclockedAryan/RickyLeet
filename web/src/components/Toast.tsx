import { useRef } from 'react';
import { CircleAlert, CircleCheck, Info, TriangleAlert, X } from 'lucide-react';
import { usePresence } from '../hooks';

export type ToastTone = 'info' | 'success' | 'warning' | 'error';
export type ToastMessage = { id: number; message: string; tone: ToastTone };

const icons = { info: Info, success: CircleCheck, warning: TriangleAlert, error: CircleAlert };

/**
 * Info and success toasts dismiss themselves when their timer bar runs out (hovering pauses it);
 * warnings and errors stay until dismissed.
 */
export function Toast({ toast, onDismiss }: { toast: ToastMessage | null; onDismiss: () => void }) {
  const last = useRef(toast);
  if (toast) last.current = toast;
  const { mounted, closing } = usePresence(!!toast, 200);
  const shown = toast ?? last.current;
  const Icon = shown ? icons[shown.tone] : Info;
  const persistent = shown?.tone === 'warning' || shown?.tone === 'error';
  return <div className="toast-region" role="status" aria-live="polite">
    {mounted && shown && <div key={shown.id} className={`toast ${shown.tone}${closing ? ' closing' : ''}`}>
      <Icon size={16} className="toast-icon" aria-hidden="true"/>
      <span className="toast-text">{shown.message}</span>
      <button className="toast-close" onClick={onDismiss} aria-label="Dismiss notification"><X size={15}/></button>
      {!persistent && !closing && <span className="toast-timer" onAnimationEnd={onDismiss} aria-hidden="true"/>}
    </div>}
  </div>;
}
