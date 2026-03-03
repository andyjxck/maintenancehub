/**
 * Bootstrap admin user via Firestore REST API.
 * Uses the Firebase CLI token obtained from `firebase login:ci`
 */

const PROJECT_ID = 'maintenance-hub-6bedc';
const UID = process.argv[2];
const DISPLAY_NAME = process.argv[3] ?? 'Andrew';
const EMAIL = process.argv[4] ?? 'andyblewett9@gmail.com';
const TOKEN = process.argv[5];

if (!UID || !TOKEN) {
  console.error('Usage: node scripts/bootstrap-admin-rest.mjs <uid> <displayName> <email> <firebase-token>');
  process.exit(1);
}

const url = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/md_users/${UID}`;

const body = {
  fields: {
    uid:         { stringValue: UID },
    role:        { stringValue: 'admin' },
    displayName: { stringValue: DISPLAY_NAME },
    email:       { stringValue: EMAIL },
    createdAt:   { timestampValue: new Date().toISOString() },
  },
};

const res = await fetch(url, {
  method: 'PATCH',
  headers: {
    'Authorization': `Bearer ${TOKEN}`,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify(body),
});

if (res.ok) {
  console.log('✅  Admin user bootstrapped successfully!');
  console.log(`    UID:   ${UID}`);
  console.log(`    Name:  ${DISPLAY_NAME}`);
  console.log(`    Email: ${EMAIL}`);
  console.log(`\nYou can now log in at http://localhost:5173/login`);
} else {
  const err = await res.text();
  console.error('❌  Failed:', res.status, err);
  process.exit(1);
}
