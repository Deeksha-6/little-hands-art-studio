import { useState, type FormEvent } from 'react';
import { formatShort, money } from '../domain/dates';
import { accountFor } from '../domain/ledger';
import type { Student } from '../domain/types';
import { newId } from '../data/source';
import { slotLabel, slotOf, Standing } from './bits';
import type { ViewProps } from './TeacherApp';

const blank = (): Student => ({ id: newId(), name: '', slotId: null, active: true, pricePerClass: null, priorClasses: 0, notes: '' });

export function StudentsView({ snap, source, run }: ViewProps) {
  const [draft, setDraft] = useState<Student | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [error, setError] = useState('');
  const sorted = [...snap.students].sort((a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name));

  function save(e: FormEvent) {
    e.preventDefault();
    if (!draft) return;
    if (!draft.name.trim()) { setError('Enter the student’s name.'); return; }
    const s = { ...draft, name: draft.name.trim(), notes: draft.notes.trim() };
    void run(() => source.saveStudent(s));
    setDraft(null); setError('');
  }

  return (
    <div className="stack">
      <div className="row between">
        <h2>{sorted.filter((s) => s.active).length} enrolled</h2>
        {!draft && <button className="btn primary" onClick={() => setDraft(blank())}>Add student</button>}
      </div>

      {draft && (
        <form className="card stack" onSubmit={save}>
          <h2>{snap.students.some((s) => s.id === draft.id) ? `Edit ${draft.name}` : 'Add a student'}</h2>
          <div className="grid">
            <label className="field"><span>Name</span><input id="s-name" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} autoFocus /></label>
            <label className="field"><span>Class</span>
              <select id="s-slot" value={draft.slotId ?? ''} onChange={(e) => setDraft({ ...draft, slotId: e.target.value || null })}>
                <option value="">No regular class</option>
                {snap.slots.map((sl) => <option key={sl.id} value={sl.id}>{slotLabel(sl)}{sl.label ? ` · ${sl.label}` : ''}</option>)}
              </select>
            </label>
            <label className="field"><span>Price per class</span>
              <input id="s-price" type="number" min="0" step="0.01" placeholder={`Studio price, ${money(snap.settings.pricePerClass)}`} value={draft.pricePerClass ?? ''} onChange={(e) => setDraft({ ...draft, pricePerClass: e.target.value === '' ? null : Number(e.target.value) })} />
            </label>
            <label className="field"><span>Classes before tracking</span>
              <input id="s-prior" type="number" min="0" step="1" value={draft.priorClasses} onChange={(e) => setDraft({ ...draft, priorClasses: Math.max(0, Math.floor(Number(e.target.value) || 0)) })} />
            </label>
          </div>
          <label className="check"><input id="s-active" type="checkbox" checked={draft.active} onChange={(e) => setDraft({ ...draft, active: e.target.checked })} /> Currently enrolled</label>
          <label className="field"><span>Notes (only you see these)</span><textarea id="s-notes" value={draft.notes} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} /></label>
          {error && <p className="error">{error}</p>}
          <div className="row"><button className="btn primary">Save</button><button type="button" className="btn" onClick={() => { setDraft(null); setError(''); }}>Cancel</button></div>
        </form>
      )}

      <div className="cards">
        {sorted.map((s) => {
          const a = accountFor(s, snap);
          const isOpen = open === s.id;
          return (
            <article key={s.id} className={`card stack ${s.active ? '' : 'faded'}`}>
              <div className="row between top-align">
                <div>
                  <h3>{s.name}</h3>
                  <p className="hint">{slotLabel(slotOf(snap, s))}{s.active ? '' : ' · paused'}</p>
                </div>
                <Standing account={a} />
              </div>
              <div className="metrics">
                <div><b>{a.classesUsed}</b><span>Attended</span></div>
                <div><b>{a.classesPaid}</b><span>Paid for</span></div>
                <div><b>{money(a.amountPaid)}</b><span>Total paid</span></div>
              </div>
              {s.notes && <p className="hint">{s.notes}</p>}
              <div className="row">
                <button className="btn small" onClick={() => setDraft({ ...s })}>Edit</button>
                <button className="btn small" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : s.id)}>{isOpen ? 'Hide classes' : 'Classes'}</button>
              </div>
              {isOpen && (
                <div className="chips">
                  {s.priorClasses > 0 && <span className={a.priorUnpaid ? 'due' : ''}>{s.priorClasses} earlier{a.priorUnpaid ? ` · ${a.priorUnpaid} unpaid` : ''}</span>}
                  {a.trials.map((d) => <span key={d} className="trial">{formatShort(d)} · trial</span>)}
                  {a.attended.map((d) => <span key={d} className={a.status[d]}>{formatShort(d)}{a.status[d] === 'due' ? ' · due' : ''}</span>)}
                  {!a.attended.length && !a.trials.length && !s.priorClasses && <span>No classes yet</span>}
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
