import { useEffect, useState } from 'react';
import {
  collection,
  query,
  where,
  orderBy,
  onSnapshot,
  addDoc,
  updateDoc,
  doc,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { COLLECTIONS } from '../lib/collections';
import { updateTicket } from './useTickets';
import type { Invoice, InvoiceLineItem, InvoiceStatus } from '../types';

function toInvoice(id: string, data: Record<string, unknown>): Invoice {
  return {
    id,
    ticketId: data.ticketId as string,
    clientId: data.clientId as string,
    clientName: data.clientName as string,
    quoteId: data.quoteId as string | undefined,
    title: data.title as string,
    description: data.description as string,
    amount: data.amount as number,
    status: data.status as InvoiceStatus,
    createdAt: (data.createdAt as Timestamp)?.toDate() ?? new Date(),
    dueDate: (data.dueDate as Timestamp)?.toDate() ?? new Date(),
    paidAt: data.paidAt ? (data.paidAt as Timestamp).toDate() : undefined,
    lineItems: (data.lineItems as InvoiceLineItem[]) ?? [],
    notes: data.notes as string | undefined,
  };
}

export function useClientInvoices(clientId: string | undefined) {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!clientId) { setLoading(false); return; }
    const q = query(
      collection(db, COLLECTIONS.INVOICES),
      where('clientId', '==', clientId),
      orderBy('createdAt', 'desc')
    );
    const unsub = onSnapshot(q, (snap) => {
      setInvoices(snap.docs.map(d => toInvoice(d.id, d.data())));
      setLoading(false);
    });
    return unsub;
  }, [clientId]);

  return { invoices, loading };
}

export function useAllInvoices() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const q = query(
      collection(db, COLLECTIONS.INVOICES),
      orderBy('createdAt', 'desc')
    );
    const unsub = onSnapshot(q, (snap) => {
      setInvoices(snap.docs.map(d => toInvoice(d.id, d.data())));
      setLoading(false);
    });
    return unsub;
  }, []);

  return { invoices, loading };
}

export async function createInvoice(data: Omit<Invoice, 'id' | 'createdAt'>): Promise<string> {
  const payload: Record<string, unknown> = { createdAt: serverTimestamp(), dueDate: Timestamp.fromDate(data.dueDate) };
  for (const [k, v] of Object.entries(data)) {
    if (v !== undefined && k !== 'dueDate') payload[k] = v;
  }
  const ref = await addDoc(collection(db, COLLECTIONS.INVOICES), payload);
  return ref.id;
}

export async function markInvoicePaid(invoiceId: string, ticketId?: string): Promise<void> {
  await updateDoc(doc(db, COLLECTIONS.INVOICES, invoiceId), {
    status: 'paid',
    paidAt: serverTimestamp(),
  });
  if (ticketId) {
    await updateTicket(ticketId, { status: 'closed' });
  }
}
