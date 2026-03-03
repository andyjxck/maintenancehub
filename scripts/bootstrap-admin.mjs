import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { readFileSync } from 'fs';
import { createInterface } from 'readline';

// Read project ID from .env
const envContent = readFileSync('.env', 'utf8');
const projectId = envContent.match(/VITE_FIREBASE_PROJECT_ID=(.+)/)?.[1]?.trim();

if (!projectId) {
  console.error('Could not read VITE_FIREBASE_PROJECT_ID from .env');
  process.exit(1);
}

const rl = createInterface({ input: process.stdin, output: process.stdout });
const ask = (q) => new Promise(resolve => rl.question(q, resolve));

const uid = process.argv[2];
const displayName = process.argv[3] ?? 'Admin';
const email = process.argv[4] ?? 'admin@example.com';

if (!uid) {
  console.error('Usage: node scripts/bootstrap-admin.mjs <uid> <displayName> <email>');
  process.exit(1);
}

// Use application default credentials (firebase login sets these up)
initializeApp({ projectId });
const db = getFirestore();

async function run() {
  const docRef = db.collection('md_users').doc(uid);
  const existing = await docRef.get();

  if (existing.exists) {
    console.log('⚠️  A md_users doc already exists for this UID:');
    console.log(existing.data());
    rl.close();
    return;
  }

  await docRef.set({
    uid,
    role: 'admin',
    displayName,
    email,
    createdAt: FieldValue.serverTimestamp(),
  });

  console.log(`✅  Admin user created successfully!`);
  console.log(`    UID:  ${uid}`);
  console.log(`    Name: ${displayName}`);
  console.log(`    Email: ${email}`);
  console.log(`\nYou can now log in at http://localhost:5173/login`);
  rl.close();
}

run().catch(err => {
  console.error('Error:', err.message);
  rl.close();
  process.exit(1);
});
