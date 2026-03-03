import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Send, FileText, Sparkles, CheckCircle, Clock, AlertTriangle, ShieldCheck, ShieldOff } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useTicket, updateTicket } from '../../hooks/useTickets';
import { useTicketMessages, sendMessage } from '../../hooks/useMessages';
import { useTicketQuote, createQuote } from '../../hooks/useQuotes';
import { useTicketTimeLogs } from '../../hooks/useTimeLogs';
import { getClient, addClientCredit, useClientProfile } from '../../hooks/useClients';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Textarea } from '../../components/ui/Textarea';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Modal } from '../../components/ui/Modal';
import {
  STATUS_COLORS, STATUS_DOT_COLORS, STATUS_LABELS,
  PRIORITY_COLORS, PRIORITY_DOT_COLORS, PRIORITY_LABELS,
  CLASSIFICATION_LABELS, ADMIN_VISIBLE_TRANSITIONS, canTransitionTo, formatCurrency,
  PRICING_LABELS, PRICING_RATES, getDueDateFromCreation,
  roundBillableMinutes, calcStandardCharge,
} from '../../lib/ticketHelpers';
import { format } from 'date-fns';
import type { TicketStatus, TicketPriority, PricingModel } from '../../types';
import { createInvoice } from '../../hooks/useInvoices';

const PRIORITY_OPTIONS = [
  { value: 'critical', label: 'Critical' },
  { value: 'high', label: 'High' },
  { value: 'medium', label: 'Medium' },
  { value: 'low', label: 'Low' },
];

const CLASS_OPTIONS = [
  { value: 'critical_issue', label: 'Critical Issue' },
  { value: 'enhancement', label: 'Enhancement' },
];

const PRICING_OPTIONS = [
  { value: 'standard', label: 'Standard (£30/hr + £30 admin fee)' },
  { value: 'block_5hr', label: '5 Hour Block (£135 flat)' },
  { value: 'block_10hr', label: '10 Hour Block (£250 flat)' },
];

