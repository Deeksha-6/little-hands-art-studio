/** ISO calendar date, e.g. "2026-12-17". Dates are calendar days in the studio's time zone, never instants. */
export type IsoDate = string;

export type AttendanceStatus = 'present' | 'trial';
export type PaymentMethod = 'Cash' | 'Zelle' | 'Venmo' | 'Check' | 'Card' | 'Other';
export const PAYMENT_METHODS: PaymentMethod[] = ['Cash', 'Zelle', 'Venmo', 'Check', 'Card', 'Other'];

export interface Settings {
  studioName: string;
  pricePerClass: number;
  payInfo: string;
  contact: string;
  notice: string;
}

/** A recurring class, e.g. Thursdays at 17:00. A studio can run several classes on the same weekday. */
export interface ClassSlot {
  id: string;
  weekday: number; // 0 = Sunday … 6 = Saturday
  startTime: string; // "HH:MM", 24-hour
  label: string;
}

export interface Student {
  id: string;
  name: string;
  slotId: string | null;
  active: boolean;
  /** Overrides the studio price, e.g. a returning family's rate. */
  pricePerClass: number | null;
  /** Classes attended before dated tracking began. Counted as the oldest classes. */
  priorClasses: number;
  notes: string;
}

export interface Attendance {
  studentId: string;
  date: IsoDate;
  status: AttendanceStatus;
}

export interface Payment {
  id: string;
  studentId: string;
  paidOn: IsoDate | null;
  amount: number;
  classes: number;
  method: PaymentMethod;
  note: string;
  /** Class dates this payment is for. Classes it doesn't name go to the oldest unpaid classes. */
  covers: IsoDate[];
}

export interface Family {
  id: string;
  name: string;
  guardianEmails: string[];
  studentIds: string[];
}

export interface Snapshot {
  settings: Settings;
  slots: ClassSlot[];
  students: Student[];
  attendance: Attendance[];
  payments: Payment[];
  families: Family[];
}

export type Role = 'teacher' | 'parent';
