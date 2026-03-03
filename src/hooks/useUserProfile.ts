import { useEffect, useState } from 'react';
import { doc, onSnapshot, Timestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { COLLECTIONS } from '../lib/collections';
import type { UserProfile } from '../types';

export function useUserProfile(uid: string | undefined) {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!uid) { setLoading(false); return; }
    const unsub = onSnapshot(doc(db, COLLECTIONS.USERS, uid), snap => {
      if (snap.exists()) {
        const data = snap.data();
        setProfile({
          uid,
          email: data.email ?? '',
          displayName: data.displayName ?? '',
          role: data.role,
          clientId: data.clientId,
          createdAt: (data.createdAt as Timestamp)?.toDate() ?? new Date(),
          phone: data.phone ?? undefined,
          whatsapp: data.whatsapp ?? undefined,
        });
      } else {
        setProfile(null);
      }
      setLoading(false);
    });
    return unsub;
  }, [uid]);

  return { profile, loading };
}
