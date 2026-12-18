import type { IsoDate, Payment, Snapshot, Student } from './types';

export type ClassPayState = 'paid' | 'due';

export interface Account {
  studentId: string;
  pricePerClass: number;
  attended: IsoDate[]; // dated, paid-for classes (trials excluded), oldest first
  trials: IsoDate[];
  classesUsed: number; // priorClasses + attended
  classesPaid: number;
  amountPaid: number;
  /** Positive: prepaid classes left. Negative: classes owed. */
  balanceClasses: number;
  amountDue: number;
  status: Record<IsoDate, ClassPayState>;
  dueDates: IsoDate[];
  priorUnpaid: number;
  prepaid: number;
}

export const priceOf = (s: Pick<Student, 'pricePerClass'>, studioPrice: number) =>
  s.pricePerClass != null && s.pricePerClass > 0 ? s.pricePerClass : studioPrice;

/**
 * Works out which classes each payment paid for.
 *
 * Balances are never stored. They are derived from attendance and payments every time,
 * so they cannot drift from the records they come from.
 *
 * 1. Payments are taken oldest first. A payment pays the attended classes it names in `covers`.
 * 2. Classes it doesn't name join a pool of unassigned paid classes.
 * 3. The pool pays undated classes from before tracking first, then the oldest unpaid dated classes.
 * 4. Whatever is left in the pool is prepaid credit for upcoming classes.
 */
export function allocate(priorClasses: number, attended: IsoDate[], payments: Pick<Payment, 'paidOn' | 'classes' | 'covers'>[]) {
  const status: Record<IsoDate, ClassPayState> = {};
  const attendedSet = new Set(attended);
  let pool = 0;
  const ordered = [...payments].sort((a, b) => (a.paidOn ?? '').localeCompare(b.paidOn ?? ''));
  for (const p of ordered) {
    let left = Math.max(0, Math.floor(p.classes));
    for (const d of p.covers) {
      if (left > 0 && attendedSet.has(d) && !status[d]) {
        status[d] = 'paid';
        left--;
      }
    }
    pool += left;
  }
  const priorUnpaid = Math.max(0, priorClasses - pool);
  pool = Math.max(0, pool - priorClasses);
  const dueDates: IsoDate[] = [];
  for (const d of [...attended].sort()) {
    if (status[d]) continue;
    if (pool > 0) {
      status[d] = 'paid';
      pool--;
    } else {
      status[d] = 'due';
      dueDates.push(d);
    }
  }
  return { status, dueDates, priorUnpaid, prepaid: pool };
}

export function accountFor(student: Student, snap: Pick<Snapshot, 'attendance' | 'payments' | 'settings'>): Account {
  const mine = snap.attendance.filter((a) => a.studentId === student.id);
  const attended = mine.filter((a) => a.status === 'present').map((a) => a.date).sort();
  const trials = mine.filter((a) => a.status === 'trial').map((a) => a.date).sort();
  const payments = snap.payments.filter((p) => p.studentId === student.id);
  const price = priceOf(student, snap.settings.pricePerClass);
  const classesPaid = payments.reduce((t, p) => t + Math.max(0, Math.floor(p.classes)), 0);
  const amountPaid = payments.reduce((t, p) => t + p.amount, 0);
  const classesUsed = student.priorClasses + attended.length;
  const balanceClasses = classesPaid - classesUsed;
  const al = allocate(student.priorClasses, attended, payments);
  return {
    studentId: student.id,
    pricePerClass: price,
    attended,
    trials,
    classesUsed,
    classesPaid,
    amountPaid: Math.round(amountPaid * 100) / 100,
    balanceClasses,
    amountDue: balanceClasses < 0 ? Math.round(-balanceClasses * price * 100) / 100 : 0,
    status: al.status,
    dueDates: al.dueDates,
    priorUnpaid: al.priorUnpaid,
    prepaid: al.prepaid,
  };
}

export function studioTotals(snap: Snapshot) {
  const collected = snap.payments.reduce((t, p) => t + p.amount, 0);
  const owed = snap.students.reduce((t, s) => t + accountFor(s, snap).amountDue, 0);
  return { collected: Math.round(collected * 100) / 100, owed: Math.round(owed * 100) / 100, active: snap.students.filter((s) => s.active).length };
}
