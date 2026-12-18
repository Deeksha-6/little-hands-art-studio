import { describe, expect, it } from 'vitest';
import { accountFor, allocate } from './ledger';
import type { Payment, Snapshot, Student } from './types';

const settings = { studioName: 'Test', pricePerClass: 25, payInfo: '', contact: '', notice: '' };
const student = (over: Partial<Student> = {}): Student => ({ id: 's1', name: 'Ava', slotId: null, active: true, pricePerClass: null, priorClasses: 0, notes: '', ...over });
const pay = (over: Partial<Payment>): Payment => ({ id: Math.random().toString(36), studentId: 's1', paidOn: '2026-10-01', amount: 25, classes: 1, method: 'Cash', note: '', covers: [], ...over });
const snap = (attended: string[], payments: Payment[], trials: string[] = []): Pick<Snapshot, 'attendance' | 'payments' | 'settings'> => ({
  settings,
  attendance: [...attended.map((date) => ({ studentId: 's1', date, status: 'present' as const })), ...trials.map((date) => ({ studentId: 's1', date, status: 'trial' as const }))],
  payments,
});

describe('allocate', () => {
  it('pays the oldest classes first when a payment names none', () => {
    const r = allocate(0, ['2026-10-06', '2026-10-13', '2026-10-20'], [{ paidOn: '2026-10-21', classes: 2, covers: [] }]);
    expect(r.dueDates).toEqual(['2026-10-20']);
    expect(r.prepaid).toBe(0);
  });

  it('honours the classes a payment names, even when an older class is unpaid', () => {
    const r = allocate(0, ['2026-10-20', '2026-10-27'], [{ paidOn: '2026-11-02', classes: 1, covers: ['2026-10-27'] }]);
    expect(r.status['2026-10-27']).toBe('paid');
    expect(r.dueDates).toEqual(['2026-10-20']);
  });

  it('spends paid classes on undated earlier classes before dated ones', () => {
    const r = allocate(3, ['2026-11-10'], [{ paidOn: null, classes: 3, covers: [] }]);
    expect(r.priorUnpaid).toBe(0);
    expect(r.dueDates).toEqual(['2026-11-10']);
  });

  it('turns leftover paid classes into prepaid credit', () => {
    const r = allocate(0, ['2026-10-29'], [{ paidOn: '2026-10-29', classes: 4, covers: [] }]);
    expect(r.dueDates).toEqual([]);
    expect(r.prepaid).toBe(3);
  });

  it('ignores a covered date the child did not attend', () => {
    const r = allocate(0, ['2026-12-01'], [{ paidOn: '2026-12-01', classes: 1, covers: ['2026-12-08'] }]);
    expect(r.status['2026-12-01']).toBe('paid');
    expect(r.prepaid).toBe(0);
  });
});

describe('accountFor', () => {
  it('does not charge for free trials', () => {
    const a = accountFor(student(), snap(['2026-12-10'], [], ['2026-11-05']));
    expect(a.trials).toEqual(['2026-11-05']);
    expect(a.amountDue).toBe(25);
  });

  it('uses a student price when one is set', () => {
    const a = accountFor(student({ pricePerClass: 23 }), snap(['2026-10-29'], []));
    expect(a.amountDue).toBe(23);
  });

  it('agrees with the allocation: amount due equals unpaid classes times price', () => {
    const a = accountFor(student({ priorClasses: 2 }), snap(['2026-10-06', '2026-10-13', '2026-10-20'], [pay({ classes: 3, amount: 75 })]));
    expect(a.balanceClasses).toBe(-2);
    expect(a.dueDates.length + a.priorUnpaid).toBe(2);
    expect(a.amountDue).toBe(50);
  });

  // A real case from the studio, with the names left out: two boys, paid one class at a time, one class missed in the middle.
  it('settles a fall term paid class by class', () => {
    const classes = ['2026-09-29', '2026-10-06', '2026-10-13', '2026-10-20', '2026-10-27', '2026-11-10', '2026-12-01', '2026-12-08'];
    const payments = [
      pay({ paidOn: '2026-10-07', amount: 50, classes: 2, covers: ['2026-09-29', '2026-10-06'] }),
      pay({ paidOn: '2026-10-14', covers: ['2026-10-13'] }),
      pay({ paidOn: '2026-10-21', covers: ['2026-10-20'] }),
      pay({ paidOn: '2026-11-02', covers: ['2026-10-27'] }),
      pay({ paidOn: '2026-11-16', covers: ['2026-11-10'] }),
      pay({ paidOn: '2026-12-01', covers: ['2026-12-01'] }),
    ];
    const before = accountFor(student(), snap(classes, payments));
    expect(before.dueDates).toEqual(['2026-12-08']);
    const after = accountFor(student(), snap(classes, [...payments, pay({ paidOn: '2026-12-10', covers: ['2026-12-08'] })]));
    expect(after.amountDue).toBe(0);
    expect(after.prepaid).toBe(0);
  });
});
