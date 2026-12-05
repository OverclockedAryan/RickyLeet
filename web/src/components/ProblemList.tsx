import type { CSSProperties, Ref } from 'react';
import { Check, CircleAlert, Clock, ExternalLink, RotateCcw, SearchX } from 'lucide-react';
import type { Recommendation } from '../../../shared/types';
import { ListSkeleton } from './Skeleton';

export type Feedback = 'solved' | 'skipped';
/** Rows marked Solved or Skip: `saved` once the server has the change. */
export type Leaving = ReadonlyMap<string, { action: Feedback; saved: boolean }>;

type Props = {
  items: Recommendation[] | null;
  listRef: Ref<HTMLDivElement>;
  leaving: Leaving;
  loading: boolean;
  error: string;
  activeTag?: string;
  catalogEmpty: boolean;
  onFeedback: (slug: string, action: Feedback) => void;
  onTag: (tag: string) => void;
  onRetry: () => void;
  onClearFilters?: () => void;
};

export function ProblemList({ items, listRef, leaving, loading, error, activeTag, catalogEmpty, onFeedback, onTag, onRetry, onClearFilters }: Props) {
  // The skeleton means a request is pending; a failed first search shows why, with a retry.
  if (!items) return error && !loading
    ? <div className="empty failed" role="alert">
      <CircleAlert size={22} aria-hidden="true"/>
      <p>Suggestions couldn’t load: {error}</p>
      <button className="button subtle" onClick={onRetry}><RotateCcw size={14}/> Try again</button>
    </div>
    : <ListSkeleton/>;
  if (!items.length) return <div className="empty">
    <SearchX size={22} aria-hidden="true"/>
    <p>{catalogEmpty ? 'Refresh the catalog in Settings to load problems.' : 'No unsolved problems match these filters.'}</p>
    {onClearFilters && <button className="button subtle" onClick={onClearFilters}>Clear filters</button>}
  </div>;
  return <div ref={listRef} className={`problem-list${loading ? ' is-loading' : ''}`} aria-busy={loading}>
    {items.map((item, index) => <ProblemRow key={item.problem.slug} item={item} index={index} leaving={leaving.get(item.problem.slug)?.action} activeTag={activeTag} onFeedback={onFeedback} onTag={onTag}/>)}
  </div>;
}

type RowProps = { item: Recommendation; index: number; leaving?: Feedback; activeTag?: string; onFeedback: Props['onFeedback']; onTag: Props['onTag'] };

function ProblemRow({ item, index, leaving, activeTag, onFeedback, onTag }: RowProps) {
  const { problem } = item;
  const url = `https://leetcode.com/problems/${problem.slug}/`;
  const chance = Math.round(item.probability * 100);
  // The shell collapses its grid row to 0 when the problem is marked, so rows below glide up.
  return <div className={`row-shell${leaving ? ' leaving' : ''}`} data-action={leaving} data-flip={problem.slug} inert={!!leaving} style={{ '--i': Math.min(index, 12) } as CSSProperties}>
    <div className="row-clip">
      <article className={`problem-row ${problem.difficulty.toLowerCase()}`} aria-label={problem.title}>
        <div className="problem-main">
          <div className="problem-heading">
            <span className="problem-id">#{problem.id}</span>
            <h3><a className="problem-title" href={url} target="_blank" rel="noopener noreferrer">{problem.title}</a></h3>
            <span className={`difficulty ${problem.difficulty.toLowerCase()}`}>{problem.difficulty}</span>
          </div>
          <div className="tags">
            {problem.tags.slice(0, 3).map(tag => <button key={tag} type="button" className={`tag${tag === activeTag ? ' active' : ''}`} aria-pressed={tag === activeTag}
              title={tag === activeTag ? 'Show all topics' : `Show only ${tag}`} onClick={() => onTag(tag)}>{tag}</button>)}
          </div>
          <p>{item.reason}</p>
        </div>
        <div className="row-side">
          <div className="chance" title={`Predicted solve chance ${chance}%, about ${item.estimatedMinutes} minutes`}>
            <div className="chance-top"><span>{chance}%</span><span className="chance-time"><Clock size={11} aria-hidden="true"/>{item.estimatedMinutes}m</span></div>
            <div className="chance-bar" role="meter" aria-label="Predicted solve chance" aria-valuenow={chance} aria-valuemin={0} aria-valuemax={100}><i style={{ '--p': item.probability } as CSSProperties}/></div>
          </div>
          <div className="row-actions">
            <a href={url} target="_blank" rel="noopener noreferrer" aria-label={`Open ${problem.title} on LeetCode`}><ExternalLink size={14}/> Open</a>
            <button className="solve" onClick={() => onFeedback(problem.slug, 'solved')}><Check size={14}/> Solved</button>
            <button onClick={() => onFeedback(problem.slug, 'skipped')}>Skip</button>
          </div>
        </div>
      </article>
    </div>
  </div>;
}
