import type { DataSource } from '../data/source';
import { useStudio } from '../useStudio';
import { FamilyPage } from './FamilyPage';

export function ParentApp({ source, email }: { source: DataSource; email: string }) {
  const { snap, error } = useStudio(source);
  if (!snap) return <div className="center muted">{error || 'Loading your family page…'}</div>;
  return (
    <div className="shell narrow-shell">
      <header className="top">
        <div>
          <p className="eyebrow">Family page{source.kind === 'demo' ? ' · demo' : ''}</p>
          <h1>{snap.settings.studioName}</h1>
        </div>
        <button className="btn small" onClick={() => source.signOut()}>Sign out</button>
      </header>
      {error && <p className="error banner">{error}</p>}
      {snap.students.length ? <FamilyPage snap={snap} kids={snap.students} /> : (
        <div className="card"><p>No children are linked to <strong>{email}</strong> yet. Ask the teacher to check your email address.</p></div>
      )}
    </div>
  );
}
