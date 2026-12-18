import { useState } from 'react';
import { DAYS } from '../domain/dates';
import type { ClassSlot, Settings } from '../domain/types';
import { newId } from '../data/source';
import { slotLabel } from './bits';
import type { ViewProps } from './TeacherApp';

export function SettingsView({ snap, source, run }: ViewProps) {
  const [s, setS] = useState<Settings>(snap.settings);
  const [slot, setSlot] = useState<ClassSlot>({ id: newId(), weekday: 2, startTime: '18:00', label: '' });
  const [confirm, setConfirm] = useState<string | null>(null);
  const changed = JSON.stringify(s) !== JSON.stringify(snap.settings);
  const count = (id: string) => snap.students.filter((x) => x.slotId === id && x.active).length;

  return (
    <div className="stack">
      <section className="card stack">
        <h2>Studio</h2>
        <div className="grid">
          <label className="field"><span>Studio name</span><input id="st-name" value={s.studioName} onChange={(e) => setS({ ...s, studioName: e.target.value })} /></label>
          <label className="field"><span>Price per class ($)</span><input id="st-price" type="number" min="1" step="0.01" value={s.pricePerClass} onChange={(e) => setS({ ...s, pricePerClass: Number(e.target.value) })} /></label>
        </div>
        <label className="field"><span>How to pay (parents see this next to what they owe)</span><textarea id="st-pay" value={s.payInfo} onChange={(e) => setS({ ...s, payInfo: e.target.value })} /></label>
        <label className="field"><span>Contact for questions</span><input id="st-contact" value={s.contact} onChange={(e) => setS({ ...s, contact: e.target.value })} /></label>
        <label className="field"><span>Notice for all families</span><textarea id="st-notice" value={s.notice} onChange={(e) => setS({ ...s, notice: e.target.value })} placeholder="e.g. No class on Thursday, Dec 24" /></label>
        <div className="row"><button className="btn primary" disabled={!changed || !(s.pricePerClass > 0) || !s.studioName.trim()} onClick={() => run(() => source.saveSettings({ ...s, studioName: s.studioName.trim() }))}>Save</button></div>
      </section>

      <section className="card stack">
        <h2>Class times</h2>
        <p className="hint">You can run more than one class on the same day, like Thursdays at 5:00 and 6:15.</p>
        <ul className="list">
          {snap.slots.map((sl) => (
            <li key={sl.id} className="line">
              <div><strong>{slotLabel(sl)}</strong>{sl.label && <span className="hint"> · {sl.label}</span>}<div className="hint">{count(sl.id)} enrolled</div></div>
              {confirm === sl.id
                ? <span className="row"><button className="btn small danger" onClick={() => { void run(() => source.deleteSlot(sl.id)); setConfirm(null); }}>Delete</button><button className="btn small" onClick={() => setConfirm(null)}>Keep</button></span>
                : <button className="btn small" onClick={() => setConfirm(sl.id)}>Delete</button>}
            </li>
          ))}
        </ul>
        <div className="grid">
          <label className="field"><span>Day</span><select id="sl-day" value={slot.weekday} onChange={(e) => setSlot({ ...slot, weekday: Number(e.target.value) })}>{DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}</select></label>
          <label className="field"><span>Start time</span><input id="sl-time" type="time" value={slot.startTime} onChange={(e) => setSlot({ ...slot, startTime: e.target.value })} /></label>
          <label className="field"><span>Name (optional)</span><input id="sl-label" value={slot.label} onChange={(e) => setSlot({ ...slot, label: e.target.value })} placeholder="e.g. Little ones" /></label>
        </div>
        <div className="row"><button className="btn" disabled={!slot.startTime} onClick={() => { void run(() => source.saveSlot(slot)); setSlot({ ...slot, id: newId(), label: '' }); }}>Add class time</button></div>
      </section>
    </div>
  );
}
