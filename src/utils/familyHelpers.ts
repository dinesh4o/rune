import type {FamilyMember, Transaction} from '../types';

export const FAMILY_MEMBER_COLORS = [
  '#37577A',
  '#22C55E',
  '#38BDF8',
  '#C084FC',
  '#F472B6',
  '#FB923C',
];

export interface ResolvedMember {
  id: string;
  name: string;
  firstName: string;
  initials: string;
  color: string;
}

export function getMemberColor(index: number): string {
  return FAMILY_MEMBER_COLORS[index % FAMILY_MEMBER_COLORS.length];
}

export function getMemberInitials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .map((p) => p[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() || 'FM'
  );
}

export function resolveTransactionMember(
  tx: Transaction,
  members: FamilyMember[],
): ResolvedMember | null {
  if (!tx.memberId && !tx.sharedWithFamily && tx.workspace !== 'family') {
    return null;
  }
  const idx = tx.memberId
    ? members.findIndex((m) => m.id === tx.memberId)
    : members.length > 0
    ? 0
    : -1;
  if (idx < 0) return null;
  const member = members[idx];
  return {
    id: member.id,
    name: member.name,
    firstName: member.name.split(/\s+/)[0] || member.name,
    initials: getMemberInitials(member.name),
    color: getMemberColor(idx),
  };
}
