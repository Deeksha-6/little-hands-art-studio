import type { AttendanceStatus, ClassSlot, Family, IsoDate, Payment, Role, Settings, Snapshot, Student } from '../domain/types';
import type { Proposal } from '../../supabase/functions/_shared/proposal';

export interface Session {
  email: string;
  role: Role | null; // null: signed in, but not a teacher or a listed parent
}

/**
 * Everything the screens need from storage. Two implementations:
 * SupabaseSource (production) and DemoSource (in-memory, for demos and screenshots).
 * Screens never talk to Supabase directly, so the UI can be shown without a backend.
 */
export interface DataSource {
  readonly kind: 'supabase' | 'demo';
  getSession(): Promise<Session | null>;
  onSessionChange(cb: () => void): () => void;
  sendSignInLink(email: string): Promise<void>;
  signOut(): Promise<void>;

  load(): Promise<Snapshot>;

  setAttendance(studentId: string, date: IsoDate, status: AttendanceStatus | null): Promise<void>;
  savePayment(p: Payment): Promise<void>;
  deletePayment(id: string): Promise<void>;
  saveStudent(s: Student): Promise<void>;
  saveSlot(s: ClassSlot): Promise<void>;
  deleteSlot(id: string): Promise<void>;
  saveFamily(f: Family): Promise<void>;
  deleteFamily(id: string): Promise<void>;
  saveSettings(s: Settings): Promise<void>;

  /** Turns the teacher's note into proposed changes. Nothing is saved. */
  proposeChanges(note: string): Promise<Proposal>;
}

export const newId = () => crypto.randomUUID();
