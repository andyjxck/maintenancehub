import { onDocumentCreated } from 'firebase-functions/v2/firestore';
import { onRequest } from 'firebase-functions/v2/https';
import { defineSecret } from 'firebase-functions/params';
import { logger } from 'firebase-functions/v2';
import * as admin from 'firebase-admin';
import { GoogleGenerativeAI } from '@google/generative-ai';
import Stripe from 'stripe';

admin.initializeApp();
const db = admin.firestore();

const GEMINI_API_KEY = defineSecret('GEMINI_API_KEY');
const CRASHLOG_API_KEY = defineSecret('CRASHLOG_API_KEY');
const STRIPE_SECRET_KEY = defineSecret('STRIPE_SECRET_KEY');
const STRIPE_WEBHOOK_SECRET = defineSecret('STRIPE_WEBHOOK_SECRET');

// ─── AI Priority Suggestion ───────────────────────────────────────────────────
// Triggered when a new ticket is created in md_tickets.
// Calls Gemini to classify priority and type, writes result back to the doc.

export const analyseTicket = onDocumentCreated(
  { document: 'md_tickets/{ticketId}', secrets: [GEMINI_API_KEY], timeoutSeconds: 30, memory: '256MiB' },
  async (event) => {
    const snap = event.data;
    if (!snap) return;
    const data = snap.data();
    const ticketId = event.params.ticketId;

    if (data.aiProcessed) return;

    const apiKey = GEMINI_API_KEY.value();
    if (!apiKey) {
      logger.warn('GEMINI_API_KEY secret not set');
      return;
    }

    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });

    const prompt = `You are a senior technical triage engineer and legal/compliance risk assessor for a web development agency.

Your job is to classify the REAL severity of a support ticket — not just technical impact, but also legal, regulatory, and reputational risk.

You MUST return a JSON object with exactly these two fields:
- "priority": one of "critical", "high", "medium", "low"
- "classification": one of "critical_issue", "enhancement"

---

PRIORITY RULES — read every category before deciding:

"critical" — ANY of the following is sufficient on its own:
  - Site/app completely down or inaccessible
  - Payment, checkout, or transaction system broken
  - Data loss or corruption of any kind
  - ANY scenario where one user can see another user's data (names, emails, addresses, account details, profiles, messages, billing info, etc.)
  - ANY unauthorised data exposure — even partial, even "just names"
  - Security vulnerability, exploit, or breach of any kind
  - Authentication/authorisation bypass — users accessing things they shouldn't
  - GDPR, DPA, CCPA, HIPAA, PCI-DSS, or any data protection law may be implicated
  - A data breach notification obligation may exist
  - Credentials, API keys, tokens, or secrets exposed
  - Personal Identifiable Information (PII) visible to wrong parties
  - Financial data, card details, or bank information exposed
  - Reputational or legal liability risk exists
  - Client has specifically flagged urgency or legal concern

"high":
  - Major feature broken affecting many users but no data exposure
  - Authentication broken but no data leaked
  - Significant performance degradation
  - Integration or API failure with business impact

"medium":
  - Partial functionality broken, workaround exists
  - Single user affected with no data exposure
  - UI/layout issues with business impact

"low":
  - Cosmetic or minor issues
  - Nice-to-have improvements
  - No user impact

---

IMPORTANT: When in doubt between two levels, always choose the HIGHER one.
Privacy and data exposure issues are ALWAYS critical regardless of scale. Even one username visible to one wrong person is a GDPR-notifiable event.

---

CLASSIFICATION RULES:
- "critical_issue": something broken, degraded, or exposing a risk that didn't exist before
- "enhancement": genuinely new feature or improvement request with no existing breakage

---

Ticket title: ${data.title}
Ticket description: ${data.description}

Return ONLY valid JSON, no markdown, no explanation. Example: {"priority":"critical","classification":"critical_issue"}`;

    try {
      const result = await model.generateContent(prompt);
      const text = result.response.text().trim();
      const clean = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      const parsed = JSON.parse(clean) as { priority: string; classification: string };

      const validPriorities = ['critical', 'high', 'medium', 'low'];
      const validClassifications = ['critical_issue', 'enhancement'];

      const priority = validPriorities.includes(parsed.priority) ? parsed.priority : 'medium';
      const classification = validClassifications.includes(parsed.classification) ? parsed.classification : 'critical_issue';

      await db.collection('md_tickets').doc(ticketId).update({
        suggestedPriority: priority,
        suggestedClassification: classification,
        priority,
        classification,
        aiProcessed: true,
        aiProcessedAt: admin.firestore.FieldValue.serverTimestamp(),
      });

      logger.info(`Ticket ${ticketId} analysed: priority=${priority}, classification=${classification}`);
    } catch (err) {
      logger.error(`Failed to analyse ticket ${ticketId}:`, err);
      await db.collection('md_tickets').doc(ticketId).update({
        aiProcessed: true,
        aiProcessedAt: admin.firestore.FieldValue.serverTimestamp(),
      });
    }
  }
);

