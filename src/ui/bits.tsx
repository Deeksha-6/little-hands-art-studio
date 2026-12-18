import type { Account } from '../domain/ledger';
import { DAYS, formatTime, money, plural } from '../domain/dates';
import type { ClassSlot, Snapshot, Student } from '../domain/types';

export function slotLabel(slot: ClassSlot | undefined | null): string {
  if (!slot) return 'No class set';
  return `${DAYS[slot.weekday]}s, ${formatTime(slot.startTime)}`;
}

export const slotOf = (snap: Snapshot, s: Student) => snap.slots.find((x) => x.id === s.slotId);

export function Standing({ account, big }: { account: Account; big?: boolean }) {
  const cls = big ? 'pill big' : 'pill';
  if (account.amountDue > 0) return <span className={`${cls} owes`}>Owes {money(account.amountDue)}</span>;
  if (account.prepaid > 0) return <span className={`${cls} credit`}>{plural(account.prepaid, 'class', 'classes')} prepaid</span>;
  if (!account.classesUsed && !account.classesPaid) return <span className={`${cls} quiet`}>{account.trials.length ? 'Free trial' : 'New'}</span>;
  return <span className={`${cls} good`}>Paid up</span>;
}
