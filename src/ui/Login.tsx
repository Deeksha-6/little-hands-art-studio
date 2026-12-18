import { useState, type FormEvent } from 'react';
import type { DataSource } from '../data/source';
import { DemoSource } from '../data/demoSource';
import { demoSnapshot } from '../data/demoData';

export function Login({ source }: { source: DataSource }) {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) { setError('Enter the email address your teacher has for you.'); return; }
    setBusy(true); setError('');
    try { await source.sendSignInLink(email.trim().toLowerCase()); setSent(true); }
    catch (err) { setError(err instanceof Error ? err.message : 'The link was not sent. Try again.'); }
    finally { setBusy(false); }
  }

  return (
    <div className="center">
      <div className="card narrow stack">
        <div>
          <p className="eyebrow">Art classes</p>
          <h1>Little Hands Art Studio</h1>
        </div>
        {source instanceof DemoSource ? <DemoPicker source={source} /> : sent ? (
          <div className="stack">
            <p><strong>Check your email.</strong> We sent a sign-in link to {email}. Open it on this device.</p>
            <button className="btn" onClick={() => setSent(false)}>Use a different email</button>
          </div>
        ) : (
          <form className="stack" onSubmit={submit} noValidate>
            <p>Sign in to see class times, attendance and payments. We’ll email you a link, so there’s no password to remember.</p>
            <label className="field">
              <span>Email</span>
              <input id="email" type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </label>
            {error && <p className="error" role="alert">{error}</p>}
            <button className="btn primary" disabled={busy}>{busy ? 'Sending…' : 'Email me a sign-in link'}</button>
          </form>
        )}
      </div>
    </div>
  );
}

function DemoPicker({ source }: { source: DemoSource }) {
  const families = demoSnapshot().families;
  return (
    <div className="stack">
      <p>This is a demo with made-up families. Choose who to sign in as.</p>
      <button className="btn primary" onClick={() => source.signInAs('teacher', 'teacher@example.com')}>Sign in as the teacher</button>
      {families.map((f) => (
        <button key={f.id} className="btn" onClick={() => source.signInAs('parent', f.guardianEmails[0])}>Sign in as {f.name}, a parent</button>
      ))}
      <button className="link" onClick={() => { source.reset(); location.reload(); }}>Reset the demo data</button>
    </div>
  );
}
