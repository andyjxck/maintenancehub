import { useState, useRef, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Send, CheckCircle, XCircle, Clock, Sparkles, ThumbsUp, AlertTriangle, MessageSquare, Mail, Phone } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useTicket, updateTicket } from '../../hooks/useTickets';
import { useTicketMessages, sendMessage } from '../../hooks/useMessages';
import { useTicketQuote, acceptQuote, rejectQuote } from '../../hooks/useQuotes';
import { generateInvoiceForTicket } from '../../lib/generateInvoice';
import { useUserProfile } from '../../hooks/useUserProfile';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Textarea } from '../../components/ui/Textarea';
import { Modal } from '../../components/ui/Modal';
import {
  STATUS_COLORS, STATUS_DOT_COLORS, STATUS_LABELS,
  PRIORITY_COLORS, PRIORITY_DOT_COLORS, PRIORITY_LABELS,
  CLASSIFICATION_LABELS, PRICING_LABELS, formatCurrency,
} from '../../lib/ticketHelpers';
import { format } from 'date-fns';

const BUSINESS_WHATSAPP = import.meta.env.VITE_WHATSAPP_NUMBER ?? '';

export default function TicketDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { profile } = useAuth();
  const { ticket, loading: ticketLoading } = useTicket(id);
  const { messages, loading: messagesLoading } = useTicketMessages(id);
  const { quote } = useTicketQuote(id);

  const { profile: assignedAdmin } = useUserProfile(ticket?.assignedTo);

  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);
  const [quoteAction, setQuoteAction] = useState<'accepting' | 'rejecting' | null>(null);
  const [approving, setApproving] = useState(false);
  const [showRejectWorkModal, setShowRejectWorkModal] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [rejecting, setRejecting] = useState(false);
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [emailSubject, setEmailSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');
  const [sendingEmail, setSendingEmail] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const conversationRef = useRef<HTMLDivElement>(null);

  // Scroll to bottom whenever new messages arrive
  useEffect(() => {
    if (messages.length > 0) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages.length]);

  const scrollToConversation = () => {
    if (!conversationRef.current) return;
    const main = conversationRef.current.closest('main');
    if (main) {
      const top = conversationRef.current.getBoundingClientRect().top - main.getBoundingClientRect().top + main.scrollTop;
      main.scrollTo({ top, behavior: 'smooth' });
    } else {
      conversationRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  };

  // In-app email: sends as a message flagged [EMAIL REQUEST]
  const handleSendEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !ticket || !emailBody.trim()) return;
    setSendingEmail(true);
    try {
      await sendMessage({
        ticketId: ticket.id,
        clientId: ticket.clientId,
        authorId: profile.uid,
        authorName: profile.displayName,
        authorRole: profile.role,
        content: `[EMAIL REQUEST]${emailSubject ? ` Subject: ${emailSubject}\n` : '\n'}${emailBody.trim()}`,
      });
      setShowEmailModal(false);
      setEmailSubject('');
      setEmailBody('');
    } finally {
      setSendingEmail(false);
    }
  };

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
        authorRole: profile.role,
        content: reply.trim(),
        attachments: [],
      });
      setReply('');
    } finally {
      setSending(false);
    }
  };

  const handleAcceptQuote = async () => {
    if (!quote) return;
    setQuoteAction('accepting');
    try {
      await acceptQuote(quote.id);
    } finally {
      setQuoteAction(null);
    }
  };

  const handleRejectQuote = async () => {
    if (!quote) return;
    setQuoteAction('rejecting');
    try {
      await rejectQuote(quote.id);
    } finally {
      setQuoteAction(null);
    }
  };

  const handleApproveWork = async () => {
    if (!ticket || approving) return;
    setApproving(true);
    try {
      await generateInvoiceForTicket(ticket, quote?.id, { skipCreditWrite: true });
    } catch (err) {
      setApproving(false);
      throw err;
    }
    // Intentionally do NOT reset approving — the awaiting_approval block will
    // unmount once the Firestore realtime update arrives, preventing double-clicks.
  };

  const handleRejectWork = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticket || !profile || !rejectReason.trim()) return;
    setRejecting(true);
    try {
      await sendMessage({
        ticketId: ticket.id,
        clientId: ticket.clientId,
        authorId: profile.uid,
        authorName: profile.displayName,
        authorRole: profile.role,
        content: `[WORK REJECTED] I am not satisfied with the work completed. Reason:\n\n${rejectReason.trim()}`,
      });
      await updateTicket(ticket.id, { status: 'in_progress' });
      setShowRejectWorkModal(false);
      setRejectReason('');
    } finally {
      setRejecting(false);
    }
  };

  if (ticketLoading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-8 w-64 bg-surface-800 rounded-lg" />
        <div className="h-32 bg-surface-900/50 rounded-xl" />
      </div>
    );
  }

  if (!ticket) {
    return (
      <div className="text-center py-20">
        <p className="text-surface-500">Ticket not found.</p>
        <Button variant="ghost" onClick={() => navigate(-1)} className="mt-4">Go back</Button>
      </div>
    );
  }

  return (
    <div className="max-w-3xl space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-start gap-3">
        <button
          onClick={() => navigate(-1)}
          className="p-2 rounded-lg text-surface-500 hover:text-surface-300 hover:bg-surface-800 transition-all mt-0.5"
        >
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
            <span className="text-xs text-surface-600">
              {CLASSIFICATION_LABELS[ticket.classification]}
            </span>
            {ticket.pricingModel && (
              <span className="text-xs px-2 py-0.5 rounded bg-brand-400/10 text-brand-400">
                {PRICING_LABELS[ticket.pricingModel]}
              </span>
            )}
            <span className="text-xs text-surface-600">·</span>
            <span className="text-xs text-surface-600">
              Opened {format(ticket.createdAt, 'dd MMM yyyy')}
            </span>
          </div>
        </div>
      </div>

      {/* Description */}
      <div className="p-4 rounded-xl bg-surface-900/50">
        <p className="text-xs font-medium text-surface-500 uppercase tracking-wide mb-2">Description</p>
        <p className="text-sm text-surface-300 leading-relaxed whitespace-pre-wrap">{ticket.description}</p>
      </div>

      {/* Assigned admin contact panel */}
      {ticket.assignedTo && (
        <div className="p-4 rounded-xl bg-surface-900/50 space-y-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-brand-600/20 flex items-center justify-center text-xs font-medium text-brand-400 flex-shrink-0">
              {(assignedAdmin?.displayName ?? ticket.assignedToName ?? 'A').charAt(0).toUpperCase()}
            </div>
            <div>
              <p className="text-sm font-medium text-surface-200">
                {assignedAdmin?.displayName ?? ticket.assignedToName ?? 'Support Team'}
              </p>
              <p className="text-xs text-surface-500">Assigned to your ticket</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              size="sm"
              icon={<MessageSquare size={13} />}
              onClick={scrollToConversation}
            >
              Message
            </Button>
            <Button
              variant="secondary"
              size="sm"
              icon={<Mail size={13} />}
              onClick={() => setShowEmailModal(true)}
            >
              Send Email
            </Button>
            {BUSINESS_WHATSAPP && (
              <a
                href={`https://wa.me/${BUSINESS_WHATSAPP.replace(/\D/g, '')}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Button variant="secondary" size="sm" icon={<Phone size={13} />}>
                  WhatsApp
                </Button>
              </a>
            )}
          </div>
        </div>
      )}

      {/* Email modal */}
      <Modal open={showEmailModal} onClose={() => setShowEmailModal(false)} title="Send Email">
        <form onSubmit={handleSendEmail} className="space-y-4">
          <p className="text-xs text-surface-500">
            Your message will be sent to the support team and logged on this ticket.
          </p>
          <input
            className="w-full px-3 py-2 rounded-lg bg-surface-800 border border-surface-700 text-sm text-surface-200 placeholder-surface-600 focus:outline-none focus:border-brand-500"
            placeholder="Subject (optional)"
            value={emailSubject}
            onChange={e => setEmailSubject(e.target.value)}
          />
          <Textarea
            label="Message"
            value={emailBody}
            onChange={e => setEmailBody(e.target.value)}
            rows={5}
            placeholder="Your message…"
            required
          />
          <div className="flex gap-3">
            <Button type="submit" loading={sendingEmail} icon={<Send size={14} />}>Send</Button>
            <Button type="button" variant="ghost" onClick={() => setShowEmailModal(false)}>Cancel</Button>
          </div>
        </form>
      </Modal>

      {/* Credit exhausted — work paused */}
      {ticket.creditExhausted && ticket.status === 'reviewing' && (
        <div className="p-5 rounded-xl bg-red-400/5 border border-red-400/20 space-y-3">
          <div className="flex items-start gap-3">
            <AlertTriangle size={16} className="text-red-400 mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-sm font-semibold text-red-300">Work Paused — Action Required</p>
              <p className="text-xs text-surface-500 mt-0.5">
                Your prepaid credit has been exhausted during this job. Work has been paused and a backup/snapshot has been created.
                Please choose one of the following options:
              </p>
            </div>
          </div>
          <ul className="space-y-1 text-xs text-surface-400 pl-7 list-disc">
            <li>Purchase an additional prepaid time block (5hr or 10hr)</li>
            <li>Approve continuation at standard rate (£30/hour)</li>
            <li>Instruct that work should stop</li>
          </ul>
          <p className="text-xs text-surface-500 pl-0">Please send a message below or contact your account manager to proceed.</p>
        </div>
      )}

      {/* Work summary — shown when job is complete */}
      {ticket.workSummary && (
        <div className="p-5 rounded-xl bg-green-400/5 border border-green-400/20 space-y-2">
          <p className="text-xs font-medium text-green-400 uppercase tracking-wide">Work Completed</p>
          <p className="text-sm text-surface-300 leading-relaxed whitespace-pre-wrap">{ticket.workSummary}</p>
        </div>
      )}

      {/* Awaiting approval — client action required */}
      {ticket.status === 'awaiting_approval' && (
        <div className="p-5 rounded-xl bg-orange-400/5 border border-orange-400/20 space-y-4">
          <div className="flex items-start gap-3">
            <ThumbsUp size={16} className="text-orange-400 mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-sm font-semibold text-orange-300">Work Complete — Your Approval Needed</p>
              <p className="text-xs text-surface-500 mt-0.5">Review the work summary above. If you're happy, approve and we'll generate the invoice. If something isn't right, reject it with a reason.</p>
            </div>
          </div>
          <div className="flex gap-3">
            <Button
              variant="success"
              icon={<CheckCircle size={15} />}
              loading={approving}
              onClick={handleApproveWork}
            >
              Approve & Request Invoice
            </Button>
            <Button
              variant="ghost"
              icon={<XCircle size={15} />}
              className="text-red-400 hover:text-red-300"
              onClick={() => setShowRejectWorkModal(true)}
            >
              Reject Work
            </Button>
          </div>
        </div>
      )}

      {/* Reject work modal */}
      <Modal open={showRejectWorkModal} onClose={() => setShowRejectWorkModal(false)} title="Reject Work — Reason Required">
        <form onSubmit={handleRejectWork} className="space-y-4">
          <div className="flex items-start gap-3 p-3 rounded-xl bg-red-400/5 border border-red-400/20">
            <XCircle size={15} className="text-red-400 mt-0.5 flex-shrink-0" />
            <p className="text-sm text-surface-300">Your reason will be sent to the support team as a message and the ticket will be moved back to <strong className="text-surface-200">In Progress</strong> for further work.</p>
          </div>
          <Textarea
            label="What isn't right?"
            value={rejectReason}
            onChange={e => setRejectReason(e.target.value)}
            placeholder="Describe what wasn't completed correctly or what still needs to be done…"
            rows={4}
            required
          />
          <div className="flex gap-3 pt-2">
            <Button type="submit" loading={rejecting} disabled={!rejectReason.trim()} className="bg-red-500/80 hover:bg-red-500 text-white border-0">Send Rejection</Button>
            <Button type="button" variant="ghost" onClick={() => setShowRejectWorkModal(false)}>Cancel</Button>
          </div>
        </form>
      </Modal>

      {/* Priority suggestion notice */}
      {ticket.suggestedPriority && ticket.suggestedPriority !== ticket.priority && (
        <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-surface-900/30">
          <Sparkles size={13} className="text-brand-400" />
          <span className="text-xs text-surface-500">
            System suggested <strong className="text-surface-400">{PRIORITY_LABELS[ticket.suggestedPriority]}</strong> — you submitted it as <strong className="text-surface-400">{PRIORITY_LABELS[ticket.priority]}</strong>. Admin will review.
          </span>
        </div>
      )}

      {/* Quote block */}
      {quote && quote.status === 'pending' && (
        <div className="p-5 rounded-xl bg-amber-400/5 border border-amber-400/20 space-y-4">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm font-semibold text-amber-300">Quote Received</p>
              <p className="text-xs text-surface-500 mt-0.5">Review and respond to this quote before work can begin.</p>
            </div>
            <span className="text-xl font-bold text-surface-100">{formatCurrency(quote.maxValue)}</span>
          </div>
          <p className="text-sm text-surface-400">{quote.description}</p>
          <p className="text-xs text-surface-600">
            This is the maximum possible cost. Your final invoice will never exceed this amount.
          </p>
          <div className="flex gap-3">
            <Button
              variant="success"
              icon={<CheckCircle size={15} />}
              loading={quoteAction === 'accepting'}
              onClick={handleAcceptQuote}
            >
              Accept Quote
            </Button>
            <Button
              variant="danger"
              icon={<XCircle size={15} />}
              loading={quoteAction === 'rejecting'}
              onClick={handleRejectQuote}
            >
              Decline
            </Button>
          </div>
        </div>
      )}

      {quote && quote.status === 'accepted' && (
        <div className="flex items-center gap-3 p-4 rounded-xl bg-green-400/5 border border-green-400/20">
          <CheckCircle size={16} className="text-green-400 flex-shrink-0" />
          <div>
            <p className="text-sm font-medium text-green-300">Quote accepted — {formatCurrency(quote.maxValue)} max</p>
            <p className="text-xs text-surface-500 mt-0.5">Work is authorised. Your final invoice will be equal to or less than this.</p>
          </div>
        </div>
      )}

      {quote && quote.status === 'rejected' && (
        <div className="flex items-center gap-3 p-4 rounded-xl bg-red-400/5 border border-red-400/20">
          <XCircle size={16} className="text-red-400 flex-shrink-0" />
          <p className="text-sm text-red-300">Quote declined. We'll be in touch to discuss further.</p>
        </div>
      )}

      {/* Conversation */}
      <div ref={conversationRef}>
        <p className="text-xs font-medium text-surface-500 uppercase tracking-wide mb-3">Conversation</p>
        <div className="space-y-3 mb-4">
          {messagesLoading ? (
            <div className="h-24 bg-surface-900/50 rounded-xl animate-pulse" />
          ) : messages.length === 0 ? (
            <p className="text-xs text-surface-600 py-4 text-center">No messages yet. Add an update below.</p>
          ) : (
            messages.map(msg => {
              const isAdmin = msg.authorRole === 'admin';
              return (
                <div
                  key={msg.id}
                  className={`flex gap-3 ${isAdmin ? '' : 'flex-row-reverse'}`}
                >
                  <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-medium flex-shrink-0 ${isAdmin ? 'bg-brand-600/20 text-brand-400' : 'bg-surface-700 text-surface-300'}`}>
                    {msg.authorName.charAt(0).toUpperCase()}
                  </div>
                  <div className={`flex-1 max-w-lg ${isAdmin ? '' : 'items-end flex flex-col'}`}>
                    <div className={`px-4 py-3 rounded-xl text-sm text-surface-200 ${isAdmin ? 'bg-surface-900' : 'bg-brand-600/15'}`}>
                      <p className="leading-relaxed whitespace-pre-wrap">{msg.content}</p>
                    </div>
                    <div className={`flex items-center gap-2 mt-1 ${isAdmin ? '' : 'flex-row-reverse'}`}>
                      <span className="text-xs text-surface-600">{msg.authorName}</span>
                      <span className="text-xs text-surface-700">·</span>
                      <span className="text-xs text-surface-600">{format(msg.createdAt, 'dd MMM HH:mm')}</span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Reply box */}
        {ticket.status !== 'closed' && (
          <form onSubmit={handleSend} className="flex gap-3 items-end">
            <div className="flex-1">
              <Textarea
                value={reply}
                onChange={e => setReply(e.target.value)}
                placeholder="Add an update or reply…"
                rows={3}
                onKeyDown={e => {
                  if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                    handleSend(e as unknown as React.FormEvent);
                  }
                }}
              />
            </div>
            <Button
              type="submit"
              loading={sending}
              disabled={!reply.trim()}
              icon={<Send size={15} />}
              className="mb-0.5"
            >
              Send
            </Button>
          </form>
        )}

        {ticket.status === 'closed' && (
          <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-surface-900/30 text-surface-500">
            <Clock size={14} />
            <span className="text-xs">This ticket is closed. Contact us to reopen it.</span>
          </div>
        )}
      </div>
    </div>
  );
}
