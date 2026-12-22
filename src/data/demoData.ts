import { addDays, lastOnWeekday, today } from '../domain/dates';
import type { Snapshot } from '../domain/types';

/**
 * Made-up families for demos and screenshots. No real children's names or payments.
 * Dates are relative to today, so the demo always looks current.
 */
export function demoSnapshot(): Snapshot {
  const t = today();
  const tue = lastOnWeekday(2, addDays(t, -1));
  const thu = lastOnWeekday(4, addDays(t, -1));
  const weeksBack = (d: string, n: number) => Array.from({ length: n }, (_, i) => addDays(d, -7 * (n - 1 - i)));
  const tues = weeksBack(tue, 6);
  const thus = weeksBack(thu, 6);

  const present = (studentId: string, dates: string[]) => dates.map((date) => ({ studentId, date, status: 'present' as const }));
  return {
    settings: { studioName: 'Little Hands Art Studio', pricePerClass: 25, payInfo: 'Zelle to the studio phone number, or cash at class.', contact: 'Text the studio with any questions.', notice: '' },
    slots: [
      { id: 'tue', weekday: 2, startTime: '18:00', label: 'Tuesday evening' },
      { id: 'thu-early', weekday: 4, startTime: '17:00', label: 'Thursday early' },
      { id: 'thu', weekday: 4, startTime: '18:15', label: 'Thursday evening' },
    ],
    students: [
      { id: 'maya', name: 'Maya', slotId: 'tue', active: true, pricePerClass: null, priorClasses: 8, notes: '' },
      { id: 'leo', name: 'Leo', slotId: 'tue', active: true, pricePerClass: null, priorClasses: 4, notes: '' },
      { id: 'aria', name: 'Aria', slotId: 'thu-early', active: true, pricePerClass: null, priorClasses: 0, notes: 'Joined after a free trial.' },
      { id: 'theo', name: 'Theo', slotId: 'thu-early', active: true, pricePerClass: null, priorClasses: 0, notes: '' },
      { id: 'nora', name: 'Nora', slotId: 'thu', active: true, pricePerClass: 23, priorClasses: 10, notes: 'Returning family rate.' },
      { id: 'sam', name: 'Sam', slotId: 'thu', active: false, pricePerClass: null, priorClasses: 6, notes: 'Paused for the winter.' },
    ],
    attendance: [
      ...present('maya', tues),
      ...present('leo', [tues[0], tues[1], tues[3], tues[4], tues[5]]),
      { studentId: 'aria', date: thus[2], status: 'trial' },
      ...present('aria', thus.slice(3)),
      { studentId: 'theo', date: thus[4], status: 'trial' },
      ...present('theo', thus.slice(5)),
      ...present('nora', thus.slice(1)),
    ],
    payments: [
      { id: 'p1', studentId: 'maya', paidOn: null, amount: 200, classes: 8, method: 'Other', note: 'Before tracking', covers: [] },
      { id: 'p2', studentId: 'maya', paidOn: tues[0], amount: 125, classes: 5, method: 'Zelle', note: '5-class package', covers: [] },
      { id: 'p3', studentId: 'leo', paidOn: null, amount: 100, classes: 4, method: 'Other', note: 'Before tracking', covers: [] },
      { id: 'p4', studentId: 'leo', paidOn: tues[1], amount: 50, classes: 2, method: 'Cash', note: '', covers: [tues[0], tues[1]] },
      { id: 'p5', studentId: 'leo', paidOn: tues[4], amount: 25, classes: 1, method: 'Cash', note: '', covers: [tues[4]] },
      { id: 'p6', studentId: 'aria', paidOn: thus[3], amount: 100, classes: 4, method: 'Venmo', note: '4-class package', covers: [] },
      { id: 'p7', studentId: 'nora', paidOn: null, amount: 230, classes: 10, method: 'Other', note: 'Before tracking', covers: [] },
      { id: 'p8', studentId: 'nora', paidOn: thus[1], amount: 115, classes: 5, method: 'Check', note: '5-class package', covers: [] },
      { id: 'p9', studentId: 'sam', paidOn: null, amount: 150, classes: 6, method: 'Other', note: '', covers: [] },
    ],
    families: [
      { id: 'f1', name: 'Priya', guardianEmails: ['priya@example.com'], studentIds: ['maya', 'leo'] },
      { id: 'f2', name: 'Daniel', guardianEmails: ['daniel@example.com'], studentIds: ['aria', 'theo'] },
      { id: 'f3', name: 'Ana', guardianEmails: ['ana@example.com'], studentIds: ['nora'] },
    ],
  };
}
