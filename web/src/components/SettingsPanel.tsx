import { useEffect, useRef, type CSSProperties } from 'react';
import { Download, RefreshCw, Upload, X } from 'lucide-react';
import type { Settings } from '../../../shared/types';
import { usePresence } from '../hooks';

type Props = {
  open: boolean;
  onClose: () => void;
  hosted: boolean;
  savedUsername: string;
  catalogCount: number;
  catalogStatus: string;
  draft: Settings | null;
  onDraft: (next: Settings) => void;
  session: string;
  onSession: (value: string) => void;
  action: 'sync' | 'save' | 'session' | null;
  onSave: () => void;
  onSync: () => void;
  onRefreshCatalog: () => void;
  onImport: (file: File) => void;
  onSubmitSession: () => void;
  onClearSession: () => void;
  onExport: () => void;
};

const focusable = 'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';

export function SettingsPanel(props: Props) {
  const { open, onClose, hosted, draft, action } = props;
  const { mounted, closing } = usePresence(open, 260);
  const panel = useRef<HTMLElement>(null);
  const busy = action !== null;

  // While open: lock page scroll, focus the first field, close on Escape, keep Tab inside the
  // panel, and hand focus back to whatever opened it afterwards.
  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const frame = requestAnimationFrame(() => panel.current?.querySelector<HTMLInputElement>('input')?.focus({ preventScroll: true }));
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); onClose(); return; }
      if (event.key !== 'Tab' || !panel.current) return;
      const items = [...panel.current.querySelectorAll<HTMLElement>(focusable)];
      const first = items[0], last = items[items.length - 1];
      if (!panel.current.contains(document.activeElement)) { event.preventDefault(); first?.focus(); }
      else if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      opener?.focus({ preventScroll: true });
    };
  }, [open, onClose]);

  if (!mounted || !draft) return null;
  const section = (n: number) => ({ '--n': n } as CSSProperties);
  // The server always syncs the saved profile, so syncing waits until the field matches it.
  const savedName = props.savedUsername.trim();
  const unsaved = draft.username.trim() !== savedName;
  return <div className={`dialog-backdrop${closing ? ' closing' : ''}`} onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <section ref={panel} className="settings-dialog" role="dialog" aria-modal="true" aria-labelledby="settings-title" inert={closing}>
      <div className="dialog-head">
        <h2 id="settings-title">Settings</h2>
        <button className="icon-button" aria-label="Close settings" onClick={onClose}><X size={19}/></button>
      </div>

      <form className="settings-section" style={section(0)} onSubmit={event => { event.preventDefault(); props.onSave(); }}>
        <label>LeetCode username<input value={draft.username} onChange={event => props.onDraft({ ...draft, username: event.target.value })} placeholder="your-username" autoComplete="off" spellCheck={false}/></label>
        {hosted && <p>Your username and progress are saved only in this browser. The server keeps nothing between requests, and other visitors never see your data.</p>}
        <div className="setting-actions">
          <button type="submit" className="button primary" disabled={busy}>{action === 'save' && <RefreshCw size={14} className="spin"/>}{action === 'save' ? 'Saving…' : 'Save profile'}</button>
          <button type="button" className="button subtle" disabled={busy || !savedName || unsaved} title={unsaved ? 'Save this username before syncing' : undefined} onClick={props.onSync}><RefreshCw size={14} className={action === 'sync' ? 'spin' : ''}/>{action === 'sync' ? 'Syncing…' : 'Sync now'}</button>
        </div>
      </form>

      <div className="settings-section" style={section(1)}>
        <hr/>
        <h3>Problem catalog</h3>
        {hosted
          ? <p>This site includes a saved catalog of {props.catalogCount.toLocaleString()} problems.</p>
          : <><p>Metadata is cached locally. A refresh may take several minutes.</p>
            <div className="setting-actions"><button className="button subtle" onClick={props.onRefreshCatalog}><RefreshCw size={14} className={props.catalogStatus.endsWith('…') ? 'spin' : ''}/>Refresh catalog</button><span className="setting-note">{props.catalogStatus}</span></div></>}
      </div>

      <div className="settings-section" style={section(2)}>
        <hr/>
        <h3>Complete solved history</h3>
        <p>LeetCode only shares your 20 most recent accepted submissions publicly. To identify every solved problem, {hosted ? 'import your full history once with your session cookie' : 'provide your session cookie'}. You can also import solved slugs.</p>
        <label className="upload button subtle"><Upload size={14}/>Import solved JSON or CSV<input type="file" accept=".json,.csv,.txt" onChange={event => { const file = event.target.files?.[0]; if (file) props.onImport(file); event.target.value = ''; }}/></label>
        <p className="warning">{hosted
          ? 'Security: a LEETCODE_SESSION cookie grants access to your LeetCode account. Here it is sent once over HTTPS, used only to read your solved problems and submissions, and then discarded. It is never saved on the server or in this browser. Log out of LeetCode afterwards to revoke it.'
          : 'Security: a LEETCODE_SESSION cookie grants account access. It is sent to this local server once, encrypted on disk, and sent only to LeetCode. Revoke it by logging out of LeetCode.'}</p>
        <p>Find it while signed in to leetcode.com: open your browser's developer tools, then Application (Storage in Firefox) → Cookies → LEETCODE_SESSION.</p>
        <label>Session cookie<input type="password" autoComplete="off" value={props.session} onChange={event => props.onSession(event.target.value)} placeholder={draft.hasSession ? 'Saved locally' : 'Optional'}/></label>
        <div className="setting-actions">
          <button className="button subtle" disabled={busy || !props.session || (hosted && !props.savedUsername)} onClick={props.onSubmitSession}>{action === 'session' && <RefreshCw size={14} className="spin"/>}{hosted ? 'Import full history' : 'Save cookie'}</button>
          {!hosted && <button className="button subtle" onClick={props.onClearSession}>Clear</button>}
          <button className="button subtle" onClick={props.onExport}><Download size={14}/>Export data</button>
        </div>
      </div>
    </section>
  </div>;
}