// ─── Stripe: Create Checkout Session ────────────────────────────────────────
// Called by authenticated client to get a Stripe Checkout URL for an invoice.

export const createCheckoutSession = onRequest(
  { secrets: [STRIPE_SECRET_KEY], cors: ['http://localhost:5173', 'https://maintenance-hub-6bedc.web.app'] },
  async (req, res) => {
    if (req.method !== 'POST') {
      res.status(405).json({ error: 'Method not allowed' });
      return;
    }

    // Verify Firebase ID token from Authorization header
    const authHeader = req.headers.authorization ?? '';
    const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
    if (!idToken) {
      res.status(401).json({ error: 'Unauthenticated' });
      return;
    }
    try {
      await admin.auth().verifyIdToken(idToken);
    } catch {
      res.status(401).json({ error: 'Invalid token' });
      return;
    }

    const {
      invoiceId,
      blocks5 = 0,
      blocks10 = 0,
      creditApplied = 0,
      newCreditMinutes = 0,
      creditCarriedForward = 0,
    } = req.body as {
      invoiceId: string;
      blocks5?: number;
      blocks10?: number;
      creditApplied?: number;
      newCreditMinutes?: number;
      creditCarriedForward?: number;
    };

    if (!invoiceId) {
      res.status(400).json({ error: 'invoiceId is required' });
      return;
    }

    const invoiceSnap = await db.collection('md_invoices').doc(invoiceId).get();
    if (!invoiceSnap.exists) {
      res.status(404).json({ error: 'Invoice not found' });
      return;
    }
    const invoice = invoiceSnap.data()!;

    if (invoice.status !== 'unpaid') {
      res.status(400).json({ error: 'Invoice is not unpaid' });
      return;
    }

    const stripe = new Stripe(STRIPE_SECRET_KEY.value());
    const appUrl = process.env.APP_URL ?? 'https://maintenance-hub-6bedc.web.app';

    type StripeLineItem = { price_data: { currency: string; product_data: { name: string }; unit_amount: number }; quantity: number };
    const stripeLineItems: StripeLineItem[] = [];

    // Remaining invoice amount after credit deduction
    const invoiceAmountAfterCredit = Math.max(0, (invoice.amount as number) - creditApplied);
    if (invoiceAmountAfterCredit > 0) {
      stripeLineItems.push({
        price_data: {
          currency: 'gbp',
          product_data: { name: invoice.title ?? 'Maintenance Invoice' },
          unit_amount: Math.round(invoiceAmountAfterCredit * 100),
        },
        quantity: 1,
      });
    }

    // Block purchases
    if (blocks5 > 0) {
      stripeLineItems.push({
        price_data: {
          currency: 'gbp',
          product_data: { name: '5 Hour Maintenance Block' },
          unit_amount: 13500,
        },
        quantity: blocks5,
      });
    }
    if (blocks10 > 0) {
      stripeLineItems.push({
        price_data: {
          currency: 'gbp',
          product_data: { name: '10 Hour Maintenance Block' },
          unit_amount: 25000,
        },
        quantity: blocks10,
      });
    }

    // If fully covered by credit, still need at least one line item for Stripe
    if (stripeLineItems.length === 0) {
      stripeLineItems.push({
        price_data: {
          currency: 'gbp',
          product_data: { name: invoice.title ?? 'Maintenance Invoice (covered by credit)' },
          unit_amount: 0,
        },
        quantity: 1,
      });
    }

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      mode: 'payment',
      customer_email: invoice.clientEmail ?? undefined,
      line_items: stripeLineItems,
      metadata: {
        invoiceId,
        ticketId: invoice.ticketId ?? '',
        clientId: invoice.clientId as string,
        creditApplied: String(creditApplied),
        newCreditMinutes: String(newCreditMinutes),
        creditCarriedForward: String(creditCarriedForward),
      },
      success_url: `${appUrl}/portal/invoices?payment=success`,
      cancel_url: `${appUrl}/portal/invoices?payment=cancelled`,
    });

    res.status(200).json({ url: session.url });
  }
);

