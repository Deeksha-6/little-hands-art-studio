import { useState } from 'react';
import { addDays, formatDate, lastOnWeekday, today, weekdayOf } from '../domain/dates';
import { accountFor } from '../domain/ledger';
import type { AttendanceStatus } from '../domain/types';
import { slotLabel, Standing } from './bits';
import type { ViewProps } from './TeacherApp';

/** Most recent class day on or before today, so the screen opens on the class just taught. */
function latestClassDay(weekdays: number[]): string {
  const t = today();
  const days = weekdays.length ? weekdays : [weekdayOf(t)];
  return days.map((w) => lastOnWeekday(w, t)).sort().at(-1)!;
}

export function AttendanceView({ snap, source, run }: ViewProps) {
  const [date, setDate] = useState(() => latestClassDay([...new Set(snap.slots.map((s) => s.weekday))]));
  const [extra, setExtra] = useState('');
  const w = weekdayOf(date);
  const slots = snap.slots.filter((s) => s.weekday === w).sort((a, b) => a.startTime.localeCompare(b.startTime));
  const marked = snap.attendance.filter((a) => a.date === date);
  const statusOf = (id: string) => marked.find((a) => a.studentId === id)?.status ?? null;

  const groups = slots.map((slot) => ({ slot, kids: snap.students.filter((s) => s.slotId === slot.id && (s.active || statusOf(s.id))) }));
  const shown = new Set(groups.flatMap((g) => g.kids.map((k) => k.id)));
  const visitors = snap.students.filter((s) => !shown.has(s.id) && statusOf(s.id));
  const others = snap.students.filter((s) => !shown.has(s.id) && !statusOf(s.id) && s.active);
  const isFuture = date > today();

  const set = (id: string, status: AttendanceStatus | null) => run(() => source.setAttendance(id, date, status));

  const Row = ({ id }: { id: string }) => {
    const s = snap.students.find((x) => x.id === id)!;
    const cur = statusOf(id);
    return (
      <li className="att">
        <div className="grow">
          <strong>{s.name}</strong>
          <div><Standing account={accountFor(s, snap)} /></div>
        </div>
        <div className="seg" role="group" aria-label={`Attendance for ${s.name}`}>
          <button aria-pressed={cur === 'present'} className={cur === 'present' ? 'on present' : ''} onClick={() => set(id, 'present')}>Present</button>
          <button aria-pressed={cur === 'trial'} className={cur === 'trial' ? 'on trial' : ''} onClick={() => set(id, 'trial')}>Trial</button>
          <button aria-pressed={!cur} className={!cur ? 'on' : ''} onClick={() => set(id, null)}>Absent</button>
        </div>
      </li>
    );
  };

  return (
    <div className="stack">
      <div className="card row between wrap">
        <button className="btn small" onClick={() => setDate(addDays(date, -1))} aria-label="Previous day">‹</button>
        <label className="field grow center-text">
          <span className="sr">Class date</span>
          <input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
          <strong>{formatDate(date, true)}</strong>
        </label>
        <button className="btn small" onClick={() => setDate(addDays(date, 1))} aria-label="Next day">›</button>
      </div>
      {isFuture && <p className="hint">This class hasn’t happened yet.</p>}

      {groups.map(({ slot, kids }) => (
        <section key={slot.id} className="card stack">
          <div className="row between">
            <h2>{slotLabel(slot)}</h2>
            {kids.length > 0 && !isFuture && (
              <button className="btn small" onClick={() => run(async () => { for (const k of kids) if (!statusOf(k.id)) await source.setAttendance(k.id, date, 'present'); })}>Mark all present</button>
            )}
          </div>
          {kids.length ? <ul className="list">{kids.map((k) => <Row key={k.id} id={k.id} />)}</ul> : <p className="muted">Nobody is enrolled in this class.</p>}
        </section>
      ))}

      {!slots.length && <div className="card"><p className="muted">No class is scheduled on this day. Add a make-up student below, or set up class times in Settings.</p></div>}

      {visitors.length > 0 && (
        <section className="card stack"><h2>Make-up classes</h2><ul className="list">{visitors.map((k) => <Row key={k.id} id={k.id} />)}</ul></section>
      )}

      {others.length > 0 && !isFuture && (
        <div className="card row wrap">
          <label className="field grow">
            <span>Add a make-up or visiting student</span>
            <select value={extra} onChange={(e) => setExtra(e.target.value)}>
              <option value="">Choose a student</option>
              {others.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
          <button className="btn" disabled={!extra} onClick={() => { void set(extra, 'present'); setExtra(''); }}>Mark present</button>
        </div>
      )}
    </div>
  );
}