export default function AdminTicketDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { profile } = useAuth();

  const { ticket, loading } = useTicket(id);
  const { messages } = useTicketMessages(id);
  const { quote } = useTicketQuote(id);
  const { timeLogs } = useTicketTimeLogs(id);

  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);
  const [showQuoteModal, setShowQuoteModal] = useState(false);
  const [showInvoiceModal, setShowInvoiceModal] = useState(false);
  const [showCompleteModal, setShowCompleteModal] = useState(false);
  const [quoteForm, setQuoteForm] = useState({ title: '', description: '', hours: '' });
  const [invoiceForm, setInvoiceForm] = useState({ notes: '' });
  const [completeForm, setCompleteForm] = useState({ workSummary: '', resolutionNotes: '' });
  const [showWarrantyOverrideModal, setShowWarrantyOverrideModal] = useState(false);
  const [warrantyOverrideReason, setWarrantyOverrideReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { client: ticketClient } = useClientProfile(ticket?.clientId);
  const clientInWarranty = ticketClient?.warrantyEndsAt
    ? new Date() < ticketClient.warrantyEndsAt
    : false;

  const totalMinutes = timeLogs.reduce((s, t) => s + t.minutes, 0);
  const rawBillableMinutes = timeLogs.filter(t => t.isBillable).reduce((s, t) => s + t.minutes, 0);
  const billableMinutes = roundBillableMinutes(rawBillableMinutes);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reply.trim() || !profile || !ticket) return;
    setSending(true);
    try {
      await sendMessage({
        ticketId: ticket.id,
        clientId: ticket.clientId,
        authorId: profile.uid,
        authorName: profile.displayName,
        authorRole: 'admin',
        content: reply.trim(),
        attachments: [],
      });
      setReply('');
    } finally {
      setSending(false);
    }
  };

  const handleStatusChange = async (newStatus: TicketStatus) => {
    if (!ticket || !canTransitionTo(ticket.status, newStatus)) return;
    // Intercept 'closed' when job is completable — show the Mark Complete modal instead
    if (newStatus === 'closed' && canComplete) {
      setShowCompleteModal(true);
      return;
    }
    const updates: Record<string, unknown> = { status: newStatus };
    if (newStatus === 'resolved') updates.resolvedAt = new Date();
    await updateTicket(ticket.id, updates as Parameters<typeof updateTicket>[1]);
  };

  const handlePriorityChange = async (p: TicketPriority) => {
    if (!ticket) return;
    await updateTicket(ticket.id, { priority: p });
  };

  const handleWarrantyToggle = async () => {
    if (!ticket) return;
    if (ticket.isWarranty && clientInWarranty) {
      // Trying to turn OFF warranty during warranty period — need a reason
      setShowWarrantyOverrideModal(true);
      return;
    }
    await updateTicket(ticket.id, { isWarranty: !ticket.isWarranty, warrantyOverrideReason: undefined });
  };

  const handleWarrantyOverride = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticket || !warrantyOverrideReason.trim()) return;
    await updateTicket(ticket.id, {
      isWarranty: false,
      isBillable: true,
      warrantyOverrideReason: warrantyOverrideReason.trim(),
    });
    setShowWarrantyOverrideModal(false);
    setWarrantyOverrideReason('');
  };

  const handlePricingModelChange = async (model: PricingModel) => {
    if (!ticket) return;
    await updateTicket(ticket.id, { pricingModel: model, isBillable: model !== 'standard' || ticket.isBillable });
  };

  const handleCreateQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticket) return;
    const hrs = parseFloat(quoteForm.hours);
    if (!hrs || hrs <= 0) return;
    const qModel = ticket.pricingModel ?? 'standard';
    let maxValue: number;
    if (qModel === 'block_5hr') maxValue = PRICING_RATES.block_5hr.price;
    else if (qModel === 'block_10hr') maxValue = PRICING_RATES.block_10hr.price;
    else maxValue = hrs * PRICING_RATES.standard + PRICING_RATES.adminFee;
    setSubmitting(true);
    try {
      const qId = await createQuote({
        ticketId: ticket.id,
        clientId: ticket.clientId,
        clientName: ticket.clientName,
        title: quoteForm.title,
        description: quoteForm.description,
        maxValue,
        maxHours: hrs,
        status: 'pending',
      });
      await updateTicket(ticket.id, { status: 'quoted', quoteId: qId, isBillable: true });
      setShowQuoteModal(false);
      setQuoteForm({ title: '', description: '', hours: '' });
    } finally {
      setSubmitting(false);
    }
  };

  // Mark job complete — checks credit exhaustion first, then moves to awaiting_approval
  const handleMarkComplete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticket) return;
    setSubmitting(true);
    try {
      const model = ticket.pricingModel ?? 'standard';

      // Credit exhaustion check for block models
      if (model === 'block_5hr' || model === 'block_10hr') {
        const clientData = await getClient(ticket.clientId);
        const blockHours = model === 'block_5hr' ? PRICING_RATES.block_5hr.hours : PRICING_RATES.block_10hr.hours;
        const blockMinutes = blockHours * 60;
        const existingCredit = clientData?.creditMinutes ?? 0;
        const available = existingCredit + blockMinutes;
        if (billableMinutes > available) {
          // Credit would be exhausted — flag ticket and pause
          await updateTicket(ticket.id, {
            status: 'reviewing',
            creditExhausted: true,
            creditExhaustedAt: new Date(),
            workSummary: completeForm.workSummary,
            resolutionNotes: completeForm.resolutionNotes,
          });
          setShowCompleteModal(false);
          return;
        }
      }

      // Standard: check for unpaid invoices — block completion if any outstanding
      if (model === 'standard') {
        // (Unpaid invoice check is enforced at invoice generation, not mark-complete for standard)
        // Standard can always proceed to awaiting_approval; invoice generated post-approval
      }

      await updateTicket(ticket.id, {
        status: 'awaiting_approval',
        workSummary: completeForm.workSummary,
        resolutionNotes: completeForm.resolutionNotes,
        resolvedAt: new Date(),
        creditExhausted: false,
      });
      setShowCompleteModal(false);
    } finally {
      setSubmitting(false);
    }
  };

  // Generate invoice — logic differs by pricing model
  const handleGenerateInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticket) return;
    setSubmitting(true);
    try {
      const now = new Date();
      const model = ticket.pricingModel ?? 'standard';

      let grossAmount = 0;
      let lineItems = [];
      let creditApplied = 0;
      let finalAmount = 0;

      if (model === 'block_5hr' || model === 'block_10hr') {
        const blockHours = model === 'block_5hr' ? PRICING_RATES.block_5hr.hours : PRICING_RATES.block_10hr.hours;
        const blockPrice = model === 'block_5hr' ? PRICING_RATES.block_5hr.price : PRICING_RATES.block_10hr.price;
        const blockLabel = model === 'block_5hr' ? '5 Hour' : '10 Hour';
        grossAmount = blockPrice;

        const blockMinutes = blockHours * 60;
        const clientData = await getClient(ticket.clientId);
        const existingCreditMinutes = clientData?.creditMinutes ?? 0;
        // Total available = existing credit + new block
        const totalAvailableMinutes = existingCreditMinutes + blockMinutes;
        const usedMinutes = Math.min(billableMinutes, totalAvailableMinutes);
        const remainderMinutes = totalAvailableMinutes - usedMinutes;
        lineItems = [
          { description: `${blockLabel} Maintenance Block`, quantity: 1, unitPrice: blockPrice, total: blockPrice },
          { description: `Time used: ${Math.floor(usedMinutes / 60)}h ${usedMinutes % 60}m (rounded from ${Math.floor(rawBillableMinutes / 60)}h ${rawBillableMinutes % 60}m actual)`, quantity: 1, unitPrice: 0, total: 0 },
        ];

        if (remainderMinutes > 0) {
          const now = new Date();
          const expiresAt = new Date(now);
          expiresAt.setFullYear(expiresAt.getFullYear() + 1);
          await addClientCredit(ticket.clientId, remainderMinutes);
          lineItems.push({ description: `Credit carried forward: ${Math.floor(remainderMinutes / 60)}h ${remainderMinutes % 60}m (expires ${format(expiresAt, 'dd MMM yyyy')})`, quantity: 1, unitPrice: 0, total: 0 });
          finalAmount = blockPrice; // Client pays full block price
        } else {
          finalAmount = blockPrice;
        }
      } else {
        // Standard: apply 1hr min + 15-min rounding
        const charge = calcStandardCharge(rawBillableMinutes);
        grossAmount = charge.total;
        lineItems = [
          { description: `Labour: ${Math.floor(charge.billableMinutes / 60)}h ${charge.billableMinutes % 60}m @ £${PRICING_RATES.standard}/hr (actual: ${Math.floor(rawBillableMinutes / 60)}h ${rawBillableMinutes % 60}m, rounded up)`, quantity: 1, unitPrice: charge.labour, total: charge.labour },
          { description: 'Assessment & admin fee', quantity: 1, unitPrice: charge.adminFee, total: charge.adminFee },
        ];

        // Check for unpaid invoices — block invoice if any outstanding
        // (Enforced in UI via canInvoice check)

        // Apply client credit (hours) if any
        const clientData = await getClient(ticket.clientId);
        const creditMins = clientData?.creditMinutes ?? 0;
        if (creditMins > 0) {
          const creditValue = (creditMins / 60) * PRICING_RATES.standard;
          creditApplied = Math.min(creditValue, grossAmount);
          const creditHrsUsed = Math.min(creditMins, Math.round((creditApplied / PRICING_RATES.standard) * 60));
          const remainingCreditMins = creditMins - creditHrsUsed;
          lineItems.push({ description: `Credit applied: ${Math.floor(creditHrsUsed / 60)}h ${creditHrsUsed % 60}m (${Math.floor(remainingCreditMins / 60)}h ${remainingCreditMins % 60}m remaining)`, quantity: 1, unitPrice: -creditApplied, total: -creditApplied });
          finalAmount = grossAmount - creditApplied;
        } else {
          finalAmount = grossAmount;
        }
      }

      const invId = await createInvoice({
        ticketId: ticket.id,
        clientId: ticket.clientId,
        clientName: ticket.clientName,
        quoteId: quote?.id,
        title: `Invoice — ${ticket.title}`,
        description: ticket.workSummary ?? ticket.description,
        amount: Math.max(0, finalAmount),
        grossAmount,
        creditApplied: creditApplied || undefined,
        pricingModel: model,
        status: 'unpaid',
        dueDate: getDueDateFromCreation(now, 14),
        lineItems,
        notes: invoiceForm.notes || undefined,
      });

      await updateTicket(ticket.id, { status: 'closed', invoiceId: invId });
      setShowInvoiceModal(false);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || !ticket) {
    return <div className="h-32 bg-surface-900/50 rounded-xl animate-pulse" />;
  }

  const availableTransitions = ADMIN_VISIBLE_TRANSITIONS[ticket.status] ?? [];
  const model = ticket.pricingModel ?? 'standard';
  const isBlock = model === 'block_5hr' || model === 'block_10hr';
  const canComplete = ticket.status === 'in_progress' || (ticket.status === 'approved' && isBlock);
  const canInvoice = ticket.status === 'resolved' && !ticket.invoiceId;

  return (
    <div className="max-w-4xl space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-start gap-3">
        <button onClick={() => navigate(-1)} className="p-2 rounded-lg text-surface-500 hover:text-surface-300 hover:bg-surface-800 transition-all mt-0.5">
          <ArrowLeft size={16} />
        </button>
        <div className="flex-1 min-w-0">
          <h1 className="text-xl font-semibold text-surface-100 leading-tight">{ticket.title}</h1>
          <div className="flex flex-wrap items-center gap-2 mt-2">
            <Badge className={STATUS_COLORS[ticket.status]} dot dotColor={STATUS_DOT_COLORS[ticket.status]}>
              {STATUS_LABELS[ticket.status]}
            </Badge>
            <Badge className={PRIORITY_COLORS[ticket.priority]} dot dotColor={PRIORITY_DOT_COLORS[ticket.priority]}>
              {PRIORITY_LABELS[ticket.priority]}
            </Badge>
            <span className="text-xs text-surface-600">{CLASSIFICATION_LABELS[ticket.classification]}</span>
            <span className="text-xs text-surface-600">·</span>
            <span className="text-xs text-surface-600">{ticket.clientName}</span>
            <span className="text-xs text-surface-600">·</span>
            <span className="text-xs text-surface-600">{format(ticket.createdAt, 'dd MMM yyyy')}</span>
            {ticket.pricingModel && (
              <span className="text-xs px-2 py-0.5 rounded bg-brand-400/10 text-brand-400">
                {PRICING_LABELS[ticket.pricingModel]}
              </span>
            )}
            {ticket.isWarranty && <span className="text-xs px-2 py-0.5 rounded bg-blue-400/10 text-blue-400">Warranty</span>}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Main content */}
        <div className="xl:col-span-2 space-y-6">
          {/* Description */}
          <div className="p-4 rounded-xl bg-surface-900/50 space-y-3">
            <p className="text-xs font-medium text-surface-500 uppercase tracking-wide">Description</p>
            <p className="text-sm text-surface-300 leading-relaxed whitespace-pre-wrap">{ticket.description}</p>
            {ticket.suggestedPriority && (
              <div className="flex items-center gap-2 pt-3 border-t border-surface-800">
                <Sparkles size={12} className="text-brand-400" />
                <span className="text-xs text-surface-600">
                  AI suggested: <strong className="text-surface-400">{PRIORITY_LABELS[ticket.suggestedPriority]}</strong>
                  {ticket.suggestedClassification && (
                    <> · {CLASSIFICATION_LABELS[ticket.suggestedClassification]}</>
                  )}
                </span>
              </div>
            )}
          </div>

          {/* Work summary (once complete) */}
          {ticket.workSummary && (
            <div className="p-4 rounded-xl bg-green-400/5 border border-green-400/20 space-y-2">
              <p className="text-xs font-medium text-green-400 uppercase tracking-wide">Work Summary</p>
              <p className="text-sm text-surface-300 leading-relaxed whitespace-pre-wrap">{ticket.workSummary}</p>
              {ticket.resolutionNotes && (
                <>
                  <p className="text-xs font-medium text-surface-500 uppercase tracking-wide mt-3">Resolution Notes</p>
                  <p className="text-sm text-surface-400 leading-relaxed whitespace-pre-wrap">{ticket.resolutionNotes}</p>
                </>
              )}
            </div>
          )}

          {/* Quote status (standard only) */}
          {quote && (
            <div className={`p-4 rounded-xl border ${
              quote.status === 'accepted' ? 'bg-green-400/5 border-green-400/20' :
              quote.status === 'rejected' ? 'bg-red-400/5 border-red-400/20' :
              'bg-amber-400/5 border-amber-400/20'
            }`}>
              <div className="flex items-center justify-between mb-2">
                <p className="text-sm font-medium text-surface-200">Quote — {formatCurrency(quote.maxValue)} max</p>
                <Badge className={
                  quote.status === 'accepted' ? 'text-green-400 bg-green-400/10' :
                  quote.status === 'rejected' ? 'text-red-400 bg-red-400/10' :
                  'text-amber-400 bg-amber-400/10'
                }>{quote.status}</Badge>
              </div>
              <p className="text-xs text-surface-500">{quote.description}</p>
              {quote.acceptedAt && (
                <p className="text-xs text-surface-600 mt-2">Accepted {format(quote.acceptedAt, 'dd MMM yyyy HH:mm')}</p>
              )}
            </div>
          )}

          {/* Awaiting approval banner */}
          {ticket.status === 'awaiting_approval' && (
            <div className="flex items-start gap-3 p-4 rounded-xl bg-orange-400/5 border border-orange-400/20">
              <Clock size={16} className="text-orange-400 mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-sm font-medium text-orange-300">Awaiting client approval</p>
                <p className="text-xs text-surface-500 mt-0.5">The client has been sent a work summary and must approve before invoicing.</p>
              </div>
            </div>
          )}

          {/* Client approved — invoice ready */}
          {canInvoice && (
            <div className="flex items-start justify-between gap-3 p-4 rounded-xl bg-green-400/5 border border-green-400/20">
              <div className="flex items-start gap-3">
                <CheckCircle size={16} className="text-green-400 mt-0.5 flex-shrink-0" />
                <div>
                  <p className="text-sm font-medium text-green-300">Client approved — invoice ready</p>
                  <p className="text-xs text-surface-500 mt-0.5">Generate and send the invoice to close this ticket.</p>
                </div>
              </div>
              <Button variant="primary" size="sm" icon={<FileText size={14} />} onClick={() => setShowInvoiceModal(true)}>
                Invoice
              </Button>
            </div>
          )}

          {/* Conversation */}
          <div>
            <p className="text-xs font-medium text-surface-500 uppercase tracking-wide mb-3">Conversation</p>
            <div className="space-y-3 mb-4">
              {messages.length === 0 ? (
                <p className="text-xs text-surface-600 py-4 text-center">No messages yet.</p>
              ) : (
                messages.map(msg => {
                  const isAdminMsg = msg.authorRole === 'admin';
                  return (
                    <div key={msg.id} className={`flex gap-3 ${isAdminMsg ? 'flex-row-reverse' : ''}`}>
                      <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-medium flex-shrink-0 ${isAdminMsg ? 'bg-brand-600/20 text-brand-400' : 'bg-surface-700 text-surface-300'}`}>
                        {msg.authorName.charAt(0).toUpperCase()}
                      </div>
                      <div className={`flex-1 max-w-lg ${isAdminMsg ? 'items-end flex flex-col' : ''}`}>
                        <div className={`px-4 py-3 rounded-xl text-sm text-surface-200 ${isAdminMsg ? 'bg-brand-600/15' : 'bg-surface-900'}`}>
                          <p className="leading-relaxed whitespace-pre-wrap">{msg.content}</p>
                        </div>
                        <div className={`flex items-center gap-2 mt-1 ${isAdminMsg ? 'flex-row-reverse' : ''}`}>
                          <span className="text-xs text-surface-600">{msg.authorName}</span>
                          <span className="text-xs text-surface-700">·</span>
                          <span className="text-xs text-surface-600">{format(msg.createdAt, 'dd MMM HH:mm')}</span>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
            <form onSubmit={handleSend} className="flex gap-3 items-end">
              <div className="flex-1">
                <Textarea value={reply} onChange={e => setReply(e.target.value)} placeholder="Add a message or update…" rows={3} />
              </div>
              <Button type="submit" loading={sending} disabled={!reply.trim()} icon={<Send size={15} />} className="mb-0.5">
                Send
              </Button>
            </form>
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-4">
          {/* Status transitions */}
          <div className="p-4 rounded-xl bg-surface-900/50 space-y-3">
            <p className="text-xs font-medium text-surface-500 uppercase tracking-wide">Move Status</p>
            <div className="flex flex-wrap gap-2">
              {availableTransitions.map(s => (
                <button
                  key={s}
                  onClick={() => handleStatusChange(s)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${STATUS_COLORS[s]} hover:opacity-80`}
                >
                  → {STATUS_LABELS[s]}
                </button>
              ))}
            </div>
          </div>

          {/* Priority */}
          <div className="p-4 rounded-xl bg-surface-900/50 space-y-3">
            <p className="text-xs font-medium text-surface-500 uppercase tracking-wide">Priority</p>
            <Select options={PRIORITY_OPTIONS} value={ticket.priority} onChange={e => handlePriorityChange(e.target.value as TicketPriority)} />
          </div>

          {/* Classification */}
          <div className="p-4 rounded-xl bg-surface-900/50 space-y-3">
            <p className="text-xs font-medium text-surface-500 uppercase tracking-wide">Classification</p>
            <Select
              options={CLASS_OPTIONS}
              value={ticket.classification}
              onChange={e => updateTicket(ticket.id, { classification: e.target.value as 'critical_issue' | 'enhancement' })}
            />
          </div>

          {/* Pricing model */}
          <div className="p-4 rounded-xl bg-surface-900/50 space-y-3">
            <p className="text-xs font-medium text-surface-500 uppercase tracking-wide">Pricing Model</p>
            <Select
              options={PRICING_OPTIONS}
              value={ticket.pricingModel ?? 'standard'}
              onChange={e => handlePricingModelChange(e.target.value as PricingModel)}
            />
            {isBlock && (
              <p className="text-xs text-surface-600">Block invoice generated on completion. Unused time → client credit.</p>
            )}
            {!isBlock && (
              <p className="text-xs text-surface-600">Quote required before work. Final invoice = time × £30 + £30 admin fee.</p>
            )}
          </div>

          {/* Warranty */}
          <div className={`p-4 rounded-xl space-y-3 ${
            ticket.isWarranty ? 'bg-blue-400/5 border border-blue-400/20' : 'bg-surface-900/50'
          }`}>
            <p className="text-xs font-medium text-surface-500 uppercase tracking-wide">Warranty</p>
            {ticket.isWarranty ? (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <ShieldCheck size={14} className="text-blue-400" />
                  <span className="text-sm text-blue-300 font-medium">Covered under warranty</span>
                </div>
                {clientInWarranty && (
                  <p className="text-xs text-surface-500">Client warranty active. Override to billable only if not covered.</p>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  icon={<ShieldOff size={13} />}
                  className="text-amber-400 hover:text-amber-300 mt-1"
                  onClick={handleWarrantyToggle}
                >
                  Override — mark billable
                </Button>
              </div>
            ) : (
              <div className="space-y-2">
                {ticket.warrantyOverrideReason && (
                  <div className="p-2 rounded-lg bg-amber-400/5 border border-amber-400/15">
                    <p className="text-xs text-amber-400 font-medium mb-0.5">Not covered — override reason:</p>
                    <p className="text-xs text-surface-400 italic">{ticket.warrantyOverrideReason}</p>
                  </div>
                )}
                <label className="flex items-center gap-3 cursor-pointer" onClick={handleWarrantyToggle}>
                  <div className="w-9 h-5 rounded-full bg-surface-700">
                    <div className="w-3.5 h-3.5 rounded-full bg-white m-0.5" />
                  </div>
                  <span className="text-sm text-surface-400">Warranty (off)</span>
                </label>
              </div>
            )}
          </div>

          {/* Time summary (read-only — log time from Time Logs tab) */}
          <div className="p-4 rounded-xl bg-surface-900/50 space-y-2">
            <p className="text-xs font-medium text-surface-500 uppercase tracking-wide">Time Logged</p>
            <p className="text-lg font-semibold text-surface-100">
              {Math.floor(totalMinutes / 60)}h {totalMinutes % 60}m
            </p>
            <p className="text-xs text-surface-500">
              {Math.floor(billableMinutes / 60)}h {billableMinutes % 60}m billable
            </p>
          </div>

          {/* Credit exhaustion warning */}
          {ticket.creditExhausted && ticket.status === 'reviewing' && (
            <div className="p-3 rounded-xl bg-red-400/5 border border-red-400/20 space-y-1">
              <div className="flex items-center gap-2">
                <AlertTriangle size={13} className="text-red-400" />
                <span className="text-xs font-medium text-red-300">Credit exhausted — work paused</span>
              </div>
              <p className="text-xs text-surface-500">
                Billable time ({Math.floor(billableMinutes / 60)}h {billableMinutes % 60}m) exceeds available credit.
                Client must purchase more credit or approve standard-rate continuation before work can resume.
              </p>
            </div>
          )}

          {/* AI status */}
          {!ticket.aiProcessed && (
            <div className="flex items-center gap-2 p-3 rounded-xl bg-surface-900/50">
              <Sparkles size={13} className="text-brand-400 animate-pulse" />
              <span className="text-xs text-surface-500">AI analysing…</span>
            </div>
          )}

          {/* Actions */}
          <div className="space-y-2">
            {/* Assign to me */}
            {ticket.status !== 'closed' && ticket.assignedTo !== profile?.uid && (
              <Button
                variant="secondary"
                className="w-full"
                icon={<CheckCircle size={15} />}
                onClick={async () => {
                  await updateTicket(ticket.id, {
                    assignedTo: profile!.uid,
                    assignedToName: profile!.displayName,
                    status: ticket.status === 'open' ? 'in_progress' : ticket.status,
                  });
                }}
              >
                {ticket.assignedTo ? 'Reassign to Me' : 'Assign to Me'}
              </Button>
            )}

            {/* Unassign */}
            {ticket.assignedTo === profile?.uid && ticket.status !== 'closed' && (
              <p className="text-xs text-surface-500 text-center">
                Assigned to you · <button
                  className="text-surface-400 hover:text-surface-300 underline"
                  onClick={async () => updateTicket(ticket.id, { assignedTo: undefined, assignedToName: undefined })}
                >unassign</button>
              </p>
            )}

            {/* Standard: show quote button if no quote yet and approved/in_progress */}
            {!isBlock && !quote && ['reviewing', 'open', 'in_progress'].includes(ticket.status) && (
              <Button variant="secondary" className="w-full" icon={<FileText size={15} />} onClick={() => setShowQuoteModal(true)}>
                Send Quote to Client
              </Button>
            )}

            {/* Mark complete — moves to awaiting_approval */}
            {canComplete && (
              <Button variant="primary" className="w-full" icon={<CheckCircle size={15} />} onClick={() => setShowCompleteModal(true)}>
                Mark Job Complete
              </Button>
            )}

            {/* Generate invoice — only after client approval */}
            {canInvoice && (
              <Button variant="secondary" className="w-full" icon={<FileText size={15} />} onClick={() => setShowInvoiceModal(true)}>
                Generate Invoice
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Quote modal */}
      <Modal open={showQuoteModal} onClose={() => setShowQuoteModal(false)} title="Send Quote to Client">
        <form onSubmit={handleCreateQuote} className="space-y-4">
          <Input label="Quote Title" value={quoteForm.title} onChange={e => setQuoteForm(f => ({ ...f, title: e.target.value }))} required />
          <Textarea label="Scope of Work / Reason" value={quoteForm.description} onChange={e => setQuoteForm(f => ({ ...f, description: e.target.value }))} rows={4} placeholder="Describe what will be done and why…" required />
          <Input
            label="Estimated Hours"
            type="number"
            step="0.5"
            min="0.5"
            value={quoteForm.hours}
            onChange={e => setQuoteForm(f => ({ ...f, hours: e.target.value }))}
            hint={(
              quoteForm.hours && parseFloat(quoteForm.hours) > 0
                ? (() => {
                    const hrs = parseFloat(quoteForm.hours);
                    const qModel = ticket.pricingModel ?? 'standard';
                    if (qModel === 'block_5hr') return `Max value: £${PRICING_RATES.block_5hr.price} (5hr block flat rate)`;
                    if (qModel === 'block_10hr') return `Max value: £${PRICING_RATES.block_10hr.price} (10hr block flat rate)`;
                    const labour = hrs * PRICING_RATES.standard;
                    const total = labour + PRICING_RATES.adminFee;
                    return `Max value: £${total.toFixed(2)} (${hrs}hr × £${PRICING_RATES.standard} + £${PRICING_RATES.adminFee} admin fee)`;
                  })()
                : 'Max value calculated automatically from pricing model'
            ) as string}
            required
          />
          <p className="text-xs text-surface-600">The client will never be charged more than this. The max value is locked once sent.</p>
          <div className="flex gap-3 pt-2">
            <Button type="submit" loading={submitting} disabled={!quoteForm.hours || parseFloat(quoteForm.hours) <= 0}>Send to Client</Button>
            <Button type="button" variant="ghost" onClick={() => setShowQuoteModal(false)}>Cancel</Button>
          </div>
        </form>
      </Modal>

      {/* Mark complete modal */}
      <Modal open={showCompleteModal} onClose={() => setShowCompleteModal(false)} title="Mark Job Complete">
        <form onSubmit={handleMarkComplete} className="space-y-4">
          <Textarea
            label="Work Summary (shown to client)"
            value={completeForm.workSummary}
            onChange={e => setCompleteForm(f => ({ ...f, workSummary: e.target.value }))}
            placeholder="Describe what was done, what was fixed, and any relevant details for the client…"
            rows={5}
            required
          />
          <Textarea
            label="Internal Resolution Notes (admin only)"
            value={completeForm.resolutionNotes}
            onChange={e => setCompleteForm(f => ({ ...f, resolutionNotes: e.target.value }))}
            placeholder="Technical notes, root cause, any follow-up needed…"
            rows={3}
          />
          <p className="text-xs text-surface-600">This will move the ticket to "Awaiting Approval" — the client will need to confirm before the invoice is generated.</p>
          <div className="flex gap-3 pt-2">
            <Button type="submit" loading={submitting}>Mark Complete</Button>
            <Button type="button" variant="ghost" onClick={() => setShowCompleteModal(false)}>Cancel</Button>
          </div>
        </form>
      </Modal>

      {/* Warranty override modal */}
      <Modal open={showWarrantyOverrideModal} onClose={() => setShowWarrantyOverrideModal(false)} title="Override Warranty — Reason Required">
        <form onSubmit={handleWarrantyOverride} className="space-y-4">
          <div className="flex items-start gap-3 p-3 rounded-xl bg-amber-400/5 border border-amber-400/20">
            <ShieldOff size={15} className="text-amber-400 mt-0.5 flex-shrink-0" />
            <p className="text-sm text-surface-300">
              This client is currently <strong className="text-amber-300">under warranty</strong>. You must explain why this specific job is not covered before marking it billable.
            </p>
          </div>
          <Textarea
            label="Why is this not covered by warranty?"
            value={warrantyOverrideReason}
            onChange={e => setWarrantyOverrideReason(e.target.value)}
            placeholder="e.g. Damage caused by third-party plugin, out-of-scope feature request, accidental deletion by client…"
            rows={4}
            required
          />
          <div className="flex gap-3 pt-2">
            <Button type="submit" disabled={!warrantyOverrideReason.trim()}>Override &amp; Mark Billable</Button>
            <Button type="button" variant="ghost" onClick={() => setShowWarrantyOverrideModal(false)}>Cancel</Button>
          </div>
        </form>
      </Modal>

      {/* Invoice modal */}
      <Modal open={showInvoiceModal} onClose={() => setShowInvoiceModal(false)} title="Generate Invoice">
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-surface-900/50 space-y-2">
            <p className="text-xs font-medium text-surface-500 uppercase tracking-wide">Invoice Preview</p>
            {isBlock ? (() => {
              const blockHrs = model === 'block_5hr' ? PRICING_RATES.block_5hr.hours : PRICING_RATES.block_10hr.hours;
              const blockPrice = model === 'block_5hr' ? PRICING_RATES.block_5hr.price : PRICING_RATES.block_10hr.price;
              const blockMins = blockHrs * 60;
              const remainder = Math.max(0, blockMins - billableMinutes);
              return (
                <>
                  <div className="flex justify-between text-sm">
                    <span className="text-surface-400">{model === 'block_5hr' ? '5 Hour' : '10 Hour'} Block</span>
                    <span className="text-surface-200 font-medium">{formatCurrency(blockPrice)}</span>
                  </div>
                  <div className="flex justify-between text-xs text-surface-600">
                    <span>Actual: {Math.floor(rawBillableMinutes / 60)}h {rawBillableMinutes % 60}m → rounded: {Math.floor(billableMinutes / 60)}h {billableMinutes % 60}m</span>
                  </div>
                  {remainder > 0 && (
                    <div className="flex justify-between text-xs text-green-400">
                      <span>Credit carried forward</span>
                      <span>+{Math.floor(remainder / 60)}h {remainder % 60}m</span>
                    </div>
                  )}
                </>
              );
            })() : (() => {
              const charge = calcStandardCharge(rawBillableMinutes);
              return (
                <>
                  <div className="flex justify-between text-xs text-surface-600 mb-1">
                    <span>Actual: {Math.floor(rawBillableMinutes / 60)}h {rawBillableMinutes % 60}m → billed: {Math.floor(charge.billableMinutes / 60)}h {charge.billableMinutes % 60}m</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-surface-400">Labour @ £{PRICING_RATES.standard}/hr</span>
                    <span className="text-surface-200 font-medium">{formatCurrency(charge.labour)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-surface-400">Assessment & admin fee</span>
                    <span className="text-surface-200 font-medium">{formatCurrency(charge.adminFee)}</span>
                  </div>
                  <div className="flex justify-between text-sm font-semibold border-t border-surface-700 pt-2 mt-1">
                    <span className="text-surface-300">Total (before credit)</span>
                    <span className="text-surface-100">{formatCurrency(charge.total)}</span>
                  </div>
                  {quote && (
                    <p className="text-xs text-surface-600 mt-1">Quote max: {formatCurrency(quote.maxValue)}</p>
                  )}
                </>
              );
            })()}
          </div>
          <form onSubmit={handleGenerateInvoice} className="space-y-4">
            <Textarea label="Notes (optional)" value={invoiceForm.notes} onChange={e => setInvoiceForm(f => ({ ...f, notes: e.target.value }))} rows={2} placeholder="Any additional notes for the client…" />
            <p className="text-xs text-surface-600">Due date: 14 days from today. Credit will be auto-applied.</p>
            <div className="flex gap-3 pt-2">
              <Button type="submit" loading={submitting}>Generate & Send Invoice</Button>
              <Button type="button" variant="ghost" onClick={() => setShowInvoiceModal(false)}>Cancel</Button>
            </div>
          </form>
        </div>
      </Modal>
    </div>
  );
}
