import { describe, expect, it } from 'vitest';
import { checkProposal, isDate, type ProposalContext } from './proposal';

const ctx: ProposalContext = {
  today: '2026-12-18',
  studioPrice: 25,
  students: [
    { id: 'k', name: 'Aria', active: true, pricePerClass: null },
    { id: 'e', name: 'Theo', active: true, pricePerClass: null },
    { id: 'v', name: 'Nora', active: false, pricePerClass: 23 },
  ],
  attendance: [{ studentId: 'k', date: '2026-12-10', status: 'present' }],
  payments: [{ studentId: 'k', paidOn: '2026-12-10', amount: 25 }],
};

describe('checkProposal', () => {
  it('keeps valid changes and describes them in plain words', () => {
    const p = checkProposal({
      summary: 'Both came yesterday.', questions: [],
      actions: [
        { type: 'attendance', studentId: 'k', date: '2026-12-17', status: 'present' },
        { type: 'payment', studentId: 'k', date: '2026-12-17', amount: 25, classes: 1, covers: ['2026-12-17'], method: 'Zelle' },
      ],
    }, ctx);
    expect(p.actions.map((a) => a.description)).toEqual([
      'Mark Aria present on Thu, Dec 17',
      'Record $25 from Aria for 1 class on Thu, Dec 17, paying for Thu, Dec 17, by Zelle',
    ]);
  });

  it('drops children who are not in the records', () => {
    const p = checkProposal({ actions: [{ type: 'attendance', studentId: 'zed', date: '2026-12-17', status: 'present' }] }, ctx);
    expect(p.actions).toEqual([]);
    expect(p.skipped[0]).toMatch(/isn’t in your records/);
  });

  it('refuses impossible and future dates', () => {
    const p = checkProposal({ actions: [
      { type: 'attendance', studentId: 'k', date: '2026-02-30', status: 'present' },
      { type: 'attendance', studentId: 'e', date: '2026-12-24', status: 'present' },
    ] }, ctx);
    expect(p.actions).toEqual([]);
    expect(p.skipped).toHaveLength(2);
  });

  it('skips what the records already show', () => {
    const p = checkProposal({ actions: [
      { type: 'attendance', studentId: 'k', date: '2026-12-10', status: 'present' },
      { type: 'payment', studentId: 'k', date: '2026-12-10', amount: 25, classes: 1 },
      { type: 'setActive', studentId: 'k', active: true },
    ] }, ctx);
    expect(p.actions).toEqual([]);
  });

  it('works out classes from the child’s own price, and drops covers for classes not attended', () => {
    const p = checkProposal({ actions: [{ type: 'payment', studentId: 'v', amount: 46, covers: ['2026-12-03'] }] }, ctx);
    const a = p.actions[0].action;
    expect(a.type === 'payment' && a.classes).toBe(2);
    expect(a.type === 'payment' && a.covers).toEqual([]);
    expect(a.type === 'payment' && a.date).toBe('2026-12-18');
  });

  it('rejects amounts out of range', () => {
    const p = checkProposal({ actions: [{ type: 'payment', studentId: 'e', amount: -5 }, { type: 'payment', studentId: 'e', amount: 90000 }] }, ctx);
    expect(p.actions).toEqual([]);
  });

  it('never throws on malformed answers', () => {
    expect(checkProposal(null, ctx).questions).toHaveLength(1);
    expect(checkProposal({ actions: 'nope', questions: [1, 'Who is Zed?'] }, ctx).questions).toEqual(['Who is Zed?']);
  });

  it('validates real calendar dates', () => {
    expect(isDate('2026-12-17')).toBe(true);
    expect(isDate('2026-13-01')).toBe(false);
    expect(isDate('Dec 17')).toBe(false);
  });
});
