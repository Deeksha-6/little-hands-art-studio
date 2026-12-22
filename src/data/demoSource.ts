import { addDays, today } from '../domain/dates';
import type { Role, Snapshot } from '../domain/types';
import { checkProposal, type Proposal } from '../../supabase/functions/_shared/proposal';
import { demoSnapshot } from './demoData';
import type { DataSource, Session } from './source';

const KEY = 'little-hands-demo-v1';

/** An in-memory stand-in for Supabase, kept in this browser. Used for demos, screenshots and tests. */
export class DemoSource implements DataSource {
  readonly kind = 'demo' as const;
  private snap: Snapshot;
  private session: Session | null = null;
  private listeners = new Set<() => void>();

  constructor() {
    let saved: Snapshot | null = null;
    try { saved = JSON.parse(localStorage.getItem(KEY) ?? 'null'); } catch { saved = null; }
    this.snap = saved ?? demoSnapshot();
    try { this.session = JSON.parse(sessionStorage.getItem(KEY + ':session') ?? 'null'); } catch { this.session = null; }
  }

  private persist() {
    try { localStorage.setItem(KEY, JSON.stringify(this.snap)); } catch { /* private mode: keep in memory */ }
  }

  /** Demo only: sign in as the teacher or as one of the demo parents, without email. */
  signInAs(role: Role, email: string) {
    this.session = { role, email };
    try { sessionStorage.setItem(KEY + ':session', JSON.stringify(this.session)); } catch { /* ignore */ }
    this.listeners.forEach((l) => l());
  }

  reset() { this.snap = demoSnapshot(); this.persist(); }

  async getSession() { return this.session; }
  onSessionChange(cb: () => void) { this.listeners.add(cb); return () => { this.listeners.delete(cb); }; }
  async sendSignInLink() { throw new Error('Demo mode has no email sign-in. Pick a role below.'); }
  async signOut() { this.session = null; try { sessionStorage.removeItem(KEY + ':session'); } catch { /* ignore */ } this.listeners.forEach((l) => l()); }

  async load(): Promise<Snapshot> {
    const s = structuredClone(this.snap);
    if (this.session?.role !== 'parent') return s;
    // Mirror the database rules: a parent gets only their own family's records.
    const fams = s.families.filter((f) => f.guardianEmails.includes(this.session!.email));
    const kids = new Set(fams.flatMap((f) => f.studentIds));
    return {
      settings: s.settings, slots: s.slots,
      students: s.students.filter((x) => kids.has(x.id)),
      attendance: s.attendance.filter((x) => kids.has(x.studentId)),
      payments: s.payments.filter((x) => kids.has(x.studentId)),
      families: fams.map((f) => ({ ...f, guardianEmails: [this.session!.email] })),
    };
  }

  private teacherOnly() { if (this.session?.role !== 'teacher') throw new Error('Only the teacher can make changes.'); }

  async setAttendance(studentId: string, date: string, status: 'present' | 'trial' | null) {
    this.teacherOnly();
    this.snap.attendance = this.snap.attendance.filter((a) => !(a.studentId === studentId && a.date === date));
    if (status) this.snap.attendance.push({ studentId, date, status });
    this.persist();
  }
  private upsert<K extends 'payments' | 'students' | 'slots' | 'families'>(key: K, item: Snapshot[K][number]) {
    this.teacherOnly();
    const list = this.snap[key] as { id: string }[];
    const i = list.findIndex((x) => x.id === item.id);
    if (i >= 0) list[i] = item; else list.push(item);
    this.persist();
  }
  private remove(key: 'payments' | 'slots' | 'families', id: string) {
    this.teacherOnly();
    (this.snap[key] as { id: string }[]) = (this.snap[key] as { id: string }[]).filter((x) => x.id !== id);
    this.persist();
  }
  async savePayment(p: Snapshot['payments'][number]) { this.upsert('payments', p); }
  async deletePayment(id: string) { this.remove('payments', id); }
  async saveStudent(s: Snapshot['students'][number]) { this.upsert('students', s); }
  async saveSlot(s: Snapshot['slots'][number]) { this.upsert('slots', s); }
  async deleteSlot(id: string) {
    this.remove('slots', id);
    this.snap.students.forEach((s) => { if (s.slotId === id) s.slotId = null; });
    this.persist();
  }
  async saveFamily(f: Snapshot['families'][number]) { this.upsert('families', f); }
  async deleteFamily(id: string) { this.remove('families', id); }
  async saveSettings(s: Snapshot['settings']) { this.teacherOnly(); this.snap.settings = s; this.persist(); }

  /**
   * Demo stand-in for Claude: understands only simple notes such as
   * "Maya and Leo came yesterday. Priya paid $50." The real app sends the note to Claude.
   */
  async proposeChanges(note: string): Promise<Proposal> {
    this.teacherOnly();
    await new Promise((r) => setTimeout(r, 500));
    const t = today();
    const lower = note.toLowerCase();
    const date = lower.includes('yesterday') ? addDays(t, -1) : t;
    const named = (text: string) => this.snap.students.filter((s) => new RegExp(`\\b${s.name.toLowerCase()}\\b`).test(text));
    const actions: Record<string, unknown>[] = [];
    for (const sentence of lower.split(/[.;\n]/)) {
      const kids = new Set(named(sentence).map((s) => s.id));
      for (const f of this.snap.families) if (new RegExp(`\\b${f.name.toLowerCase()}\\b`).test(sentence)) f.studentIds.forEach((id) => kids.add(id));
      const paid = /\$(\d+(?:\.\d+)?)/.exec(sentence);
      if (paid && kids.size) {
        const each = Number(paid[1]) / kids.size;
        kids.forEach((id) => actions.push({ type: 'payment', studentId: id, date: t, amount: each, method: /zelle/.test(sentence) ? 'Zelle' : /venmo/.test(sentence) ? 'Venmo' : /cash/.test(sentence) ? 'Cash' : 'Other' }));
      } else if (/(came|attended|present|trial)/.test(sentence)) {
        kids.forEach((id) => actions.push({ type: 'attendance', studentId: id, date, status: /trial/.test(sentence) ? 'trial' : 'present' }));
      }
    }
    const p = checkProposal({ summary: actions.length ? 'Demo mode: a simple stand-in for Claude read your note.' : '', questions: actions.length ? [] : ['Demo mode only understands notes like “Maya and Leo came yesterday. Priya paid $50.”'], actions }, {
      today: t,
      studioPrice: this.snap.settings.pricePerClass,
      students: this.snap.students.map((s) => ({ id: s.id, name: s.name, active: s.active, pricePerClass: s.pricePerClass })),
      attendance: this.snap.attendance,
      payments: this.snap.payments.map((p) => ({ studentId: p.studentId, paidOn: p.paidOn, amount: p.amount })),
    });
    return p;
  }
}
