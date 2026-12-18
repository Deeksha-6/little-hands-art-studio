import { useState } from 'react';
import type { DataSource } from '../data/source';
import { useStudio } from '../useStudio';
import { studioTotals } from '../domain/ledger';
import { money } from '../domain/dates';
import { AskClaude } from './AskClaude';
import { AttendanceView } from './AttendanceView';
import { StudentsView } from './StudentsView';
import { PaymentsView } from './PaymentsView';
import { FamiliesView } from './FamiliesView';
import { SettingsView } from './SettingsView';

const TABS = [
  { id: 'attendance', label: 'Attendance' },
  { id: 'students', label: 'Students' },
  { id: 'payments', label: 'Payments' },
  { id: 'families', label: 'Families' },
  { id: 'settings', label: 'Settings' },
] as const;
type Tab = (typeof TABS)[number]['id'];

export function TeacherApp({ source }: { source: DataSource }) {
  const { snap, error, saving, run, reload } = useStudio(source);
  const [tab, setTab] = useState<Tab>('attendance');

  if (!snap) return <div className="center muted">{error || 'Loading your records…'}</div>;
  const totals = studioTotals(snap);
  const props = { snap, source, run };

  return (
    <div className="shell">
      <header className="top">
        <div>
          <p className="eyebrow">{source.kind === 'demo' ? 'Demo · made-up families' : 'Teacher'}</p>
          <h1>{snap.settings.studioName}</h1>
        </div>
        <div className="row">
          <span className={`saved ${saving ? 'busy' : ''}`}>{saving ? 'Saving…' : 'Saved'}</span>
          <button className="btn small" onClick={() => source.signOut()}>Sign out</button>
        </div>
      </header>

      <section className="stats" aria-label="Summary">
        <div className="stat"><span className="eyebrow">Collected</span><b>{money(totals.collected)}</b></div>
        <div className="stat owed"><span className="eyebrow">Owed to you</span><b>{money(totals.owed)}</b></div>
        <div className="stat"><span className="eyebrow">Enrolled</span><b>{totals.active}</b></div>
      </section>

      {error && <p className="error banner" role="alert">{error}</p>}

      <AskClaude {...props} onApplied={reload} />

      <nav className="tabs" role="tablist">
        {TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} className="tab" onClick={() => setTab(t.id)}>{t.label}</button>
        ))}
      </nav>

      <main>
        {tab === 'attendance' && <AttendanceView {...props} />}
        {tab === 'students' && <StudentsView {...props} />}
        {tab === 'payments' && <PaymentsView {...props} />}
        {tab === 'families' && <FamiliesView {...props} />}
        {tab === 'settings' && <SettingsView {...props} />}
      </main>
    </div>
  );
}

export interface ViewProps {
  snap: import('../domain/types').Snapshot;
  source: DataSource;
  run: (change: () => Promise<void>) => Promise<void>;
}
