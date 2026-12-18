import { useState, type FormEvent } from 'react';
import type { Family } from '../domain/types';
import { newId } from '../data/source';
import { FamilyPage } from './FamilyPage';
import type { ViewProps } from './TeacherApp';

const blank = (): Family => ({ id: newId(), name: '', guardianEmails: [], studentIds: [] });

export function FamiliesView({ snap, source, run }: ViewProps) {
  const [draft, setDraft] = useState<Family | null>(null);
  const [emails, setEmails] = useState('');
  const [preview, setPreview] = useState<Family | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [error, setError] = useState('');
  const nameOf = (id: string) => snap.students.find((s) => s.id === id)?.name ?? '?';

  if (preview) {
    return (
      <div className="stack">
        <div className="banner row between"><span>What {preview.name} sees after signing in</span><button className="btn small" onClick={() => setPreview(null)}>Back</button></div>
        <FamilyPage snap={snap} kids={snap.students.filter((s) => preview.studentIds.includes(s.id))} />
      </div>
    );
  }

  function edit(f: Family) { setDraft({ ...f }); setEmails(f.guardianEmails.join(', ')); setError(''); }
  function save(e: FormEvent) {
    e.preventDefault();
    if (!draft) return;
    const list = [...new Set(emails.split(/[\s,;]+/).map((x) => x.trim().toLowerCase()).filter(Boolean))];
    if (!draft.name.trim()) return setError('Enter the parent’s name.');
    if (!list.length || list.some((x) => !/^\S+@\S+\.\S+$/.test(x))) return setError('Enter at least one valid email. Separate several with commas.');
    if (!draft.studentIds.length) return setError('Tick at least one child.');
    const f = { ...draft, name: draft.name.trim(), guardianEmails: list };
    void run(() => source.saveFamily(f));
    setDraft(null);
  }

  return (
    <div className="stack">
      <div className="row between">
        <h2>Families</h2>
        {!draft && <button className="btn primary" onClick={() => edit(blank())}>Add family</button>}
      </div>
      <p className="hint">Parents sign in with the email you add here and see only their own children. Brothers and sisters go on one family.</p>

      {draft && (
        <form className="card stack" onSubmit={save}>
          <div className="grid">
            <label className="field"><span>Parent’s name</span><input id="f-name" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} autoFocus /></label>
            <label className="field"><span>Sign-in email(s)</span><input id="f-emails" type="text" inputMode="email" value={emails} onChange={(e) => setEmails(e.target.value)} placeholder="parent@example.com" /></label>
          </div>
          <fieldset className="stack tight">
            <legend className="eyebrow">Their children</legend>
            <div className="covers">
              {snap.students.filter((s) => s.active || draft.studentIds.includes(s.id)).map((s) => (
                <label key={s.id} className="check"><input type="checkbox" checked={draft.studentIds.includes(s.id)} onChange={(e) => setDraft({ ...draft, studentIds: e.target.checked ? [...draft.studentIds, s.id] : draft.studentIds.filter((x) => x !== s.id) })} /> {s.name}</label>
              ))}
            </div>
          </fieldset>
          {error && <p className="error">{error}</p>}
          <div className="row"><button className="btn primary">Save family</button><button type="button" className="btn" onClick={() => setDraft(null)}>Cancel</button></div>
        </form>
      )}

      {snap.families.map((f) => (
        <article key={f.id} className="card row between wrap">
          <div className="grow">
            <h3>{f.name}</h3>
            <p className="hint">{f.studentIds.map(nameOf).join(' & ')} · {f.guardianEmails.join(', ')}</p>
          </div>
          <div className="row">
            <button className="btn small" onClick={() => setPreview(f)}>Preview</button>
            <button className="btn small" onClick={() => edit(f)}>Edit</button>
            {confirm === f.id
              ? <><button className="btn small danger" onClick={() => { void run(() => source.deleteFamily(f.id)); setConfirm(null); }}>Remove access</button><button className="btn small" onClick={() => setConfirm(null)}>Keep</button></>
              : <button className="btn small" onClick={() => setConfirm(f.id)}>Remove</button>}
          </div>
        </article>
      ))}
      {!snap.families.length && !draft && <div className="card muted">No families yet. Add one so a parent can sign in.</div>}
    </div>
  );
}
