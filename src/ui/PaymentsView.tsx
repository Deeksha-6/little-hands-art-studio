import { useState, type FormEvent } from 'react';
import { formatDate, formatShort, money, plural, today } from '../domain/dates';
import { accountFor, priceOf } from '../domain/ledger';
import { PAYMENT_METHODS, type Payment } from '../domain/types';
import { newId } from '../data/source';
import type { ViewProps } from './TeacherApp';

const blank = (): Payment => ({ id: newId(), studentId: '', paidOn: today(), amount: 0, classes: 1, method: 'Zelle', note: '', covers: [] });

export function PaymentsView({ snap, source, run }: ViewProps) {
  const [draft, setDraft] = useState<Payment>(blank);
  const [amountText, setAmountText] = useState('');
  const [classesTouched, setClassesTouched] = useState(false);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('');
  const [confirm, setConfirm] = useState<string | null>(null);

  const student = snap.students.find((s) => s.id === draft.studentId);
  const price = student ? priceOf(student, snap.settings.pricePerClass) : snap.settings.pricePerClass;
  const isEdit = snap.payments.some((p) => p.id === draft.id);
  const nameOf = (id: string) => snap.students.find((s) => s.id === id)?.name ?? 'Removed student';

  // The student's recent classes, marked paid or unpaid without this payment, so its covers can be picked.
  const recent = (() => {
    if (!student) return [];
    const others = { ...snap, payments: snap.payments.filter((p) => p.id !== draft.id) };
    const a = accountFor(student, others);
    return a.attended.slice(-10).reverse().map((d) => ({ date: d, paid: a.status[d] === 'paid' }));
  })();

  function setAmount(v: string) {
    setAmountText(v);
    const n = Number(v);
    setDraft((d) => ({ ...d, amount: n, classes: classesTouched || !(n > 0) ? d.classes : Math.max(1, Math.round(n / price)) }));
  }
  function toggleCover(date: string, on: boolean) {
    setDraft((d) => {
      const covers = on ? [...new Set([...d.covers, date])].sort() : d.covers.filter((x) => x !== date);
      const classes = classesTouched ? d.classes : Math.max(covers.length, 1);
      if (!amountText) setAmountText(String(classes * price));
      return { ...d, covers, classes, amount: amountText ? d.amount : classes * price };
    });
  }
  function save(e: FormEvent) {
    e.preventDefault();
    if (!draft.studentId) return setError('Choose which student paid.');
    if (!(draft.amount > 0)) return setError('Enter the amount paid.');
    if (!(draft.classes >= 0)) return setError('Enter how many classes this pays for.');
    if (draft.covers.length > draft.classes) return setError(`You ticked ${plural(draft.covers.length, 'class', 'classes')}, but this payment covers ${plural(draft.classes, 'class', 'classes')}.`);
    const p = { ...draft, amount: Math.round(draft.amount * 100) / 100, note: draft.note.trim() };
    void run(() => source.savePayment(p));
    setDraft(blank()); setAmountText(''); setClassesTouched(false); setError('');
  }

  const list = snap.payments.filter((p) => !filter || p.studentId === filter).sort((a, b) => (b.paidOn ?? '').localeCompare(a.paidOn ?? ''));
  const owing = snap.students.map((s) => ({ s, a: accountFor(s, snap) })).filter((x) => x.a.amountDue > 0);

  return (
    <div className="stack">
      <form className="card stack" onSubmit={save}>
        <h2>{isEdit ? 'Edit payment' : 'Record a payment'}</h2>
        <div className="grid">
          <label className="field"><span>Student</span>
            <select id="p-student" value={draft.studentId} onChange={(e) => setDraft({ ...draft, studentId: e.target.value, covers: [] })}>
              <option value="">Choose a student</option>
              {[...snap.students].sort((a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name)).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
          <label className="field"><span>Date received</span><input id="p-date" type="date" value={draft.paidOn ?? ''} onChange={(e) => setDraft({ ...draft, paidOn: e.target.value || null })} /></label>
          <label className="field"><span>Amount ($)</span><input id="p-amount" type="number" min="0" step="0.01" inputMode="decimal" value={amountText} onChange={(e) => setAmount(e.target.value)} /></label>
          <label className="field"><span>Classes it pays for</span><input id="p-classes" type="number" min="0" step="1" value={draft.classes} onChange={(e) => { setClassesTouched(true); setDraft({ ...draft, classes: Math.max(0, Math.floor(Number(e.target.value) || 0)) }); }} /></label>
          <label className="field"><span>Paid by</span>
            <select id="p-method" value={draft.method} onChange={(e) => setDraft({ ...draft, method: e.target.value as Payment['method'] })}>{PAYMENT_METHODS.map((m) => <option key={m}>{m}</option>)}</select>
          </label>
          <label className="field"><span>Note</span><input id="p-note" value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} placeholder="e.g. 4-class package" /></label>
        </div>
        {recent.length > 0 && (
          <fieldset className="stack tight">
            <legend className="eyebrow">Which classes is this for? (optional)</legend>
            <div className="covers">
              {recent.map((c) => (
                <label key={c.date} className="check"><input type="checkbox" checked={draft.covers.includes(c.date)} onChange={(e) => toggleCover(c.date, e.target.checked)} /> {formatShort(c.date)} <span className={c.paid ? 'hint' : 'due-text'}>{c.paid ? 'paid' : 'unpaid'}</span></label>
              ))}
            </div>
            <p className="hint">Leave these unticked and the payment goes to the oldest unpaid classes. Anything left over counts as prepaid.</p>
          </fieldset>
        )}
        {student && <p className="hint">{student.name}’s price is {money(price)} a class.</p>}
        {error && <p className="error" role="alert">{error}</p>}
        <div className="row">
          <button className="btn primary">{isEdit ? 'Save changes' : 'Save payment'}</button>
          {isEdit && <button type="button" className="btn" onClick={() => { setDraft(blank()); setAmountText(''); setClassesTouched(false); }}>Cancel</button>}
        </div>
      </form>

      <div className="split">
        <section className="card stack">
          <div className="row between wrap">
            <h2>Payment ledger</h2>
            <label className="field inline"><span className="sr">Show</span>
              <select value={filter} onChange={(e) => setFilter(e.target.value)}>
                <option value="">All students</option>
                {snap.students.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </label>
          </div>
          {list.length ? (
            <div className="tablebox"><table>
              <thead><tr><th>Date</th><th>Student</th><th className="r">Amount</th><th className="r">Classes</th><th>For</th><th /></tr></thead>
              <tbody>{list.map((p) => (
                <tr key={p.id}>
                  <td className="nowrap">{formatDate(p.paidOn)}</td>
                  <td>{nameOf(p.studentId)}<div className="hint">{p.method !== 'Other' ? p.method : ''}{p.note ? `${p.method !== 'Other' ? ' · ' : ''}${p.note}` : ''}</div></td>
                  <td className="r">{money(p.amount)}</td>
                  <td className="r">{p.classes}</td>
                  <td className="hint">{p.covers.map(formatShort).join(', ')}</td>
                  <td className="nowrap">
                    {confirm === p.id ? (
                      <><button className="btn small danger" onClick={() => { void run(() => source.deletePayment(p.id)); setConfirm(null); }}>Delete</button> <button className="btn small" onClick={() => setConfirm(null)}>Keep</button></>
                    ) : (
                      <><button className="btn small" onClick={() => { setDraft({ ...p }); setAmountText(String(p.amount)); setClassesTouched(true); window.scrollTo({ top: 0 }); }}>Edit</button> <button className="btn small" aria-label="Delete payment" onClick={() => setConfirm(p.id)}>✕</button></>
                    )}
                  </td>
                </tr>
              ))}</tbody>
            </table></div>
          ) : <p className="muted">No payments yet.</p>}
        </section>

        <section className="card stack">
          <h2>Unpaid</h2>
          {owing.length ? owing.map(({ s, a }) => (
            <div key={s.id} className="line">
              <div><strong>{s.name}</strong><div className="hint">{[...a.dueDates.map(formatShort), ...(a.priorUnpaid ? [`${a.priorUnpaid} earlier`] : [])].join(', ')}</div></div>
              <b>{money(a.amountDue)}</b>
            </div>
          )) : <p className="muted">Everyone is paid up.</p>}
        </section>
      </div>
    </div>
  );
}
