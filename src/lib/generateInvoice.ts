import { format } from 'date-fns';
import { createInvoice } from '../hooks/useInvoices';
import { updateTicket } from '../hooks/useTickets';
import { getClient, addClientCredit } from '../hooks/useClients';
import {
  PRICING_RATES,
  calcStandardCharge,
  roundBillableMinutes,
  getDueDateFromCreation,
} from './ticketHelpers';
import type { Ticket } from '../types';

export interface GenerateInvoiceResult {
  invoiceId: string;
}

export async function generateInvoiceForTicket(
  ticket: Ticket,
  quoteId?: string,
  { skipCreditWrite = false }: { skipCreditWrite?: boolean } = {},
): Promise<GenerateInvoiceResult> {
  // Idempotency guard — prevent double-invoicing from rapid clicks or retries
  if (ticket.invoiceId) {
    return { invoiceId: ticket.invoiceId };
  }
  if (ticket.status !== 'awaiting_approval') {
    throw new Error(`Ticket is not awaiting approval (status: ${ticket.status})`);
  }

  const now = new Date();
  const model = ticket.pricingModel ?? 'standard';

  // Use timeSpentMinutes stored on the ticket — avoids querying md_time_logs (client has no access)
  const rawBillableMinutes = ticket.timeSpentMinutes ?? 0;
  const billableMinutes = roundBillableMinutes(rawBillableMinutes);

  let grossAmount = 0;
  let creditApplied = 0;
  let finalAmount = 0;
  const lineItems: { description: string; quantity: number; unitPrice: number; total: number }[] = [];

  if (model === 'block_5hr' || model === 'block_10hr') {
    const blockHours = model === 'block_5hr' ? PRICING_RATES.block_5hr.hours : PRICING_RATES.block_10hr.hours;
    const blockPrice = model === 'block_5hr' ? PRICING_RATES.block_5hr.price : PRICING_RATES.block_10hr.price;
    const blockLabel = model === 'block_5hr' ? '5 Hour' : '10 Hour';
    grossAmount = blockPrice;

    const blockMinutes = blockHours * 60;
    const clientData = await getClient(ticket.clientId);
    const existingCreditMinutes = clientData?.creditMinutes ?? 0;
    const totalAvailableMinutes = existingCreditMinutes + blockMinutes;
    const usedMinutes = Math.min(billableMinutes, totalAvailableMinutes);
    const remainderMinutes = totalAvailableMinutes - usedMinutes;
    lineItems.push({ description: `${blockLabel} Maintenance Block`, quantity: 1, unitPrice: blockPrice, total: blockPrice });
    lineItems.push({ description: `Time used: ${Math.floor(usedMinutes / 60)}h ${usedMinutes % 60}m (from ${Math.floor(rawBillableMinutes / 60)}h ${rawBillableMinutes % 60}m actual, rounded)`, quantity: 1, unitPrice: 0, total: 0 });

    if (remainderMinutes > 0) {
      const expiresAt = new Date(now);
      expiresAt.setFullYear(expiresAt.getFullYear() + 1);
      if (!skipCreditWrite) {
        await addClientCredit(ticket.clientId, remainderMinutes);
      }
      lineItems.push({ description: `Credit carried forward: ${Math.floor(remainderMinutes / 60)}h ${remainderMinutes % 60}m (expires ${format(expiresAt, 'dd MMM yyyy')})`, quantity: 1, unitPrice: 0, total: 0 });
    }
    finalAmount = blockPrice;
  } else {
    const charge = calcStandardCharge(rawBillableMinutes);
    grossAmount = charge.total;
    lineItems.push({ description: `Labour: ${Math.floor(charge.billableMinutes / 60)}h ${charge.billableMinutes % 60}m @ £${PRICING_RATES.standard}/hr (actual: ${Math.floor(rawBillableMinutes / 60)}h ${rawBillableMinutes % 60}m, rounded)`, quantity: 1, unitPrice: charge.labour, total: charge.labour });
    lineItems.push({ description: 'Assessment & admin fee', quantity: 1, unitPrice: charge.adminFee, total: charge.adminFee });

    const clientData = await getClient(ticket.clientId);
    const creditMins = clientData?.creditMinutes ?? 0;
    if (creditMins > 0) {
      const creditValue = (creditMins / 60) * PRICING_RATES.standard;
      creditApplied = Math.min(creditValue, grossAmount);
      const creditHrsUsed = Math.min(creditMins, Math.round((creditApplied / PRICING_RATES.standard) * 60));
      const remainingCreditMins = creditMins - creditHrsUsed;
      lineItems.push({ description: `Credit applied: ${Math.floor(creditHrsUsed / 60)}h ${creditHrsUsed % 60}m (${Math.floor(remainingCreditMins / 60)}h ${remainingCreditMins % 60}m remaining)`, quantity: 1, unitPrice: -creditApplied, total: -creditApplied });
      if (!skipCreditWrite) {
        await addClientCredit(ticket.clientId, -creditHrsUsed);
      }
    }
    finalAmount = grossAmount - creditApplied;
  }

  const invoicePayload: Parameters<typeof createInvoice>[0] = {
    ticketId: ticket.id,
    clientId: ticket.clientId,
    clientName: ticket.clientName,
    title: `Invoice — ${ticket.title}`,
    description: ticket.workSummary ?? ticket.description,
    amount: Math.max(0, finalAmount),
    grossAmount,
    pricingModel: model,
    status: 'unpaid',
    dueDate: getDueDateFromCreation(now, 14),
    lineItems,
  };
  if (quoteId) invoicePayload.quoteId = quoteId;
  if (creditApplied) invoicePayload.creditApplied = creditApplied;

  // Warranty or zero-cost jobs: skip invoice, auto-close immediately
  if (ticket.isWarranty || invoicePayload.amount === 0) {
    await updateTicket(ticket.id, { status: 'closed' });
    return { invoiceId: '' };
  }

  const invoiceId = await createInvoice(invoicePayload);
  await updateTicket(ticket.id, { status: 'resolved', invoiceId });

  return { invoiceId };
}
