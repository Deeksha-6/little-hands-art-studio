import { useEffect, useState } from 'react';
import type { DataSource, Session } from './data/source';
import { Login } from './ui/Login';
import { TeacherApp } from './ui/TeacherApp';
import { ParentApp } from './ui/ParentApp';

export default function App({ source }: { source: DataSource }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined);

  useEffect(() => {
    const check = () => source.getSession().then(setSession, () => setSession(null));
    void check();
    return source.onSessionChange(check);
  }, [source]);

  if (session === undefined) return <div className="center muted">Loading…</div>;
  if (!session) return <Login source={source} />;
  if (session.role === 'teacher') return <TeacherApp source={source} />;
  if (session.role === 'parent') return <ParentApp source={source} email={session.email} />;
  return (
    <div className="center">
      <div className="card narrow stack">
        <h1>Not set up yet</h1>
        <p>You’re signed in as <strong>{session.email}</strong>, but this email isn’t on a family yet. Ask the teacher to add it, then sign in again.</p>
        <button className="btn" onClick={() => source.signOut()}>Sign out</button>
      </div>
    </div>
  );
}
