import { useEffect, useState } from 'react';
import {
  collection,
  query,
  where,
  orderBy,
  onSnapshot,
  addDoc,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { COLLECTIONS } from '../lib/collections';
import type { TicketMessage, UserRole } from '../types';

function toMessage(id: string, data: Record<string, unknown>): TicketMessage {
  return {
    id,
    ticketId: data.ticketId as string,
    clientId: data.clientId as string,
    authorId: data.authorId as string,
    authorName: data.authorName as string,
    authorRole: data.authorRole as UserRole,
    content: data.content as string,
    createdAt: (data.createdAt as Timestamp)?.toDate() ?? new Date(),
    attachments: (data.attachments as string[]) ?? [],
  };
}

export function useTicketMessages(ticketId: string | undefined) {
  const [messages, setMessages] = useState<TicketMessage[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!ticketId) { setLoading(false); return; }
    const q = query(
      collection(db, COLLECTIONS.MESSAGES),
      where('ticketId', '==', ticketId),
      orderBy('createdAt', 'asc')
    );
    const unsub = onSnapshot(q, (snap) => {
      setMessages(snap.docs.map(d => toMessage(d.id, d.data())));
      setLoading(false);
    });
    return unsub;
  }, [ticketId]);

  return { messages, loading };
}

export async function sendMessage(data: Omit<TicketMessage, 'id' | 'createdAt'>): Promise<void> {
  await addDoc(collection(db, COLLECTIONS.MESSAGES), {
    ...data,
    createdAt: serverTimestamp(),
  });
}
