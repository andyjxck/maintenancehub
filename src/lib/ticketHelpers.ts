import type { TicketStatus, TicketPriority, TicketClassification, CrashSeverity } from '../types';

export const STATUS_LABELS: Record<TicketStatus, string> = {
  open: 'Open',
  reviewing: 'Reviewing',
  quoted: 'Quoted',
  approved: 'Quote Accepted',
  in_progress: 'In Progress',
  resolved: 'Resolved',
  awaiting_approval: 'Awaiting Approval',
  closed: 'Closed',
};

export const STATUS_COLORS: Record<TicketStatus, string> = {
  open: 'text-brand-400 bg-brand-400/10',
  reviewing: 'text-purple-400 bg-purple-400/10',
  quoted: 'text-amber-400 bg-amber-400/10',
  approved: 'text-emerald-400 bg-emerald-400/10',
  in_progress: 'text-blue-400 bg-blue-400/10',
  resolved: 'text-green-400 bg-green-400/10',
  awaiting_approval: 'text-orange-400 bg-orange-400/10',
  closed: 'text-surface-400 bg-surface-400/10',
};

export const STATUS_DOT_COLORS: Record<TicketStatus, string> = {
  open: 'bg-brand-400',
  reviewing: 'bg-purple-400',
  quoted: 'bg-amber-400',
  approved: 'bg-emerald-400',
  in_progress: 'bg-blue-400',
  resolved: 'bg-green-400',
  awaiting_approval: 'bg-orange-400',
  closed: 'bg-surface-400',
};

export const PRIORITY_LABELS: Record<TicketPriority, string> = {
  critical: 'Critical',
  high: 'High',
  medium: 'Medium',
  low: 'Low',
};

export const PRIORITY_COLORS: Record<TicketPriority, string> = {
  critical: 'text-red-400 bg-red-400/10',
  high: 'text-orange-400 bg-orange-400/10',
  medium: 'text-yellow-400 bg-yellow-400/10',
  low: 'text-surface-400 bg-surface-400/10',
};

export const PRIORITY_DOT_COLORS: Record<TicketPriority, string> = {
  critical: 'bg-red-400',
  high: 'bg-orange-400',
  medium: 'bg-yellow-400',
  low: 'bg-surface-400',
};

export const CLASSIFICATION_LABELS: Record<TicketClassification, string> = {
  critical_issue: 'Critical Issue',
  enhancement: 'Enhancement',
};

export const CRASH_SEVERITY_COLORS: Record<CrashSeverity, string> = {
  fatal: 'text-red-400 bg-red-400/10',
  error: 'text-orange-400 bg-orange-400/10',
  warning: 'text-yellow-400 bg-yellow-400/10',
  info: 'text-blue-400 bg-blue-400/10',
};

export const VALID_TRANSITIONS: Record<TicketStatus, TicketStatus[]> = {
  open: ['in_progress', 'quoted', 'closed'],
  reviewing: ['in_progress', 'quoted', 'closed'],
  quoted: ['approved', 'closed'],
  approved: ['in_progress', 'closed'],
  in_progress: ['awaiting_approval', 'closed'],
  resolved: ['closed'],
  awaiting_approval: ['resolved', 'closed'],
  closed: ['open'],
};

// Statuses that admins can transition to via UI buttons (hides internal states)
export const ADMIN_VISIBLE_TRANSITIONS: Record<TicketStatus, TicketStatus[]> = {
  open: ['in_progress', 'quoted', 'closed'],
  reviewing: ['in_progress', 'quoted', 'closed'],
  quoted: ['approved', 'closed'],
  approved: ['in_progress', 'closed'],
  in_progress: ['closed'],
  resolved: ['closed'],
  awaiting_approval: ['closed'],
  closed: ['open'],
};

export const PRICING_LABELS: Record<string, string> = {
  standard: 'Standard (£30/hr)',
  block_5hr: '5 Hour Block (£135)',
  block_10hr: '10 Hour Block (£250)',
};

export const PRICING_RATES = {
  standard: 30,
  block_5hr: { price: 135, hours: 5 },
  block_10hr: { price: 250, hours: 10 },
  adminFee: 30,
} as const;

export function canTransitionTo(from: TicketStatus, to: TicketStatus): boolean {
  return VALID_TRANSITIONS[from]?.includes(to) ?? false;
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency: 'GBP',
  }).format(amount);
}

export function getDueDateFromCreation(createdAt: Date, daysUntilDue = 14): Date {
  const due = new Date(createdAt);
  due.setDate(due.getDate() + daysUntilDue);
  return due;
}

/**
 * Applies billing rounding rules:
 * - 1 hour minimum
 * - After first hour, rounds up to nearest 15-minute block
 * Returns billable minutes.
 */
export function roundBillableMinutes(actualMinutes: number): number {
  if (actualMinutes <= 0) return 0;
  const minCharge = 60; // 1 hour minimum
  if (actualMinutes <= minCharge) return minCharge;
  // Round up to nearest 15-minute block above the minimum
  const overage = actualMinutes - minCharge;
  const rounded = Math.ceil(overage / 15) * 15;
  return minCharge + rounded;
}

/**
 * Calculate billable charge for standard rate using rounded minutes.
 */
export function calcStandardCharge(actualMinutes: number): { billableMinutes: number; labour: number; adminFee: number; total: number } {
  const billableMinutes = roundBillableMinutes(actualMinutes);
  const labour = (billableMinutes / 60) * PRICING_RATES.standard;
  const adminFee = PRICING_RATES.adminFee;
  return { billableMinutes, labour, adminFee, total: labour + adminFee };
}

/**
 * For block model: rounds minutes and checks if they exceed block allowance.
 * Returns { billableMinutes, overageMinutes, creditUsedMinutes }
 */
export function calcBlockUsage(
  actualMinutes: number,
  blockHours: number,
  currentCreditMinutes: number
): { billableMinutes: number; creditUsedMinutes: number; overageMinutes: number; creditExhausted: boolean } {
  const billableMinutes = roundBillableMinutes(actualMinutes);
  const blockMinutes = blockHours * 60;
  const available = currentCreditMinutes + blockMinutes;
  const overageMinutes = Math.max(0, billableMinutes - available);
  const creditUsedMinutes = Math.min(billableMinutes, available);
  return {
    billableMinutes,
    creditUsedMinutes,
    overageMinutes,
    creditExhausted: overageMinutes > 0,
  };
}
