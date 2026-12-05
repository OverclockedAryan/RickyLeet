import { useEffect, useRef, type CSSProperties } from 'react';
import { ChevronDown, Search, X } from 'lucide-react';
import type { Difficulty, SearchFilters } from '../../../shared/types';

const difficulties = ['All', 'Easy', 'Medium', 'Hard'] as const;
const searchDelay = 250;

type Props = { filters: SearchFilters; tags: string[]; onChange: (next: SearchFilters, delay?: number) => void };

export function Filters({ filters, tags, onChange }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const query = filters.query ?? '';
  const difficulty = filters.difficulties?.[0];
  const index = difficulty ? difficulties.indexOf(difficulty) : 0;

  // "/" focuses search from anywhere outside a text field or dialog.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target as HTMLElement;
      if (target.closest('input, textarea, select, [contenteditable="true"]') || document.querySelector('[role="dialog"]')) return;
      event.preventDefault();
      input.current?.focus();
      input.current?.select();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const clearSearch = () => { onChange({ ...filters, query: '' }); input.current?.focus(); };

  return <div className="controls">
    <label className="search-field">
      <Search size={17} aria-hidden="true"/>
      <input ref={input} aria-label="Search problems" placeholder="Search title, ID, or topic" value={query} autoComplete="off" spellCheck={false}
        onChange={event => onChange({ ...filters, query: event.target.value }, searchDelay)}
        onKeyDown={event => {
          if (event.key === 'Enter') onChange(filters);
          if (event.key === 'Escape') { if (query) { event.preventDefault(); onChange({ ...filters, query: '' }); } else event.currentTarget.blur(); }
        }}/>
      {query
        ? <button type="button" className="clear-search" onClick={clearSearch} aria-label="Clear search"><X size={15}/></button>
        : <kbd aria-hidden="true">/</kbd>}
    </label>
    <div className="select-wrap">
      <select aria-label="Topic filter" value={filters.tags?.[0] ?? ''} className={filters.tags?.length ? 'active' : ''} onChange={event => onChange({ ...filters, tags: event.target.value ? [event.target.value] : [] })}>
        <option value="">All topics</option>
        {tags.map(tag => <option key={tag} value={tag}>{tag}</option>)}
      </select>
      <ChevronDown size={15} aria-hidden="true"/>
    </div>
    <div className="segmented" role="group" aria-label="Difficulty filter" data-value={(difficulty ?? 'all').toLowerCase()} style={{ '--index': index } as CSSProperties}>
      <span className="segmented-thumb" aria-hidden="true"/>
      {difficulties.map(option => <button key={option} type="button" aria-pressed={option === (difficulty ?? 'All')}
        onClick={() => onChange({ ...filters, difficulties: option === 'All' ? [] : [option as Difficulty] })}>{option}</button>)}
    </div>
  </div>;
}
