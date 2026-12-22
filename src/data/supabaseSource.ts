import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { AttendanceStatus, ClassSlot, Family, Payment, PaymentMethod, Settings, Snapshot, Student } from '../domain/types';
import type { Proposal } from '../../supabase/functions/_shared/proposal';
import type { DataSource, Session } from './source';

/** Production storage. Every query runs as the signed-in person; the database's row-level rules decide what they get. */
export class SupabaseSource implements DataSource {
  readonly kind = 'supabase' as const;
  private db: SupabaseClient;

  constructor(url: string, anonKey: string) {
    this.db = createClient(url, anonKey, { auth: { persistSession: true, detectSessionInUrl: true } });
  }

  private ok<T>(r: { data: T | null; error: { message: string } | null }): T {
    if (r.error) throw new Error(r.error.message);
    return r.data as T;
  }

  async getSession(): Promise<Session | null> {
    const { data } = await this.db.auth.getSession();
    const email = data.session?.user.email;
    if (!email) return null;
    const { data: role } = await this.db.rpc('my_role');
    return { email, role: role === 'teacher' || role === 'parent' ? role : null };
  }
  onSessionChange(cb: () => void) {
    const { data } = this.db.auth.onAuthStateChange(() => cb());
    return () => data.subscription.unsubscribe();
  }
  async sendSignInLink(email: string) {
    const { error } = await this.db.auth.signInWithOtp({ email, options: { emailRedirectTo: window.location.origin, shouldCreateUser: true } });
    if (error) throw new Error(error.message);
  }
  async signOut() { await this.db.auth.signOut(); }

  async load(): Promise<Snapshot> {
    const [settings, slots, students, attendance, payments, families, guardians, links] = await Promise.all([
      this.db.from('settings').select('*').single(),
      this.db.from('class_slots').select('*').order('weekday').order('start_time'),
      this.db.from('students').select('*').order('name'),
      this.db.from('attendance').select('*'),
      this.db.from('payments').select('*'),
      this.db.from('families').select('*').order('name'),
      this.db.from('family_guardians').select('*'),
      this.db.from('family_students').select('*'),
    ]);
    const s = this.ok(settings);
    return {
      settings: { studioName: s.studio_name, pricePerClass: Number(s.price_per_class), payInfo: s.pay_info, contact: s.contact, notice: s.notice },
      slots: this.ok(slots).map((r) => ({ id: r.id, weekday: r.weekday, startTime: String(r.start_time).slice(0, 5), label: r.label })),
      students: this.ok(students).map((r) => ({ id: r.id, name: r.name, slotId: r.slot_id, active: r.active, pricePerClass: r.price_per_class == null ? null : Number(r.price_per_class), priorClasses: r.prior_classes, notes: r.notes })),
      attendance: this.ok(attendance).map((r) => ({ studentId: r.student_id, date: r.class_date, status: r.status })),
      payments: this.ok(payments).map((r) => ({ id: r.id, studentId: r.student_id, paidOn: r.paid_on, amount: Number(r.amount), classes: r.classes, method: r.method as PaymentMethod, note: r.note, covers: r.covers ?? [] })),
      families: this.ok(families).map((f) => ({
        id: f.id, name: f.name,
        guardianEmails: this.ok(guardians).filter((g) => g.family_id === f.id).map((g) => g.email),
        studentIds: this.ok(links).filter((l) => l.family_id === f.id).map((l) => l.student_id),
      })),
    };
  }

  async setAttendance(studentId: string, date: string, status: AttendanceStatus | null) {
    if (status) this.ok(await this.db.from('attendance').upsert({ student_id: studentId, class_date: date, status }));
    else this.ok(await this.db.from('attendance').delete().match({ student_id: studentId, class_date: date }));
  }
  async savePayment(p: Payment) {
    this.ok(await this.db.from('payments').upsert({ id: p.id, student_id: p.studentId, paid_on: p.paidOn, amount: p.amount, classes: p.classes, method: p.method, note: p.note, covers: p.covers }));
  }
  async deletePayment(id: string) { this.ok(await this.db.from('payments').delete().eq('id', id)); }
  async saveStudent(s: Student) {
    this.ok(await this.db.from('students').upsert({ id: s.id, name: s.name, slot_id: s.slotId, active: s.active, price_per_class: s.pricePerClass, prior_classes: s.priorClasses, notes: s.notes }));
  }
  async saveSlot(s: ClassSlot) { this.ok(await this.db.from('class_slots').upsert({ id: s.id, weekday: s.weekday, start_time: s.startTime, label: s.label })); }
  async deleteSlot(id: string) { this.ok(await this.db.from('class_slots').delete().eq('id', id)); }
  async saveFamily(f: Family) {
    this.ok(await this.db.from('families').upsert({ id: f.id, name: f.name }));
    // Replace the family's emails and children with the new lists.
    this.ok(await this.db.from('family_guardians').delete().eq('family_id', f.id));
    this.ok(await this.db.from('family_students').delete().eq('family_id', f.id));
    if (f.guardianEmails.length) this.ok(await this.db.from('family_guardians').insert(f.guardianEmails.map((email) => ({ family_id: f.id, email: email.toLowerCase() }))));
    if (f.studentIds.length) this.ok(await this.db.from('family_students').insert(f.studentIds.map((student_id) => ({ family_id: f.id, student_id }))));
  }
  async deleteFamily(id: string) { this.ok(await this.db.from('families').delete().eq('id', id)); }
  async saveSettings(s: Settings) {
    this.ok(await this.db.from('settings').update({ studio_name: s.studioName, price_per_class: s.pricePerClass, pay_info: s.payInfo, contact: s.contact, notice: s.notice }).eq('id', 1));
  }

  async proposeChanges(note: string): Promise<Proposal> {
    const { data, error } = await this.db.functions.invoke('ai-update', { body: { note } });
    if (error) {
      let msg = 'Claude could not read that. Try rewording it, or enter the change by hand.';
      try { msg = (await (error as { context?: Response }).context?.json())?.error ?? msg; } catch { /* keep default */ }
      throw new Error(msg);
    }
    return data as Proposal;
  }
}
