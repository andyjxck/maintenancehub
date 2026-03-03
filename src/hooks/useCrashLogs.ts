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
  limit,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { COLLECTIONS } from '../lib/collections';
import type { CrashLog, CrashSeverity } from '../types';

function toCrashLog(id: string, data: Record<string, unknown>): CrashLog {
  return {
    id,
    clientId: data.clientId as string,
    clientName: data.clientName as string | undefined,
    errorMessage: data.errorMessage as string,
    stackTrace: data.stackTrace as string,
    url: data.url as string,
    userAction: data.userAction as string,
    severity: data.severity as CrashSeverity,
    createdAt: (data.createdAt as Timestamp)?.toDate() ?? new Date(),
    resolved: (data.resolved as boolean) ?? false,
    ticketId: data.ticketId as string | undefined,
    metadata: data.metadata as Record<string, unknown> | undefined,
  };
}

export function useAllCrashLogs(limitCount = 100) {
  const [crashLogs, setCrashLogs] = useState<CrashLog[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const q = query(
      collection(db, COLLECTIONS.CRASH_LOGS),
      orderBy('createdAt', 'desc'),
      limit(limitCount)
    );
    const unsub = onSnapshot(q, (snap) => {
      setCrashLogs(snap.docs.map(d => toCrashLog(d.id, d.data())));
      setLoading(false);
    });
    return unsub;
  }, [limitCount]);

  return { crashLogs, loading };
}

export function useClientCrashLogs(clientId: string | undefined) {
  const [crashLogs, setCrashLogs] = useState<CrashLog[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!clientId) { setLoading(false); return; }
    const q = query(
      collection(db, COLLECTIONS.CRASH_LOGS),
      where('clientId', '==', clientId),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    const unsub = onSnapshot(q, (snap) => {
      setCrashLogs(snap.docs.map(d => toCrashLog(d.id, d.data())));
      setLoading(false);
    });
    return unsub;
  }, [clientId]);

  return { crashLogs, loading };
}

export async function submitCrashLog(data: Omit<CrashLog, 'id' | 'createdAt'>): Promise<string> {
  const ref = await addDoc(collection(db, COLLECTIONS.CRASH_LOGS), {
    ...data,
    createdAt: serverTimestamp(),
  });
  return ref.id;
}

export async function resolveCrashLog(crashLogId: string, ticketId?: string): Promise<void> {
  const updates: Record<string, unknown> = { resolved: true };
  if (ticketId) updates.ticketId = ticketId;
  await updateDoc(doc(db, COLLECTIONS.CRASH_LOGS, crashLogId), updates);
}
