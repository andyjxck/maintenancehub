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
import type { TimeLog } from '../types';

function toTimeLog(id: string, data: Record<string, unknown>): TimeLog {
  return {
    id,
    ticketId: data.ticketId as string,
    clientId: data.clientId as string,
    adminId: data.adminId as string,
    adminName: data.adminName as string,
    description: data.description as string,
    minutes: data.minutes as number,
    loggedAt: (data.loggedAt as Timestamp)?.toDate() ?? new Date(),
    isBillable: (data.isBillable as boolean) ?? false,
  };
}

export function useAllTimeLogs() {
  const [timeLogs, setTimeLogs] = useState<TimeLog[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const q = query(
      collection(db, COLLECTIONS.TIME_LOGS),
      orderBy('loggedAt', 'desc')
    );
    const unsub = onSnapshot(q, (snap) => {
      setTimeLogs(snap.docs.map(d => toTimeLog(d.id, d.data())));
      setLoading(false);
    });
    return unsub;
  }, []);

  return { timeLogs, loading };
}

export function useTicketTimeLogs(ticketId: string | undefined) {
  const [timeLogs, setTimeLogs] = useState<TimeLog[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!ticketId) { setLoading(false); return; }
    const q = query(
      collection(db, COLLECTIONS.TIME_LOGS),
      where('ticketId', '==', ticketId),
      orderBy('loggedAt', 'desc')
    );
    const unsub = onSnapshot(q, (snap) => {
      setTimeLogs(snap.docs.map(d => toTimeLog(d.id, d.data())));
      setLoading(false);
    });
    return unsub;
  }, [ticketId]);

  return { timeLogs, loading };
}

export async function logTime(data: Omit<TimeLog, 'id' | 'loggedAt'>): Promise<void> {
  await addDoc(collection(db, COLLECTIONS.TIME_LOGS), {
    ...data,
    loggedAt: serverTimestamp(),
  });
}
