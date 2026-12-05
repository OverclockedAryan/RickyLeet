import { RotateCcw } from 'lucide-react';

const widths = [[38, 72, 54], [44, 64, 60], [30, 78, 48], [50, 58, 66], [36, 70, 52], [42, 62, 58]];

export function ListSkeleton({ rows = 6 }: { rows?: number }) {
  return <div className="problem-list skeleton" aria-hidden="true">
    {widths.slice(0, rows).map(([title, reason, tags], index) => <div className="problem-row" key={index} style={{ animationDelay: `${index * 40}ms` }}>
      <div className="problem-main sk-stack">
        <span className="sk" style={{ width: `${title}%`, height: 15 }}/>
        <span className="sk" style={{ width: `${tags * 0.45}%`, height: 10 }}/>
        <span className="sk" style={{ width: `${reason}%`, height: 10 }}/>
      </div>
      <div className="row-side"><span className="sk" style={{ width: 84, height: 22 }}/><span className="sk" style={{ width: 170, height: 30 }}/></div>
    </div>)}
  </div>;
}

/** Shown before the first bootstrap response arrives, or with a retry action if it failed. */
export function AppSkeleton({ failed }: { failed: boolean }) {
  return <div className={`app${failed ? ' skeleton-failed' : ''}`} aria-busy={!failed}>
    <header className="header"><div className="brand"><h1>RickyLeet</h1><p>Choose the next problem with purpose.</p></div></header>
    <main className="workspace">
      {failed && <div className="boot-error" role="alert">
        <div><strong>RickyLeet couldn’t load.</strong><p>Make sure the API server is running, then try again.</p></div>
        <button className="button primary" onClick={() => window.location.reload()}><RotateCcw size={15}/> Retry</button>
      </div>}
      <div className="summary" aria-hidden="true">
        {[0, 1, 2, 3].map(index => <div className="stat" key={index}><span className="sk" style={{ width: 70, height: 9, marginBottom: 10 }}/><span className="sk" style={{ width: `${[60, 30, 50, 70][index]}%`, height: 14 }}/></div>)}
      </div>
      <div className="section-head skeleton-head" aria-hidden="true"><span className="sk" style={{ width: 220, height: 26 }}/><span className="sk" style={{ width: 190, height: 36 }}/></div>
      <ListSkeleton/>
      {!failed && <span className="sr-only" role="status">Loading RickyLeet…</span>}
    </main>
  </div>;
}
