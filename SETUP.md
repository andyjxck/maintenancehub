# Maintenance Hub — Setup Guide

## 1. Firebase Project

1. Go to [console.firebase.google.com](https://console.firebase.google.com)
2. Create a new project (e.g. `maintenance-hub`)
3. Enable **Authentication** → Sign-in method → **Email/Password**
4. Enable **Firestore Database** → Start in **production mode**
5. Enable **Storage**

---

## 2. Environment Variables

Copy `.env.example` to `.env` and fill in your Firebase config:

```bash
cp .env.example .env
```

Find your config at: Firebase Console → Project Settings → Your apps → Web app → SDK setup.

```env
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=your-project-id.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-project-id
VITE_FIREBASE_STORAGE_BUCKET=your-project-id.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_FIREBASE_APP_ID=...
```

---

## 3. Deploy Firestore Security Rules

Install Firebase CLI if you haven't:
```bash
npm install -g firebase-tools
firebase login
firebase init firestore
```

Deploy rules:
```bash
firebase deploy --only firestore:rules
firebase deploy --only storage
```

---

## 4. Bootstrap the Admin User

After creating the Firebase project:

1. Go to Firebase Console → Authentication → Users → **Add user**
2. Enter your email + password → note the **UID** shown
3. In Firestore, create a document manually:
   - Collection: `md_users`
   - Document ID: `<your UID>`
   - Fields:
     ```
     role: "admin"
     displayName: "Your Name"
     email: "your@email.com"
     createdAt: <timestamp>
     ```

That's all — you can now log in at `/login` and you'll be routed to the admin portal.

---

## 5. Adding a Client

1. In Firebase Console → Authentication → **Add user** for the client (email + password)
2. Note their **UID**
3. In your admin portal → Clients → **Add Client**
4. Fill in company, name, email, phone, WhatsApp, website
5. Paste the **Firebase UID** in the UID field
6. After saving, manually create the `md_users` document:
   - Collection: `md_users`
   - Document ID: `<client UID>`
   - Fields:
     ```
     role: "client"
     clientId: "<the md_clients document ID>"
     displayName: "Client Name"
     email: "client@company.com"
     createdAt: <timestamp>
     ```

The client can now log in and see their portal.

> **Note:** Future enhancement — a Cloud Function to auto-create the `md_users` record on `onCreate` auth trigger (removes the manual step).

---

## 6. Crash Log Ingestion (Client Sites)

Client websites send crash logs via a **Cloud Function** endpoint — never directly to Firestore.

### Deploy the Cloud Function

Create `functions/src/index.ts`:

```typescript
import * as functions from 'firebase-functions';
import * as admin from 'firebase-admin';

admin.initializeApp();

export const ingestCrashLog = functions.https.onRequest(async (req, res) => {
  res.set('Access-Control-Allow-Origin', '*');
  if (req.method === 'OPTIONS') { res.status(204).send(''); return; }
  if (req.method !== 'POST') { res.status(405).send('Method not allowed'); return; }

  const apiKey = req.headers['x-api-key'];
  if (apiKey !== functions.config().crashlog.apikey) {
    res.status(401).send('Unauthorized');
    return;
  }

  const { clientId, errorMessage, stackTrace, url, userAction, severity, metadata } = req.body;
  if (!clientId || !errorMessage) { res.status(400).send('Missing required fields'); return; }

  await admin.firestore().collection('md_crash_logs').add({
    clientId,
    errorMessage,
    stackTrace: stackTrace ?? '',
    url: url ?? '',
    userAction: userAction ?? '',
    severity: severity ?? 'error',
    resolved: false,
    metadata: metadata ?? {},
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
  });

  res.status(200).json({ ok: true });
});
```

Set the API key secret:
```bash
firebase functions:config:set crashlog.apikey="your-secret-api-key"
firebase deploy --only functions
```

### On the Client Site

Copy `src/lib/crashLogSDK.ts` to the client site and initialise:

```typescript
import { initCrashLogger } from './crashLogSDK';

initCrashLogger({
  clientId: 'your-md_clients-document-id',
  endpoint: 'https://us-central1-your-project-id.cloudfunctions.net/ingestCrashLog',
  apiKey: 'your-secret-api-key',
});
```

---

## 7. Running Locally

```bash
pnpm install
pnpm dev
```

App runs at [http://localhost:5173](http://localhost:5173)

---

## 8. Build for Production

```bash
pnpm build
pnpm preview
```

---

## Database Collections Reference

All collections use the `md_` prefix:

| Collection | Purpose |
|---|---|
| `md_users` | User profiles + role + clientId |
| `md_clients` | Client company records |
| `md_tickets` | Maintenance tickets |
| `md_messages` | Ticket conversation messages |
| `md_quotes` | Max-value quotes per ticket |
| `md_invoices` | Invoices linked to tickets |
| `md_time_logs` | Time tracking entries per ticket |
| `md_crash_logs` | Automated crash reports from client sites |

---

## 9. Planned Integrations (Next Phases)

| Feature | Implementation |
|---|---|
| Email notifications | Firebase Cloud Functions → SendGrid or Resend |
| SMS notifications | Cloud Functions → Twilio |
| WhatsApp Business | Cloud Functions → WhatsApp Business API |
| AI priority (advanced) | Cloud Function → OpenAI/custom model on ticket create |
| React Native app | Shared `types/` + Firebase SDK — same Firestore backend |
| Invoice PDF export | Cloud Function → `pdfkit` or `puppeteer` |
