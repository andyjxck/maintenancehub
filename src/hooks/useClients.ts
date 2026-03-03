import { useEffect, useState } from 'react';
import {
  collection,
  query,
  orderBy,
  onSnapshot,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  setDoc,
  serverTimestamp,
  Timestamp,
  getDoc,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { COLLECTIONS } from '../lib/collections';
import type { Client } from '../types';

function toClient(id: string, data: Record<string, unknown>): Client {
  return {
    id,
    name: data.name as string,
    email: data.email as string,
    phone: data.phone as string | undefined,
    company: data.company as string,
    website: data.website as string | undefined,
    whatsapp: data.whatsapp as string | undefined,
    createdAt: (data.createdAt as Timestamp)?.toDate() ?? new Date(),
    status: (data.status as 'active' | 'inactive') ?? 'active',
    uid: data.uid as string,
    creditMinutes: (data.creditMinutes as number) ?? 0,
    creditExpiresAt: data.creditExpiresAt ? (data.creditExpiresAt as Timestamp).toDate() : undefined,
    creditPurchasedAt: data.creditPurchasedAt ? (data.creditPurchasedAt as Timestamp).toDate() : undefined,
    warrantyEndsAt: data.warrantyEndsAt ? (data.warrantyEndsAt as Timestamp).toDate() : undefined,
  };
}

export function useClientProfile(clientId: string | undefined) {
  const [client, setClient] = useState<Client | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!clientId) { setLoading(false); return; }
    const unsub = onSnapshot(doc(db, COLLECTIONS.CLIENTS, clientId), snap => {
      setClient(snap.exists() ? toClient(snap.id, snap.data()) : null);
      setLoading(false);
    });
    return unsub;
  }, [clientId]);

  return { client, loading };
}

export function useAllClients() {
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const q = query(
      collection(db, COLLECTIONS.CLIENTS),
      orderBy('createdAt', 'desc')
    );
    const unsub = onSnapshot(q, (snap) => {
      setClients(snap.docs.map(d => toClient(d.id, d.data())));
      setLoading(false);
    });
    return unsub;
  }, []);

  return { clients, loading };
}

export async function getClient(clientId: string): Promise<Client | null> {
  const snap = await getDoc(doc(db, COLLECTIONS.CLIENTS, clientId));
  if (!snap.exists()) return null;
  return toClient(snap.id, snap.data());
}

export async function createClient(data: Omit<Client, 'id' | 'createdAt'>): Promise<string> {
  const ref = await addDoc(collection(db, COLLECTIONS.CLIENTS), {
    ...data,
    createdAt: serverTimestamp(),
  });
  const clientId = ref.id;

  // Auto-create the md_users profile so the client can log in immediately
  if (data.uid) {
    await setDoc(doc(db, COLLECTIONS.USERS, data.uid), {
      uid: data.uid,
      role: 'client',
      displayName: data.name,
      email: data.email,
      clientId,
      createdAt: serverTimestamp(),
    });
  }

  return clientId;
}

export async function updateClient(clientId: string, updates: Partial<Client>): Promise<void> {
  await updateDoc(doc(db, COLLECTIONS.CLIENTS, clientId), updates);
}

export async function deleteClient(clientId: string): Promise<void> {
  await deleteDoc(doc(db, COLLECTIONS.CLIENTS, clientId));
}

export async function addClientCredit(clientId: string, minutes: number): Promise<void> {
  const ref = doc(db, COLLECTIONS.CLIENTS, clientId);
  const snap = await getDoc(ref);
  const data = snap.data() ?? {};
  await updateDoc(ref, {
    creditMinutes: ((data.creditMinutes as number) ?? 0) + minutes,
  });
}

export async function deductClientCredit(clientId: string, minutes: number): Promise<void> {
  const ref = doc(db, COLLECTIONS.CLIENTS, clientId);
  const snap = await getDoc(ref);
  const data = snap.data() ?? {};
  await updateDoc(ref, {
    creditMinutes: Math.max(0, ((data.creditMinutes as number) ?? 0) - minutes),
  });
}
