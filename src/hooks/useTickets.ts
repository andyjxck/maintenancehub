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
import type { Ticket, TicketStatus, TicketPriority, TicketClassification } from '../types';

function toTicket(id: string, data: Record<string, unknown>): Ticket {
  return {
    id,
    clientId: data.clientId as string,
    clientName: data.clientName as string,
    title: data.title as string,
    description: data.description as string,
    status: data.status as TicketStatus,
    priority: data.priority as TicketPriority,
    suggestedPriority: data.suggestedPriority as TicketPriority | undefined,
    suggestedClassification: data.suggestedClassification as TicketClassification | undefined,
    classification: (data.classification as TicketClassification) ?? 'critical_issue',
    aiProcessed: (data.aiProcessed as boolean) ?? false,
    aiProcessedAt: data.aiProcessedAt ? (data.aiProcessedAt as Timestamp).toDate() : undefined,
    isBillable: (data.isBillable as boolean) ?? true,
    isWarranty: (data.isWarranty as boolean) ?? false,
    pricingModel: data.pricingModel as import('../types').PricingModel | undefined,
    resolutionNotes: data.resolutionNotes as string | undefined,
    workSummary: data.workSummary as string | undefined,
    creditExhausted: data.creditExhausted as boolean | undefined,
    creditExhaustedAt: data.creditExhaustedAt ? (data.creditExhaustedAt as Timestamp).toDate() : undefined,
    warrantyOverrideReason: data.warrantyOverrideReason as string | undefined,
    assignedTo: data.assignedTo as string | undefined,
    assignedToName: data.assignedToName as string | undefined,
    createdAt: (data.createdAt as Timestamp)?.toDate() ?? new Date(),
    updatedAt: (data.updatedAt as Timestamp)?.toDate() ?? new Date(),
    resolvedAt: data.resolvedAt ? (data.resolvedAt as Timestamp).toDate() : undefined,
    attachments: (data.attachments as string[]) ?? [],
    quoteId: data.quoteId as string | undefined,
    invoiceId: data.invoiceId as string | undefined,
    timeSpentMinutes: (data.timeSpentMinutes as number) ?? 0,
  };
}

export function useClientTickets(clientId: string | undefined) {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!clientId) { setLoading(false); return; }
    const q = query(
      collection(db, COLLECTIONS.TICKETS),
      where('clientId', '==', clientId),
      orderBy('createdAt', 'desc')
    );
    const unsub = onSnapshot(q, (snap) => {
      setTickets(snap.docs.map(d => toTicket(d.id, d.data())));
      setLoading(false);
    });
    return unsub;
  }, [clientId]);

  return { tickets, loading };
}

export function useAllTickets() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const q = query(
      collection(db, COLLECTIONS.TICKETS),
      orderBy('createdAt', 'desc')
    );
    const unsub = onSnapshot(q, (snap) => {
      setTickets(snap.docs.map(d => toTicket(d.id, d.data())));
      setLoading(false);
    });
    return unsub;
  }, []);

  return { tickets, loading };
}

export function useTicket(ticketId: string | undefined) {
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!ticketId) { setLoading(false); return; }
    const unsub = onSnapshot(doc(db, COLLECTIONS.TICKETS, ticketId), (snap) => {
      if (snap.exists()) {
        setTicket(toTicket(snap.id, snap.data()));
      } else {
        setTicket(null);
      }
      setLoading(false);
    });
    return unsub;
  }, [ticketId]);

  return { ticket, loading };
}

export async function createTicket(data: Omit<Ticket, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> {
  const ref = await addDoc(collection(db, COLLECTIONS.TICKETS), {
    ...data,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function updateTicket(ticketId: string, updates: Partial<Ticket>): Promise<void> {
  await updateDoc(doc(db, COLLECTIONS.TICKETS, ticketId), {
    ...updates,
    updatedAt: serverTimestamp(),
  });
}