// ─── Apply Credit (zero-cost checkout) ───────────────────────────────────────
// Called when an invoice is fully covered by existing credit — no Stripe needed.

export const applyCredit = onRequest(
  { cors: ['http://localhost:5173', 'https://maintenance-hub-6bedc.web.app'] },
  async (req, res) => {
    if (req.method !== 'POST') {
      res.status(405).json({ error: 'Method not allowed' });
      return;
    }

    const authHeader = req.headers.authorization ?? '';
    const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
    if (!idToken) { res.status(401).json({ error: 'Unauthenticated' }); return; }
    try {
      await admin.auth().verifyIdToken(idToken);
    } catch {
      res.status(401).json({ error: 'Invalid token' }); return;
    }

    const { invoiceId, creditApplied = 0, creditCarriedForward = 0 } = req.body as {
      invoiceId: string;
      creditApplied?: number;
      creditCarriedForward?: number;
    };

    if (!invoiceId) { res.status(400).json({ error: 'invoiceId required' }); return; }

    const invoiceSnap = await db.collection('md_invoices').doc(invoiceId).get();
    if (!invoiceSnap.exists) { res.status(404).json({ error: 'Invoice not found' }); return; }
    const invoice = invoiceSnap.data()!;
    if (invoice.status !== 'unpaid') { res.status(400).json({ error: 'Invoice not unpaid' }); return; }

    // Mark invoice paid
    await db.collection('md_invoices').doc(invoiceId).update({
      status: 'paid',
      paidAt: admin.firestore.FieldValue.serverTimestamp(),
      creditApplied,
    });

    // Close the ticket
    if (invoice.ticketId) {
      await db.collection('md_tickets').doc(invoice.ticketId as string).update({
        status: 'closed',
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      });
    }

    // Deduct credit from client balance
    if (invoice.clientId && creditApplied > 0) {
      const clientRef = db.collection('md_clients').doc(invoice.clientId as string);
      const clientSnap = await clientRef.get();
      if (clientSnap.exists) {
        const current = clientSnap.data()!;
        const newBalance = Math.max(0, ((current.creditBalance as number) ?? 0) - creditApplied + creditCarriedForward);
        await clientRef.update({
          creditBalance: newBalance,
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        });
      }
    }

    res.status(200).json({ ok: true });
  }
);

// ─── Stripe: Webhook ──────────────────────────────────────────────────────────
// Receives Stripe events. On checkout.session.completed, marks invoice paid
// and closes the linked ticket.

