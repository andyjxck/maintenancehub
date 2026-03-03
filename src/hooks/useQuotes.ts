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
import type { Quote } from '../types';

function toQuote(id: string, data: Record<string, unknown>): Quote {
  return {
    id,
    ticketId: data.ticketId as string,
    clientId: data.clientId as string,
    clientName: data.clientName as string,
    title: data.title as string,
    description: data.description as string,
    maxValue: data.maxValue as number,
    finalValue: data.finalValue as number | undefined,
    status: data.status as Quote['status'],
    createdAt: (data.createdAt as Timestamp)?.toDate() ?? new Date(),
    acceptedAt: data.acceptedAt ? (data.acceptedAt as Timestamp).toDate() : undefined,
    lockedAt: data.lockedAt ? (data.lockedAt as Timestamp).toDate() : undefined,
    notes: data.notes as string | undefined,
  };
}

export function useClientQuotes(clientId: string | undefined) {
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!clientId) { setLoading(false); return; }
    const q = query(
      collection(db, COLLECTIONS.QUOTES),
      where('clientId', '==', clientId),
      orderBy('createdAt', 'desc')
    );
    const unsub = onSnapshot(q, (snap) => {
      setQuotes(snap.docs.map(d => toQuote(d.id, d.data())));
      setLoading(false);
    });
    return unsub;
  }, [clientId]);

  return { quotes, loading };
}

export function useAllQuotes() {
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const q = query(
      collection(db, COLLECTIONS.QUOTES),
      orderBy('createdAt', 'desc')
    );
    const unsub = onSnapshot(q, (snap) => {
      setQuotes(snap.docs.map(d => toQuote(d.id, d.data())));
      setLoading(false);
    });
    return unsub;
  }, []);

  return { quotes, loading };
}

export function useTicketQuote(ticketId: string | undefined) {
  const [quote, setQuote] = useState<Quote | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!ticketId) { setLoading(false); return; }
    const q = query(
      collection(db, COLLECTIONS.QUOTES),
      where('ticketId', '==', ticketId)
    );
    const unsub = onSnapshot(q, (snap) => {
      if (!snap.empty) {
        setQuote(toQuote(snap.docs[0].id, snap.docs[0].data()));
      } else {
        setQuote(null);
      }
      setLoading(false);
    });
    return unsub;
  }, [ticketId]);

  return { quote, loading };
}

export async function createQuote(data: Omit<Quote, 'id' | 'createdAt'>): Promise<string> {
  const ref = await addDoc(collection(db, COLLECTIONS.QUOTES), {
    ...data,
    createdAt: serverTimestamp(),
  });
  return ref.id;
}

export async function updateQuote(quoteId: string, updates: Partial<Quote>): Promise<void> {
  await updateDoc(doc(db, COLLECTIONS.QUOTES, quoteId), updates);
}

export async function acceptQuote(quoteId: string): Promise<void> {
  await updateDoc(doc(db, COLLECTIONS.QUOTES, quoteId), {
    status: 'accepted',
    acceptedAt: serverTimestamp(),
    lockedAt: serverTimestamp(),
  });
}

export async function rejectQuote(quoteId: string): Promise<void> {
  await updateDoc(doc(db, COLLECTIONS.QUOTES, quoteId), {
    status: 'rejected',
  });
}
