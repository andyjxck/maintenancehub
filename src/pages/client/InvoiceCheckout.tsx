import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { CreditCard, Zap, CheckCircle, ArrowLeft, Minus, Plus } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useClientInvoices } from '../../hooks/useInvoices';
import { useClientProfile } from '../../hooks/useClients';
import { auth } from '../../lib/firebase';
import { Button } from '../../components/ui/Button';
import { formatCurrency } from '../../lib/ticketHelpers';

const BLOCK_5HR = { hours: 5, price: 135, label: '5 Hour Block' };
const BLOCK_10HR = { hours: 10, price: 250, label: '10 Hour Block' };
const HOURLY_RATE = 30;

export default function InvoiceCheckout() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { profile } = useAuth();
  const { invoices } = useClientInvoices(profile?.clientId);
  const { client } = useClientProfile(profile?.clientId);

  const invoice = invoices.find(i => i.id === id);

  // How many of each block the client wants to add
  const [blocks5, setBlocks5] = useState(0);
  const [blocks10, setBlocks10] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!invoice || !client) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-surface-500 text-sm">Loading…</p>
      </div>
    );
  }

  if (invoice.status !== 'unpaid') {
    return (
      <div className="max-w-lg mx-auto mt-16 text-center space-y-4">
        <CheckCircle size={40} className="text-green-400 mx-auto" />
        <p className="text-surface-200 font-medium">This invoice has already been paid.</p>
        <Button variant="secondary" onClick={() => navigate('/portal/invoices')}>Back to Invoices</Button>
      </div>
    );
  }

  const invoiceAmount = invoice.amount;

  // Existing credit in minutes (hours-based — no monetary value stored)
  const existingCreditMinutes = client.creditMinutes ?? 0;
  const existingCreditHours = existingCreditMinutes / 60;

  // Rate for this invoice's pricing model
  const pricingModel = invoice.pricingModel ?? 'standard';
  const ratePerHour = pricingModel === 'block_5hr' ? BLOCK_5HR.price / BLOCK_5HR.hours
    : pricingModel === 'block_10hr' ? BLOCK_10HR.price / BLOCK_10HR.hours
    : HOURLY_RATE;

  // £ value of existing credit at this job's rate
  const existingCreditValue = existingCreditHours * ratePerHour;

  // New credit minutes from blocks purchased in this checkout
  const newCreditMinutesFromBlocks = (blocks5 * BLOCK_5HR.hours + blocks10 * BLOCK_10HR.hours) * 60;
  const newCreditFromBlocks = (blocks5 * BLOCK_5HR.price) + (blocks10 * BLOCK_10HR.price);

  // Total credit value available (existing + newly purchased at their block rates)
  const totalCreditValue = existingCreditValue + newCreditFromBlocks;

  // Amount deducted from credit
  const creditApplied = Math.min(totalCreditValue, invoiceAmount);

  // Remaining to charge via Stripe (invoice balance after credit)
  const remainingAfterCredit = Math.max(0, invoiceAmount - creditApplied);

  // Total Stripe charge = remaining invoice + block purchases
  const stripeTotal = remainingAfterCredit + newCreditFromBlocks;

  // Credit carried forward in minutes
  const creditValueUsedFromExisting = Math.min(existingCreditValue, creditApplied);
  const existingCreditMinsUsed = Math.round((creditValueUsedFromExisting / ratePerHour) * 60);
  const creditMinutesCarriedForward = Math.max(0, existingCreditMinutes - existingCreditMinsUsed);

  const isFreeCheckout = stripeTotal === 0;

  const handleProceed = async () => {
    setLoading(true);
    setError(null);
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) throw new Error('Not authenticated');

      if (isFreeCheckout) {
        // Fully covered by existing credit — apply credit server-side, no Stripe needed
        const res = await fetch(
          'https://us-central1-maintenance-hub-6bedc.cloudfunctions.net/applyCredit',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
            body: JSON.stringify({
              invoiceId: invoice.id,
              creditApplied,
              creditMinutesCarriedForward,
            }),
          }
        );
        const data = await res.json() as { ok?: boolean; error?: string };
        if (data.ok) {
          navigate('/portal/invoices?payment=success');
        } else {
          setError(data.error ?? 'Something went wrong');
        }
      } else {
        const res = await fetch(
          'https://createcheckoutsession-44hj4dv5yq-uc.a.run.app',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
            body: JSON.stringify({
              invoiceId: invoice.id,
              blocks5,
              blocks10,
              creditApplied,
              newCreditMinutes: newCreditMinutesFromBlocks,
              creditMinutesCarriedForward,
            }),
          }
        );
        const data = await res.json() as { url?: string; error?: string };
        if (data.url) {
          window.location.href = data.url;
        } else {
          setError(data.error ?? 'Something went wrong');
        }
      }
    } catch (err) {
      setError('Failed to connect to payment server');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto space-y-6 animate-fade-in">
      <button
        onClick={() => navigate('/portal/invoices')}
        className="flex items-center gap-2 text-sm text-surface-500 hover:text-surface-300 transition-colors"
      >
        <ArrowLeft size={14} /> Back to Invoices
      </button>

      <div>
        <h1 className="text-xl font-semibold text-surface-100">Review & Pay</h1>
        <p className="text-sm text-surface-500 mt-1">{invoice.title}</p>
      </div>

      {/* Invoice summary */}
      <div className="rounded-xl bg-surface-900/50 divide-y divide-surface-800">
        <div className="flex justify-between items-center px-4 py-3">
          <span className="text-sm text-surface-400">Invoice total</span>
          <span className="text-sm font-medium text-surface-200">{formatCurrency(invoiceAmount)}</span>
        </div>

        {existingCreditValue > 0 && (
          <div className="flex justify-between items-center px-4 py-3">
            <span className="text-sm text-surface-400">Existing credit ({Math.floor(existingCreditMinutes / 60)}h {existingCreditMinutes % 60}m)</span>
            <span className="text-sm font-medium text-green-400">−{formatCurrency(Math.min(existingCreditValue, invoiceAmount))}</span>
          </div>
        )}

        {newCreditFromBlocks > 0 && (
          <div className="flex justify-between items-center px-4 py-3">
            <span className="text-sm text-surface-400">Credit from blocks</span>
            <span className="text-sm font-medium text-green-400">−{formatCurrency(Math.min(newCreditFromBlocks, Math.max(0, invoiceAmount - existingCreditValue)))}</span>
          </div>
        )}

        <div className="flex justify-between items-center px-4 py-3">
          <span className="text-sm font-semibold text-surface-200">Amount due</span>
          <span className="text-base font-bold text-surface-100">{formatCurrency(remainingAfterCredit)}</span>
        </div>

        {creditMinutesCarriedForward > 0 && (
          <div className="flex justify-between items-center px-4 py-3 bg-green-400/5 rounded-b-xl">
            <span className="text-xs text-green-400">Credit carried forward</span>
            <span className="text-xs font-medium text-green-400">{Math.floor(creditMinutesCarriedForward / 60)}h {creditMinutesCarriedForward % 60}m</span>
          </div>
        )}
      </div>

      {/* Block upsell */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <Zap size={14} className="text-brand-400" />
          <p className="text-sm font-medium text-surface-200">Add prepaid hours to reduce your balance</p>
        </div>
        <p className="text-xs text-surface-500">
          Prepaid blocks are charged at a discounted rate (vs {formatCurrency(HOURLY_RATE)}/hr standard).
          Any unused credit carries forward to future invoices.
        </p>

        {/* 5hr block */}
        <div className="flex items-center justify-between p-4 rounded-xl bg-surface-900/50 border border-surface-800">
          <div>
            <p className="text-sm font-medium text-surface-200">{BLOCK_5HR.label}</p>
            <p className="text-xs text-surface-500">{BLOCK_5HR.hours} hours · {formatCurrency(BLOCK_5HR.price)} · {formatCurrency(BLOCK_5HR.price / BLOCK_5HR.hours)}/hr</p>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setBlocks5(b => Math.max(0, b - 1))}
              disabled={blocks5 === 0}
              className="w-7 h-7 rounded-lg bg-surface-800 hover:bg-surface-700 disabled:opacity-30 flex items-center justify-center transition-colors"
            >
              <Minus size={12} />
            </button>
            <span className="text-sm font-semibold text-surface-100 w-4 text-center">{blocks5}</span>
            <button
              onClick={() => setBlocks5(b => b + 1)}
              className="w-7 h-7 rounded-lg bg-surface-800 hover:bg-surface-700 flex items-center justify-center transition-colors"
            >
              <Plus size={12} />
            </button>
          </div>
        </div>

        {/* 10hr block */}
        <div className="flex items-center justify-between p-4 rounded-xl bg-surface-900/50 border border-surface-800">
          <div>
            <p className="text-sm font-medium text-surface-200">{BLOCK_10HR.label}</p>
            <p className="text-xs text-surface-500">{BLOCK_10HR.hours} hours · {formatCurrency(BLOCK_10HR.price)} · {formatCurrency(BLOCK_10HR.price / BLOCK_10HR.hours)}/hr</p>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setBlocks10(b => Math.max(0, b - 1))}
              disabled={blocks10 === 0}
              className="w-7 h-7 rounded-lg bg-surface-800 hover:bg-surface-700 disabled:opacity-30 flex items-center justify-center transition-colors"
            >
              <Minus size={12} />
            </button>
            <span className="text-sm font-semibold text-surface-100 w-4 text-center">{blocks10}</span>
            <button
              onClick={() => setBlocks10(b => b + 1)}
              className="w-7 h-7 rounded-lg bg-surface-800 hover:bg-surface-700 flex items-center justify-center transition-colors"
            >
              <Plus size={12} />
            </button>
          </div>
        </div>
      </div>

      {/* Total Stripe charge */}
      {(blocks5 > 0 || blocks10 > 0) && (
        <div className="rounded-xl bg-surface-900/50 divide-y divide-surface-800">
          {blocks5 > 0 && (
            <div className="flex justify-between items-center px-4 py-3">
              <span className="text-sm text-surface-400">{blocks5}× {BLOCK_5HR.label}</span>
              <span className="text-sm text-surface-200">{formatCurrency(blocks5 * BLOCK_5HR.price)}</span>
            </div>
          )}
          {blocks10 > 0 && (
            <div className="flex justify-between items-center px-4 py-3">
              <span className="text-sm text-surface-400">{blocks10}× {BLOCK_10HR.label}</span>
              <span className="text-sm text-surface-200">{formatCurrency(blocks10 * BLOCK_10HR.price)}</span>
            </div>
          )}
          <div className="flex justify-between items-center px-4 py-3">
            <span className="text-sm font-semibold text-surface-200">Total to pay via card</span>
            <span className="text-base font-bold text-surface-100">{formatCurrency(stripeTotal)}</span>
          </div>
        </div>
      )}

      {error && (
        <p className="text-sm text-red-400 bg-red-400/10 rounded-xl px-4 py-3">{error}</p>
      )}

      {isFreeCheckout && (
        <div className="rounded-xl bg-green-400/5 border border-green-400/20 divide-y divide-green-400/10">
          <div className="flex justify-between items-center px-4 py-3">
            <span className="text-sm font-semibold text-green-300">Total to pay</span>
            <span className="text-base font-bold text-green-300">{formatCurrency(0)}</span>
          </div>
          <div className="px-4 py-3">
            <p className="text-xs text-green-400/80">This invoice is fully covered by your credit balance. Nothing left to pay.</p>
          </div>
        </div>
      )}

      <Button
        className="w-full"
        icon={isFreeCheckout ? <CheckCircle size={16} /> : <CreditCard size={16} />}
        loading={loading}
        onClick={handleProceed}
      >
        {isFreeCheckout ? 'Confirm — Nothing to Pay' : `Pay ${formatCurrency(stripeTotal)} via Card`}
      </Button>

      {!isFreeCheckout && (
        <p className="text-xs text-surface-600 text-center">
          Payments processed securely by Stripe. Your card details are never stored.
        </p>
      )}
    </div>
  );
}
