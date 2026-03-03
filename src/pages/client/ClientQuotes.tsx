import React, { useState } from 'react';
import { pdf } from '@react-pdf/renderer';
import { FileText, Download, CheckCircle, XCircle, Clock, Lock } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useClientQuotes, acceptQuote, rejectQuote } from '../../hooks/useQuotes';
import { useClientTickets } from '../../hooks/useTickets';
import { useClientProfile } from '../../hooks/useClients';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { Textarea } from '../../components/ui/Textarea';
import { EmptyState } from '../../components/ui/EmptyState';
import { QuotePDF } from '../../components/pdf/QuotePDF';
import { formatCurrency } from '../../lib/ticketHelpers';
import { format } from 'date-fns';
import type { Quote } from '../../types';

const STATUS_STYLES: Record<Quote['status'], { badge: string; icon: React.ReactNode; label: string }> = {
  pending:  { badge: 'text-amber-400 bg-amber-400/10', icon: <Clock size={13} />, label: 'Awaiting Response' },
  accepted: { badge: 'text-green-400 bg-green-400/10', icon: <CheckCircle size={13} />, label: 'Accepted' },
  rejected: { badge: 'text-red-400 bg-red-400/10', icon: <XCircle size={13} />, label: 'Declined' },
  locked:   { badge: 'text-purple-400 bg-purple-400/10', icon: <Lock size={13} />, label: 'Locked' },
};

export default function ClientQuotes() {
  const { profile } = useAuth();
  const { quotes, loading } = useClientQuotes(profile?.clientId);
  const { tickets } = useClientTickets(profile?.clientId);
  const { client } = useClientProfile(profile?.clientId);

  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const getTicketTitle = (ticketId: string) => {
    return tickets.find(t => t.id === ticketId)?.title ?? 'Ticket';
  };

  const handleAccept = async (quoteId: string) => {
    setActionLoading(quoteId);
    try {
      await acceptQuote(quoteId);
    } finally {
      setActionLoading(null);
    }
  };

  const handleReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectingId) return;
    setActionLoading(rejectingId);
    try {
      await rejectQuote(rejectingId);
      setRejectingId(null);
      setRejectReason('');
    } finally {
      setActionLoading(null);
    }
  };

  const handleDownload = async (quote: Quote) => {
    setDownloadingId(quote.id);
    try {
      const ticketTitle = getTicketTitle(quote.ticketId);
      const clientName = client?.name ?? quote.clientName;
      const blob = await pdf(
        <QuotePDF quote={quote} clientName={clientName} ticketTitle={ticketTitle} />
      ).toBlob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Quote-${quote.id.slice(-6).toUpperCase()}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-xl font-semibold text-surface-100">Quotes</h1>
      </div>

      {loading ? (
        <div className="space-y-2">
          {[1, 2].map(i => <div key={i} className="h-28 bg-surface-900/50 rounded-xl animate-pulse" />)}
        </div>
      ) : quotes.length === 0 ? (
        <EmptyState
          icon={<FileText size={36} />}
          title="No quotes yet"
          description="When an admin sends you a quote, it will appear here for your review."
        />
      ) : (
        <div className="space-y-3">
          {quotes.map(quote => {
            const s = STATUS_STYLES[quote.status];
            const isPending = quote.status === 'pending';
            return (
              <div key={quote.id} className="rounded-xl bg-surface-900/50 border border-surface-800/50 overflow-hidden">
                <div className="p-5 space-y-3">
                  {/* Title + status */}
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-surface-100 leading-snug">{quote.title}</p>
                      <p className="text-xs text-surface-500 mt-0.5">
                        {getTicketTitle(quote.ticketId)} · Issued {format(quote.createdAt, 'dd MMM yyyy')}
                      </p>
                    </div>
                    <Badge className={s.badge}>{s.icon} {s.label}</Badge>
                  </div>

                  {/* Scope */}
                  {quote.description && (
                    <p className="text-sm text-surface-400 leading-relaxed line-clamp-3">{quote.description}</p>
                  )}

                  {/* Max value + hours */}
                  <div className="flex items-center gap-4 pt-1">
                    <div>
                      <p className="text-xs text-surface-600 uppercase tracking-wide">Max charge</p>
                      <p className="text-lg font-bold text-surface-100">{formatCurrency(quote.maxValue)}</p>
                    </div>
                    {quote.maxHours && (
                      <div>
                        <p className="text-xs text-surface-600 uppercase tracking-wide">Est. hours</p>
                        <p className="text-base font-semibold text-surface-300">{quote.maxHours}h</p>
                      </div>
                    )}
                    <div className="ml-auto flex items-center gap-2">
                      <p className="text-xs text-surface-600 italic hidden sm:block">Final cost may be lower — never higher.</p>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-surface-800/50">
                    {isPending && (
                      <>
                        <Button
                          size="sm"
                          icon={<CheckCircle size={13} />}
                          loading={actionLoading === quote.id}
                          onClick={() => handleAccept(quote.id)}
                        >
                          Accept Quote
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          icon={<XCircle size={13} />}
                          onClick={() => setRejectingId(quote.id)}
                        >
                          Decline
                        </Button>
                      </>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      icon={<Download size={13} />}
                      loading={downloadingId === quote.id}
                      onClick={() => handleDownload(quote)}
                    >
                      Download PDF
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Reject modal */}
      <Modal open={!!rejectingId} onClose={() => { setRejectingId(null); setRejectReason(''); }} title="Decline Quote">
        <form onSubmit={handleReject} className="space-y-4">
          <div className="flex items-start gap-3 p-3 rounded-xl bg-red-400/5 border border-red-400/20">
            <XCircle size={15} className="text-red-400 mt-0.5 flex-shrink-0" />
            <p className="text-sm text-surface-300">
              Let the team know why you're declining — we'll use this to understand your needs better.
            </p>
          </div>
          <Textarea
            label="Reason for declining (optional)"
            value={rejectReason}
            onChange={e => setRejectReason(e.target.value)}
            placeholder="e.g. Price too high, out of scope, already resolved…"
            rows={3}
          />
          <div className="flex gap-3">
            <Button type="submit" variant="danger" loading={!!actionLoading}>Decline Quote</Button>
            <Button type="button" variant="ghost" onClick={() => { setRejectingId(null); setRejectReason(''); }}>Cancel</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