export const stripeWebhook = onRequest(
  { secrets: [STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET], cors: false },
  async (req, res) => {
    if (req.method !== 'POST') {
      res.status(405).send('Method not allowed');
      return;
    }

    const stripe = new Stripe(STRIPE_SECRET_KEY.value());
    const sig = req.headers['stripe-signature'] as string;

    let event: Stripe.Event;
    try {
      event = stripe.webhooks.constructEvent(
        req.rawBody,
        sig,
        STRIPE_WEBHOOK_SECRET.value()
      );
    } catch (err) {
      logger.error('Stripe webhook signature failed:', err);
      res.status(400).send('Webhook signature verification failed');
      return;
    }

    if (event.type === 'checkout.session.completed') {
      const session = event.data.object as Stripe.Checkout.Session;
      const {
        invoiceId,
        ticketId,
        clientId,
        creditApplied,
        newCreditMinutes,
        creditCarriedForward,
      } = session.metadata ?? {};

      if (invoiceId) {
        await db.collection('md_invoices').doc(invoiceId).update({
          status: 'paid',
          paidAt: admin.firestore.FieldValue.serverTimestamp(),
          stripeSessionId: session.id,
          creditApplied: parseFloat(creditApplied ?? '0'),
        });
        logger.info(`Invoice ${invoiceId} marked paid via Stripe`);
      }

      if (ticketId) {
        await db.collection('md_tickets').doc(ticketId).update({
          status: 'closed',
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        });
        logger.info(`Ticket ${ticketId} closed after payment`);
      }

      // Update client credit balance
      if (clientId) {
        const clientRef = db.collection('md_clients').doc(clientId);
        const clientSnap = await clientRef.get();
        if (clientSnap.exists) {
          const current = clientSnap.data()!;
          const currentMinutes = (current.creditMinutes as number) ?? 0;
          const currentBalance = (current.creditBalance as number) ?? 0;
          const addedMinutes = parseInt(newCreditMinutes ?? '0', 10);
          const carriedForward = parseFloat(creditCarriedForward ?? '0');
          const deducted = parseFloat(creditApplied ?? '0');

          // New balance = existing balance - what was applied + new block credit (monetary equivalent of carried forward)
          const newBalance = Math.max(0, currentBalance - deducted) + (carriedForward > 0 ? carriedForward : 0);
          const newMinutes = currentMinutes + addedMinutes;

          await clientRef.update({
            creditMinutes: newMinutes,
            creditBalance: newBalance,
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
          });
          logger.info(`Client ${clientId} credit updated: minutes=${newMinutes}, balance=${newBalance}`);
        }
      }
    }

    res.status(200).json({ received: true });
  }
);

// ─── Crash Log Ingestion ──────────────────────────────────────────────────────

export const ingestCrashLog = onRequest(
  { secrets: [CRASHLOG_API_KEY], cors: true },
  async (req, res) => {
    if (req.method !== 'POST') {
      res.status(405).json({ error: 'Method not allowed' });
      return;
    }

    const apiKey = req.headers['x-api-key'];
    const configuredKey = CRASHLOG_API_KEY.value();

    if (!configuredKey || apiKey !== configuredKey) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const { clientId, errorMessage, stackTrace, url, userAction, severity, metadata } = req.body;

    if (!clientId || !errorMessage) {
      res.status(400).json({ error: 'clientId and errorMessage are required' });
      return;
    }

    const validSeverities = ['fatal', 'error', 'warning', 'info'];
    const safeSeverity = validSeverities.includes(severity) ? severity : 'error';

    try {
      let clientName: string | undefined;
      try {
        const clientSnap = await db.collection('md_clients').doc(clientId).get();
        if (clientSnap.exists) {
          clientName = clientSnap.data()?.company ?? clientSnap.data()?.name;
        }
      } catch { /* non-fatal */ }

      await db.collection('md_crash_logs').add({
        clientId,
        clientName: clientName ?? null,
        errorMessage,
        stackTrace: stackTrace ?? '',
        url: url ?? '',
        userAction: userAction ?? '',
        severity: safeSeverity,
        resolved: false,
        metadata: metadata ?? {},
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      });

      res.status(200).json({ ok: true });
    } catch (err) {
      logger.error('Failed to ingest crash log:', err);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
);
