import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { RefreshCw, Settings2, X } from 'lucide-react';
import type { SearchFilters, SearchResponse, Settings } from '../../shared/types';
import { api, bootstrap, browserStorageFailed, saveSettings, search, searchCached, type Bootstrap } from './api';
import { Filters } from './components/Filters';
import { ProblemList, type Feedback, type Leaving } from './components/ProblemList';
import { SettingsPanel } from './components/SettingsPanel';
import { AppSkeleton } from './components/Skeleton';
import { Summary } from './components/Summary';
import { ToastStack, useToasts } from './components/Toast';
import { errorText, prefersReducedMotion, useFlip, wait } from './hooks';
import './style.css';

function parseImport(content: string, name: string): string[] {
  if (name.toLowerCase().endsWith('.json')) {
    const value = JSON.parse(content);
    const rows = Array.isArray(value) ? value : value.slugs ?? value.submissions ?? [];
    return rows.map((row: unknown) => typeof row === 'string' ? row : typeof row === 'object' && row !== null && 'slug' in row ? String(row.slug) : '').filter(Boolean);
  }
  const lines = content.trim().split(/\r?\n/);
  const columns = lines[0]?.split(',').map(value => value.trim().toLowerCase()) ?? [];
  const index = columns.indexOf('slug');
  return lines.slice(index < 0 ? 0 : 1).map(line => line.split(',')[Math.max(0, index)]?.trim()).filter(Boolean);
}

const hasFilters = (filters: SearchFilters) => !!(filters.query?.trim() || filters.tags?.length || filters.difficulties?.length);

