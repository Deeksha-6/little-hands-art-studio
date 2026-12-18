import { useState } from 'react';
import { today } from '../domain/dates';
import { newId } from '../data/source';
import { checkProposal, type Proposal } from '../../supabase/functions/_shared/proposal';
import type { ViewProps } from './TeacherApp';

/**
 * Plain-English updates. The note goes to Claude (via the ai-update edge function), which proposes
 * changes. The teacher sees each change in words and approves before anything is written.
 */
export function AskClaude({ snap, source, run, onApplied }: ViewProps & { onApplied: () => Promise<void> }) {
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [plan, setPlan] = useState<Proposal | null>(null);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');

  async function preview() {
    setError(''); setDone(''); setPlan(null);
    if (!note.trim()) { setError('Write what happened first.'); return; }
    setBusy(true);
    try { setPlan(await source.proposeChanges(note.trim())); }
    catch (e) { setError(e instanceof Error ? e.message : 'Claude could not read that.'); }
    finally { setBusy(false); }
  }

  async function apply() {
    if (!plan) return;
    // Check again against the records as they are now; they may have changed since the preview.
    const fresh = checkProposal({ summary: plan.summary, questions: [], actions: plan.actions.map((a) => a.action) }, {
      today: today(),
      studioPrice: snap.settings.pricePerClass,
      students: snap.students.map((s) => ({ id: s.id, name: s.name, active: s.active, pricePerClass: s.pricePerClass })),
      attendance: snap.attendance,
      payments: snap.payments.map((p) => ({ studentId: p.studentId, paidOn: p.paidOn, amount: p.amount })),
    });
    const n = fresh.actions.length;
    await run(async () => {
      for (const { action: a } of fresh.actions) {
        const s = snap.students.find((x) => x.id === a.studentId)!;
        if (a.type === 'attendance') await source.setAttendance(a.studentId, a.date, a.status === 'absent' ? null : a.status);
        else if (a.type === 'payment') await source.savePayment({ id: newId(), studentId: a.studentId, paidOn: a.date, amount: a.amount, classes: a.classes, covers: a.covers, method: a.method as never, note: a.note });
        else if (a.type === 'setActive') await source.saveStudent({ ...s, active: a.active });
        else if (a.type === 'setPrice') await source.saveStudent({ ...s, pricePerClass: a.pricePerClass });
      }
    });
    await onApplied();
    setPlan(null); setNote('');
    setDone(n ? `Saved ${n} ${n === 1 ? 'change' : 'changes'}. Family pages show them straight away.` : 'Nothing new to save. Your records already had all of that.');
  }

  return (
    <section className="card stack ask" aria-labelledby="ask-title">
      <div>
        <h2 id="ask-title">Tell Claude what happened</h2>
        <p className="hint">For example: “Aria and Theo came yesterday. Daniel paid $50 by Zelle.” You’ll see every change before anything is saved.</p>
      </div>
      <label className="sr" htmlFor="ask-note">What happened</label>
      <textarea id="ask-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Who came, who paid, who’s pausing…" />
      <div className="row">
        <button className="btn primary" disabled={busy} onClick={preview}>{busy ? 'Reading…' : 'Preview changes'}</button>
        {source.kind === 'demo' && <span className="hint">Demo mode uses a simple stand-in for Claude.</span>}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {done && <p className="good-banner">{done}</p>}
      {plan && (
        <div className="stack">
          {plan.summary && <p>{plan.summary}</p>}
          {plan.questions.length > 0 && (
            <div className="notice stack tight"><strong>Claude needs to check</strong>{plan.questions.map((q) => <span key={q}>{q}</span>)}<span className="hint">Add the answer to your note and preview again.</span></div>
          )}
          {plan.actions.length > 0 && <ol className="changes">{plan.actions.map((a, i) => <li key={i}>{a.description}</li>)}</ol>}
          {plan.skipped.length > 0 && <p className="hint">Left out: {plan.skipped.join(' · ')}</p>}
          <div className="row">
            {plan.actions.length > 0 && <button className="btn primary" onClick={apply}>Save {plan.actions.length} {plan.actions.length === 1 ? 'change' : 'changes'}</button>}
            <button className="btn" onClick={() => setPlan(null)}>{plan.actions.length ? 'Discard' : 'Close'}</button>
          </div>
        </div>
      )}
    </section>
  );
}
