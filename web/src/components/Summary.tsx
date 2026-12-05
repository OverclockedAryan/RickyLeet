import { timeAgo, useCountUp, useNow } from '../hooks';

type Props = { username: string; verified: number; practiceRange: string; lastSync?: number };

export function Summary({ username, verified, practiceRange, lastSync }: Props) {
  const count = useCountUp(verified);
  const now = useNow(30_000);
  return <section className="summary" aria-label="Profile summary">
    <div className="stat"><span className="label">PROFILE</span><strong>{username || 'Add a username in Settings'}</strong></div>
    <div className="stat"><span className="label">VERIFIED SOLVES</span><strong className="number">{count}</strong></div>
    <div className="stat"><span className="label">PRACTICE RANGE</span><strong key={practiceRange} className="swap">{practiceRange}</strong></div>
    <div className="stat"><span className="label">LAST SYNC</span>
      <strong key={lastSync ?? 0} className="swap" title={lastSync ? new Date(lastSync).toLocaleString() : undefined}>{lastSync ? timeAgo(lastSync, now) : 'Not yet synced'}</strong>
    </div>
  </section>;
}
