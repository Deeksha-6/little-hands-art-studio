import { formatDate, formatShort, formatTime, money, nextOnWeekday, plural, today } from '../domain/dates';
import { accountFor } from '../domain/ledger';
import type { Snapshot, Student } from '../domain/types';
import { slotLabel, slotOf, Standing } from './bits';

/** What a parent sees: their children's balance, next classes, payments and attendance. Shared by the parent app and the teacher's preview. */
export function FamilyPage({ snap, kids }: { snap: Snapshot; kids: Student[] }) {
  const accounts = kids.map((k) => ({ k, a: accountFor(k, snap) }));
  const owing = accounts.filter((x) => x.a.amountDue > 0);
  const total = owing.reduce((t, x) => t + x.a.amountDue, 0);
  const { payInfo, contact, notice } = snap.settings;

  return (
    <div className="family stack">
      {owing.length > 0 && (
        <div className="payhow stack tight">
          <span className="eyebrow">{kids.length > 1 ? 'Your family' : 'Payment due'}</span>
          <strong className="big">{money(total)} due</strong>
          {kids.length > 1 && <span>{owing.map((x) => `${x.k.name} ${money(x.a.amountDue)}`).join(' · ')}</span>}
          <p>{payInfo || 'Please check with the teacher on how to pay.'}</p>
        </div>
      )}
      {!owing.length && kids.length > 1 && <div className="good-banner"><strong>Your family is paid up.</strong></div>}
      {notice && <div className="notice"><span className="eyebrow">Notice</span><p>{notice}</p></div>}

      {accounts.map(({ k, a }) => {
        const slot = slotOf(snap, k);
        const after = a.attended.at(-1);
        const next = slot ? nextOnWeekday(slot.weekday, after && after >= today() ? after : today(), 4).filter((d) => !after || d > after) : [];
        return (
          <article key={k.id} className="card stack kid">
            <div className="row between top-align wrap">
              <div><h2 className="kidname">{k.name}</h2><p className="hint">{slotLabel(slot)}</p></div>
              <Standing account={a} big />
            </div>
            {a.amountDue > 0 && (
              <p className="due-line">{money(a.amountDue)} for {plural(-a.balanceClasses, 'class', 'classes')}: {[...a.dueDates.map((d) => formatDate(d)), ...(a.priorUnpaid ? [`${a.priorUnpaid} earlier`] : [])].join(' · ')}</p>
            )}
            {next.length > 0 && (
              <div className="stack tight">
                <span className="eyebrow">Next classes</span>
                <ul className="next">{next.map((d, i) => <li key={d}><span>{formatDate(d)}{i < a.prepaid ? <em className="tag">Prepaid</em> : null}</span><span>{formatTime(slot!.startTime)}</span></li>)}</ul>
              </div>
            )}
            <div className="metrics">
              <div><b>{a.classesUsed}</b><span>Attended</span></div>
              <div><b>{a.classesPaid}</b><span>Paid for</span></div>
              <div><b>{money(a.amountPaid)}</b><span>Total paid</span></div>
            </div>
            <div className="stack tight">
              <span className="eyebrow">Classes</span>
              <div className="chips">
                {[...a.attended].reverse().map((d) => <span key={d} className={a.status[d]}>{formatShort(d)} · {a.status[d] === 'due' ? 'payment due' : 'paid'}</span>)}
                {a.trials.map((d) => <span key={d} className="trial">{formatShort(d)} · free trial</span>)}
                {k.priorClasses > 0 && <span>+ {plural(k.priorClasses, 'class', 'classes')} earlier</span>}
              </div>
            </div>
            {snap.payments.some((p) => p.studentId === k.id) && (
              <div className="stack tight">
                <span className="eyebrow">Payments</span>
                <ul className="lines">
                  {snap.payments.filter((p) => p.studentId === k.id).sort((x, y) => (y.paidOn ?? '').localeCompare(x.paidOn ?? '')).map((p) => (
                    <li key={p.id}><span>{formatDate(p.paidOn)}{p.method !== 'Other' ? ` · ${p.method}` : ''}</span><span>{money(p.amount)} · {plural(p.classes, 'class', 'classes')}</span></li>
                  ))}
                </ul>
              </div>
            )}
          </article>
        );
      })}
      {contact && <div className="card"><span className="eyebrow">Questions?</span><p>{contact}</p></div>}
    </div>
  );
}
