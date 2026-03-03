"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ingestCrashLog = exports.stripeWebhook = exports.applyCredit = exports.createCheckoutSession = exports.analyseTicket = void 0;
const firestore_1 = require("firebase-functions/v2/firestore");
const https_1 = require("firebase-functions/v2/https");
const params_1 = require("firebase-functions/params");
const v2_1 = require("firebase-functions/v2");
const admin = __importStar(require("firebase-admin"));
const generative_ai_1 = require("@google/generative-ai");
const stripe_1 = __importDefault(require("stripe"));
admin.initializeApp();
const db = admin.firestore();
const GEMINI_API_KEY = (0, params_1.defineSecret)('GEMINI_API_KEY');
const CRASHLOG_API_KEY = (0, params_1.defineSecret)('CRASHLOG_API_KEY');
const STRIPE_SECRET_KEY = (0, params_1.defineSecret)('STRIPE_SECRET_KEY');
const STRIPE_WEBHOOK_SECRET = (0, params_1.defineSecret)('STRIPE_WEBHOOK_SECRET');
// ─── AI Priority Suggestion ───────────────────────────────────────────────────
// Triggered when a new ticket is created in md_tickets.
// Calls Gemini to classify priority and type, writes result back to the doc.
exports.analyseTicket = (0, firestore_1.onDocumentCreated)({ document: 'md_tickets/{ticketId}', secrets: [GEMINI_API_KEY], timeoutSeconds: 30, memory: '256MiB' }, async (event) => {
    const snap = event.data;
    if (!snap)
        return;
    const data = snap.data();
    const ticketId = event.params.ticketId;
    if (data.aiProcessed)
        return;
    const apiKey = GEMINI_API_KEY.value();
    if (!apiKey) {
        v2_1.logger.warn('GEMINI_API_KEY secret not set');
        return;
    }
    const genAI = new generative_ai_1.GoogleGenerativeAI(apiKey);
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
        const parsed = JSON.parse(clean);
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
        v2_1.logger.info(`Ticket ${ticketId} analysed: priority=${priority}, classification=${classification}`);
    }
    catch (err) {
        v2_1.logger.error(`Failed to analyse ticket ${ticketId}:`, err);
        await db.collection('md_tickets').doc(ticketId).update({
            aiProcessed: true,
            aiProcessedAt: admin.firestore.FieldValue.serverTimestamp(),
        });
    }
});
// ─── Stripe: Create Checkout Session ────────────────────────────────────────
// Called by authenticated client to get a Stripe Checkout URL for an invoice.
exports.createCheckoutSession = (0, https_1.onRequest)({ secrets: [STRIPE_SECRET_KEY], cors: ['http://localhost:5173', 'https://maintenance-hub-6bedc.web.app'] }, async (req, res) => {
    var _a, _b, _c, _d, _e, _f;
    if (req.method !== 'POST') {
        res.status(405).json({ error: 'Method not allowed' });
        return;
    }
    // Verify Firebase ID token from Authorization header
    const authHeader = (_a = req.headers.authorization) !== null && _a !== void 0 ? _a : '';
    const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
    if (!idToken) {
        res.status(401).json({ error: 'Unauthenticated' });
        return;
    }
    try {
        await admin.auth().verifyIdToken(idToken);
    }
    catch (_g) {
        res.status(401).json({ error: 'Invalid token' });
        return;
    }
    const { invoiceId, blocks5 = 0, blocks10 = 0, creditApplied = 0, newCreditMinutes = 0, creditCarriedForward = 0, } = req.body;
    if (!invoiceId) {
        res.status(400).json({ error: 'invoiceId is required' });
        return;
    }
    const invoiceSnap = await db.collection('md_invoices').doc(invoiceId).get();
    if (!invoiceSnap.exists) {
        res.status(404).json({ error: 'Invoice not found' });
        return;
    }
    const invoice = invoiceSnap.data();
    if (invoice.status !== 'unpaid') {
        res.status(400).json({ error: 'Invoice is not unpaid' });
        return;
    }
    const stripe = new stripe_1.default(STRIPE_SECRET_KEY.value());
    const appUrl = (_b = process.env.APP_URL) !== null && _b !== void 0 ? _b : 'https://maintenance-hub-6bedc.web.app';
    const stripeLineItems = [];
    // Remaining invoice amount after credit deduction
    const invoiceAmountAfterCredit = Math.max(0, invoice.amount - creditApplied);
    if (invoiceAmountAfterCredit > 0) {
        stripeLineItems.push({
            price_data: {
                currency: 'gbp',
                product_data: { name: (_c = invoice.title) !== null && _c !== void 0 ? _c : 'Maintenance Invoice' },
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
                product_data: { name: (_d = invoice.title) !== null && _d !== void 0 ? _d : 'Maintenance Invoice (covered by credit)' },
                unit_amount: 0,
            },
            quantity: 1,
        });
    }
    const session = await stripe.checkout.sessions.create({
        payment_method_types: ['card'],
        mode: 'payment',
        customer_email: (_e = invoice.clientEmail) !== null && _e !== void 0 ? _e : undefined,
        line_items: stripeLineItems,
        metadata: {
            invoiceId,
            ticketId: (_f = invoice.ticketId) !== null && _f !== void 0 ? _f : '',
            clientId: invoice.clientId,
            creditApplied: String(creditApplied),
            newCreditMinutes: String(newCreditMinutes),
            creditCarriedForward: String(creditCarriedForward),
        },
        success_url: `${appUrl}/portal/invoices?payment=success`,
        cancel_url: `${appUrl}/portal/invoices?payment=cancelled`,
    });
    res.status(200).json({ url: session.url });
});
// ─── Apply Credit (zero-cost checkout) ───────────────────────────────────────
// Called when an invoice is fully covered by existing credit — no Stripe needed.
exports.applyCredit = (0, https_1.onRequest)({ cors: ['http://localhost:5173', 'https://maintenance-hub-6bedc.web.app'] }, async (req, res) => {
    var _a, _b;
    if (req.method !== 'POST') {
        res.status(405).json({ error: 'Method not allowed' });
        return;
    }
    const authHeader = (_a = req.headers.authorization) !== null && _a !== void 0 ? _a : '';
    const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
    if (!idToken) {
        res.status(401).json({ error: 'Unauthenticated' });
        return;
    }
    try {
        await admin.auth().verifyIdToken(idToken);
    }
    catch (_c) {
        res.status(401).json({ error: 'Invalid token' });
        return;
    }
    const { invoiceId, creditApplied = 0, creditCarriedForward = 0 } = req.body;
    if (!invoiceId) {
        res.status(400).json({ error: 'invoiceId required' });
        return;
    }
    const invoiceSnap = await db.collection('md_invoices').doc(invoiceId).get();
    if (!invoiceSnap.exists) {
        res.status(404).json({ error: 'Invoice not found' });
        return;
    }
    const invoice = invoiceSnap.data();
    if (invoice.status !== 'unpaid') {
        res.status(400).json({ error: 'Invoice not unpaid' });
        return;
    }
    // Mark invoice paid
    await db.collection('md_invoices').doc(invoiceId).update({
        status: 'paid',
        paidAt: admin.firestore.FieldValue.serverTimestamp(),
        creditApplied,
    });
    // Close the ticket
    if (invoice.ticketId) {
        await db.collection('md_tickets').doc(invoice.ticketId).update({
            status: 'closed',
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        });
    }
    // Deduct credit from client balance
    if (invoice.clientId && creditApplied > 0) {
        const clientRef = db.collection('md_clients').doc(invoice.clientId);
        const clientSnap = await clientRef.get();
        if (clientSnap.exists) {
            const current = clientSnap.data();
            const newBalance = Math.max(0, ((_b = current.creditBalance) !== null && _b !== void 0 ? _b : 0) - creditApplied + creditCarriedForward);
            await clientRef.update({
                creditBalance: newBalance,
                updatedAt: admin.firestore.FieldValue.serverTimestamp(),
            });
        }
    }
    res.status(200).json({ ok: true });
});
// ─── Stripe: Webhook ──────────────────────────────────────────────────────────
// Receives Stripe events. On checkout.session.completed, marks invoice paid
// and closes the linked ticket.
exports.stripeWebhook = (0, https_1.onRequest)({ secrets: [STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET], cors: false }, async (req, res) => {
    var _a, _b, _c;
    if (req.method !== 'POST') {
        res.status(405).send('Method not allowed');
        return;
    }
    const stripe = new stripe_1.default(STRIPE_SECRET_KEY.value());
    const sig = req.headers['stripe-signature'];
    let event;
    try {
        event = stripe.webhooks.constructEvent(req.rawBody, sig, STRIPE_WEBHOOK_SECRET.value());
    }
    catch (err) {
        v2_1.logger.error('Stripe webhook signature failed:', err);
        res.status(400).send('Webhook signature verification failed');
        return;
    }
    if (event.type === 'checkout.session.completed') {
        const session = event.data.object;
        const { invoiceId, ticketId, clientId, creditApplied, newCreditMinutes, creditCarriedForward, } = (_a = session.metadata) !== null && _a !== void 0 ? _a : {};
        if (invoiceId) {
            await db.collection('md_invoices').doc(invoiceId).update({
                status: 'paid',
                paidAt: admin.firestore.FieldValue.serverTimestamp(),
                stripeSessionId: session.id,
                creditApplied: parseFloat(creditApplied !== null && creditApplied !== void 0 ? creditApplied : '0'),
            });
            v2_1.logger.info(`Invoice ${invoiceId} marked paid via Stripe`);
        }
        if (ticketId) {
            await db.collection('md_tickets').doc(ticketId).update({
                status: 'closed',
                updatedAt: admin.firestore.FieldValue.serverTimestamp(),
            });
            v2_1.logger.info(`Ticket ${ticketId} closed after payment`);
        }
        // Update client credit balance
        if (clientId) {
            const clientRef = db.collection('md_clients').doc(clientId);
            const clientSnap = await clientRef.get();
            if (clientSnap.exists) {
                const current = clientSnap.data();
                const currentMinutes = (_b = current.creditMinutes) !== null && _b !== void 0 ? _b : 0;
                const currentBalance = (_c = current.creditBalance) !== null && _c !== void 0 ? _c : 0;
                const addedMinutes = parseInt(newCreditMinutes !== null && newCreditMinutes !== void 0 ? newCreditMinutes : '0', 10);
                const carriedForward = parseFloat(creditCarriedForward !== null && creditCarriedForward !== void 0 ? creditCarriedForward : '0');
                const deducted = parseFloat(creditApplied !== null && creditApplied !== void 0 ? creditApplied : '0');
                // New balance = existing balance - what was applied + new block credit (monetary equivalent of carried forward)
                const newBalance = Math.max(0, currentBalance - deducted) + (carriedForward > 0 ? carriedForward : 0);
                const newMinutes = currentMinutes + addedMinutes;
                await clientRef.update({
                    creditMinutes: newMinutes,
                    creditBalance: newBalance,
                    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
                });
                v2_1.logger.info(`Client ${clientId} credit updated: minutes=${newMinutes}, balance=${newBalance}`);
            }
        }
    }
    res.status(200).json({ received: true });
});
// ─── Crash Log Ingestion ──────────────────────────────────────────────────────
exports.ingestCrashLog = (0, https_1.onRequest)({ secrets: [CRASHLOG_API_KEY], cors: true }, async (req, res) => {
    var _a, _b, _c;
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
        let clientName;
        try {
            const clientSnap = await db.collection('md_clients').doc(clientId).get();
            if (clientSnap.exists) {
                clientName = (_b = (_a = clientSnap.data()) === null || _a === void 0 ? void 0 : _a.company) !== null && _b !== void 0 ? _b : (_c = clientSnap.data()) === null || _c === void 0 ? void 0 : _c.name;
            }
        }
        catch ( /* non-fatal */_d) { /* non-fatal */ }
        await db.collection('md_crash_logs').add({
            clientId,
            clientName: clientName !== null && clientName !== void 0 ? clientName : null,
            errorMessage,
            stackTrace: stackTrace !== null && stackTrace !== void 0 ? stackTrace : '',
            url: url !== null && url !== void 0 ? url : '',
            userAction: userAction !== null && userAction !== void 0 ? userAction : '',
            severity: safeSeverity,
            resolved: false,
            metadata: metadata !== null && metadata !== void 0 ? metadata : {},
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
        });
        res.status(200).json({ ok: true });
    }
    catch (err) {
        v2_1.logger.error('Failed to ingest crash log:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});
//# sourceMappingURL=index.js.map