function App() {
  const [data, setData] = useState<Bootstrap | null>(null);
  const [bootFailed, setBootFailed] = useState(false);
  const [results, setResults] = useState<SearchResponse | null>(null);
  const [filters, setFilters] = useState<SearchFilters>({});
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [draft, setDraft] = useState<Settings | null>(null);
  const [session, setSession] = useState('');
  const [action, setAction] = useState<'sync' | 'save' | 'session' | null>(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [leaving, setLeaving] = useState<Leaving>(new Map());
  const [listError, setListError] = useState('');
  const [catalogStatus, setCatalogStatus] = useState('');
  const { toasts, notify, dismiss: dismissToast } = useToasts();
  const latestLoad = useRef(0);
  const searchTimer = useRef(0);
  // The filters on screen right now, for reloads that start after an await.
  const filtersRef = useRef<SearchFilters>({});
  const flip = useFlip<HTMLDivElement>();
  const busy = action !== null;

  const openSettings = useCallback(() => setSettingsOpen(true), []);
  const closeSettings = useCallback(() => setSettingsOpen(false), []);

  // Only the newest request may update the list, so fast filter changes never flash stale results.
  const load = useCallback(async (next: SearchFilters, remote = false) => {
    const id = ++latestLoad.current;
    setLoading(true);
    if (remote) setRefreshing(true);
    try {
      const value = await (remote ? search(next) : searchCached(next));
      if (id !== latestLoad.current) return;
      flip.capture();
      setResults(value);
      setListError('');
      // Every request behind this one in the queue started after any saved Solved or Skip, so its
      // results already account for those rows and their exclusions can be released.
      setLeaving(current => [...current.values()].some(entry => entry.saved) ? new Map([...current].filter(([, entry]) => !entry.saved)) : current);
      setData(current => current ? { ...current, profile: value.profile, model: value.model, syncStatus: value.syncStatus, catalogCount: value.catalogCount } : current);
      if (value.syncError) notify(`LeetCode sync failed. Using saved data: ${value.syncError}`, 'warning');
      if (browserStorageFailed()) notify('This browser is blocking site storage, so your RickyLeet progress will be lost when this tab closes.', 'warning');
    } catch (error) {
      if (id === latestLoad.current) { setListError(errorText(error)); notify(errorText(error), 'error'); }
    }
    finally { if (id === latestLoad.current) { setLoading(false); setRefreshing(false); } }
  }, [flip, notify]);
  const reload = useCallback((remote = false) => load(filtersRef.current, remote), [load]);

  useLayoutEffect(() => flip.play(), [results, flip]);

  useEffect(() => { void (async () => {
    try {
      const initial = await bootstrap(); setData(initial); setDraft(initial.settings);
      await load({}, false); await load({}, true);
    } catch (error) { setBootFailed(true); notify(errorText(error), 'error'); }
  })(); }, [load, notify]);

  const applyFilters = (next: SearchFilters, delay = 0) => {
    filtersRef.current = next;
    setFilters(next);
    window.clearTimeout(searchTimer.current);
    if (delay) searchTimer.current = window.setTimeout(() => void load(next), delay);
    else void load(next);
  };
  const filterByTag = (tag: string) => {
    applyFilters({ ...filters, tags: filters.tags?.[0] === tag ? [] : [tag] });
    const controls = document.querySelector('.controls');
    if (controls && controls.getBoundingClientRect().top < 0) document.querySelector('.discovery')?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
  };

  const sync = async () => {
    setAction('sync');
    try {
      const status = await api<{ newSolves: number; error: string }>('/sync', 'POST');
      await reload();
      if (status.error) notify(`Saved data retained: ${status.error}`, 'warning');
      else notify(`Sync complete. ${status.newSolves} new verified solves.`, 'success');
    } catch (error) { notify(errorText(error), 'error'); }
    finally { setAction(null); }
  };
  // The row collapses right away. If saving fails it comes back at once; once saved it stays hidden
  // until results requested after the save replace the list, even if this refresh is superseded.
  const feedback = async (slug: string, kind: Feedback) => {
    setLeaving(current => new Map(current).set(slug, { action: kind, saved: false }));
    try { await Promise.all([api('/feedback', 'POST', { slug, action: kind }), wait(360)]); }
    catch (error) {
      setLeaving(current => { const next = new Map(current); next.delete(slug); return next; });
      notify(errorText(error), 'error');
      return;
    }
    setLeaving(current => new Map(current).set(slug, { action: kind, saved: true }));
    await reload();
    notify(kind === 'solved' ? data?.hosted ? 'Solve saved in this browser.' : 'Solve saved locally.' : 'Skipped for 30 days.', 'success');
  };
  const save = async () => {
    if (!draft) return;
    setAction('save');
    try {
      const value = await saveSettings(draft); setDraft(value);
      const fresh = await bootstrap(); setData(fresh); setSettingsOpen(false);
      notify('Profile settings saved.', 'success');
      // Pull the saved username's LeetCode data now instead of waiting for the next refresh.
      await reload(true);
    } catch (error) { notify(errorText(error), 'error'); }
    finally { setAction(null); }
  };
  const exportData = async () => {
    try {
      const url = URL.createObjectURL(new Blob([JSON.stringify(await api('/export', 'POST'), null, 2)], { type: 'application/json' }));
      const link = document.createElement('a'); link.href = url; link.download = 'rickyleet-export.json'; link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) { notify(errorText(error), 'error'); }
  };
  const refreshCatalog = async () => {
    try {
      await api('/catalog/refresh', 'POST'); setCatalogStatus('Catalog refresh running…');
      const poll = window.setInterval(async () => {
        try {
          const job = await api<Bootstrap['catalogJob']>('/catalog/status');
          setCatalogStatus(job.running ? `Loading ${job.loaded} problems…` : job.error || `Catalog updated: ${job.loaded} problems`);
          if (!job.running) { window.clearInterval(poll); const fresh = await bootstrap(); setData(fresh); await reload(); }
        } catch { window.clearInterval(poll); setCatalogStatus('Catalog refresh failed. Saved catalog is available.'); }
      }, 2000);
    } catch (error) { setCatalogStatus(errorText(error)); }
  };
  const submitSession = async () => {
    setAction('session');
    try {
      const result = await api<{ hasSession: boolean; newSolves?: number }>('/session', 'POST', { session });
      setDraft(current => current && { ...current, hasSession: result.hasSession });
      await reload();
      const found = result.newSolves === undefined ? '' : ` ${result.newSolves} more solved problems identified.`;
      notify(data?.hosted ? `Full history imported.${found} Your cookie was not saved.` : `Session saved locally.${found}`, 'success');
    } catch (error) { await reload(); notify(errorText(error), 'error'); }
    finally { setSession(''); setAction(null); }
  };
  const clearSession = () => void api('/session', 'POST', { session: '' }).then(() => notify('Saved session cleared.', 'success'), error => notify(errorText(error), 'error'));
  const importFile = async (file: File) => {
    try {
      const slugs = parseImport(await file.text(), file.name);
      const result = await api<{ imported: number; ignored: number }>('/import', 'POST', { slugs });
      await reload();
      notify(`Imported ${result.imported} solves; ${result.ignored} entries ignored.`, 'success');
    } catch (error) { notify(errorText(error), 'error'); }
  };

  const toastView = <ToastStack toasts={toasts} onDismiss={dismissToast}/>;
  if (!data) return <><AppSkeleton failed={bootFailed}/>{toastView}</>;

  const profile = results?.profile ?? data.profile;
  const status = results?.syncStatus ?? data.syncStatus;
  const recommendations = results?.recommendations ?? null;
  const incomplete = status.reportedSolved > status.verifiedSolved;
  const practiceRange = [...new Set((recommendations ?? []).slice(0, 10).map(item => item.problem.difficulty))].sort((a, b) => ['Easy', 'Medium', 'Hard'].indexOf(a) - ['Easy', 'Medium', 'Hard'].indexOf(b)).join('–') || 'Building model';
  const filtered = hasFilters(filters);

  return <div className="app">
    <div className={`top-progress${loading || busy ? ' active' : ''}`} aria-hidden="true"/>
    <header className="header">
      <div className="brand"><h1>RickyLeet</h1><p>Choose the next problem with purpose.</p></div>
      <div className="header-actions">
        <button className="button subtle" onClick={() => void sync()} disabled={busy || refreshing || !data.settings.username} aria-busy={action === 'sync'}>
          <RefreshCw size={16} className={action === 'sync' ? 'spin' : ''}/><span>{action === 'sync' ? 'Syncing…' : 'Sync'}</span>
        </button>
        <button className="button subtle" onClick={openSettings}><Settings2 size={16} className="gear"/><span>Settings</span></button>
      </div>
    </header>
    <main className="workspace">
      <Summary username={profile.username} verified={status.verifiedSolved} practiceRange={practiceRange} lastSync={status.lastSync}/>
      {incomplete && <p className="coverage" role="note">LeetCode reports {status.reportedSolved} solves; RickyLeet has identified {status.verifiedSolved}. LeetCode only shares your 20 most recent accepted submissions publicly. {data.hosted ? 'Import your full history with your session cookie in ' : 'Add your session cookie in '}<button className="inline-link" onClick={openSettings}>Settings</button> to identify the rest.</p>}
      <section className="discovery">
        <div className="section-head">
          <div><span className="label">YOUR NEXT STEP</span><h2>Recommended problems</h2></div>
          <button className="button primary" disabled={busy || refreshing} aria-busy={refreshing} onClick={() => void reload(true)}>
            <RefreshCw size={15} className={refreshing ? 'spin' : ''}/>{refreshing ? 'Updating…' : 'Refresh recommendations'}
          </button>
        </div>
        <Filters filters={filters} tags={data.tags} onChange={applyFilters}/>
        <div className="list-meta">
          <span key={recommendations ? `${recommendations.length}-${data.catalogCount}` : listError && !loading ? 'failed' : 'loading'} className="swap">
            {recommendations ? `${recommendations.length} unsolved suggestions from ${data.catalogCount.toLocaleString()} cached problems` : listError && !loading ? 'Suggestions are unavailable right now' : 'Finding your next problems…'}
          </span>
          {filtered && <button className="link-button" onClick={() => applyFilters({})}><X size={13}/> Clear filters</button>}
        </div>
        <ProblemList items={recommendations} listRef={flip.ref} leaving={leaving} loading={loading} error={listError} activeTag={filters.tags?.[0]} catalogEmpty={!data.catalogCount}
          onFeedback={(slug, kind) => void feedback(slug, kind)} onTag={filterByTag} onRetry={() => void reload()} onClearFilters={filtered ? () => applyFilters({}) : undefined}/>
      </section>
    </main>
    <SettingsPanel open={settingsOpen} onClose={closeSettings} hosted={data.hosted} savedUsername={data.settings.username} catalogCount={data.catalogCount} catalogStatus={catalogStatus}
      draft={draft} onDraft={setDraft} session={session} onSession={setSession} action={action}
      onSave={() => void save()} onSync={() => void sync()} onRefreshCatalog={() => void refreshCatalog()} onImport={file => void importFile(file)}
      onSubmitSession={() => void submitSession()} onClearSession={clearSession} onExport={() => void exportData()}/>
    {toastView}
  </div>;
}

createRoot(document.getElementById('root')!).render(<App/>);
