import { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { PDFDownloadLink } from '@react-pdf/renderer';
import { useAuth } from '../../contexts/AuthContext';
import { useClientInvoices } from '../../hooks/useInvoices';
import { useClientProfile } from '../../hooks/useClients';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { formatCurrency } from '../../lib/ticketHelpers';
import { Receipt, Coins, ChevronDown, ChevronUp, Download, CreditCard, CheckCircle, XCircle } from 'lucide-react';
import { format } from 'date-fns';
import { InvoicePDF } from '../../components/InvoicePDF';

export default function ClientInvoices() {
  const { profile } = useAuth();
  const { invoices, loading } = useClientInvoices(profile?.clientId);
  const { client } = useClientProfile(profile?.clientId);
  const [expanded, setExpanded] = useState<string | null>(null);
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const paymentStatus = searchParams.get('payment');

  useEffect(() => {
    if (paymentStatus) {
      const t = setTimeout(() => {
        searchParams.delete('payment');
        setSearchParams(searchParams);
      }, 5000);
      return () => clearTimeout(t);
    }
  }, [paymentStatus]);

  const handlePayNow = (invoiceId: string) => {
    navigate(`/portal/invoices/${invoiceId}/checkout`);
  };

  const unpaidTotal = invoices
    .filter(i => i.status === 'unpaid')
    .reduce((sum, i) => sum + i.amount, 0);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Payment status banners */}
      {paymentStatus === 'success' && (
        <div className="flex items-center gap-3 p-4 rounded-xl bg-green-400/5 border border-green-400/20">
          <CheckCircle size={16} className="text-green-400 flex-shrink-0" />
          <p className="text-sm text-green-300">Payment successful — your invoice will be marked paid shortly.</p>
        </div>
      )}
      {paymentStatus === 'cancelled' && (
        <div className="flex items-center gap-3 p-4 rounded-xl bg-surface-800/50 border border-surface-700">
          <XCircle size={16} className="text-surface-400 flex-shrink-0" />
          <p className="text-sm text-surface-400">Payment was cancelled. You can try again any time.</p>
        </div>
      )}

      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-xl font-semibold text-surface-100">Invoices</h1>
          <p className="text-sm text-surface-500 mt-1">{invoices.length} invoice{invoices.length !== 1 ? 's' : ''} total</p>
        </div>
        {unpaidTotal > 0 && (
          <div className="text-right">
            <p className="text-xs text-surface-500">Outstanding balance</p>
            <p className="text-lg font-semibold text-amber-400">{formatCurrency(unpaidTotal)}</p>
          </div>
        )}
      </div>

      {/* Credit balance */}
      {client && (client.creditMinutes ?? 0) > 0 && (
        <div className="flex items-center gap-3 p-4 rounded-xl bg-green-400/5 border border-green-400/20">
          <Coins size={16} className="text-green-400 flex-shrink-0" />
          <div>
            <p className="text-sm font-medium text-green-300">You have prepaid credit</p>
            <p className="text-xs text-surface-500 mt-0.5">
              {Math.floor((client.creditMinutes ?? 0) / 60)}h {(client.creditMinutes ?? 0) % 60}m remaining — auto-applied to next invoice
            </p>
          </div>
        </div>
      )}

      {loading ? (
        <div className="space-y-2">
          {[1,2,3].map(i => <div key={i} className="h-20 bg-surface-900/50 rounded-xl animate-pulse" />)}
        </div>
      ) : invoices.length === 0 ? (
        <EmptyState
          icon={<Receipt size={36} />}
          title="No invoices yet"
          description="Invoices will appear here once work is completed and billed."
        />
      ) : (
        <div className="space-y-2">
          {invoices.map(invoice => (
            <div key={invoice.id} className="rounded-xl bg-surface-900/50 overflow-hidden">
              <button
                className="w-full flex items-center gap-4 p-4 text-left hover:bg-surface-900 transition-all"
                onClick={() => setExpanded(e => e === invoice.id ? null : invoice.id)}
              >
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-surface-200">{invoice.title}</p>
                  <p className="text-xs text-surface-600 mt-0.5">
                    Issued {format(invoice.createdAt, 'dd MMM yyyy')} · Due {format(invoice.dueDate, 'dd MMM yyyy')}
                  </p>
                </div>
                <div className="flex items-center gap-3 flex-shrink-0">
                  <span className="text-base font-semibold text-surface-100">
                    {formatCurrency(invoice.amount)}
                  </span>
                  <Badge
                    className={invoice.status === 'paid'
                      ? 'text-green-400 bg-green-400/10'
                      : 'text-amber-400 bg-amber-400/10'}
                    dot
                    dotColor={invoice.status === 'paid' ? 'bg-green-400' : 'bg-amber-400'}
                  >
                    {invoice.status === 'paid' ? 'Paid' : 'Unpaid'}
                  </Badge>
                  <PDFDownloadLink
                    document={<InvoicePDF invoice={invoice} clientEmail={profile?.email} ticketRef={invoice.ticketId} />}
                    fileName={`invoice-${invoice.id.slice(0,8).toUpperCase()}.pdf`}
                    onClick={e => e.stopPropagation()}
                  >
                    {({ loading: pdfLoading }) => (
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                        pdfLoading ? 'text-surface-600 bg-surface-800' : 'text-brand-400 bg-brand-400/10 hover:bg-brand-400/20'
                      }`}>
                        <Download size={12} />
                        {pdfLoading ? 'Preparing…' : 'PDF'}
                      </span>
                    )}
                  </PDFDownloadLink>
                  {invoice.status === 'unpaid' && (
                    <Button
                      size="sm"
                      icon={<CreditCard size={13} />}
                      onClick={e => { e.stopPropagation(); handlePayNow(invoice.id); }}
                    >
                      Pay Now
                    </Button>
                  )}
                  {expanded === invoice.id
                    ? <ChevronUp size={14} className="text-surface-500" />
                    : <ChevronDown size={14} className="text-surface-500" />}
                </div>
              </button>

              {expanded === invoice.id && (
                <div className="px-4 pb-4 border-t border-surface-800 pt-3 space-y-2">
                  {invoice.lineItems.map((li, i) => (
                    <div key={i} className={`flex justify-between text-xs ${li.unitPrice < 0 ? 'text-green-400' : 'text-surface-400'}`}>
                      <span>{li.description}</span>
                      <span>{formatCurrency(li.total)}</span>
                    </div>
                  ))}
                  {invoice.grossAmount && invoice.grossAmount !== invoice.amount && (
                    <div className="flex justify-between text-xs font-semibold text-surface-300 border-t border-surface-800 pt-2">
                      <span>Total due</span>
                      <span>{formatCurrency(invoice.amount)}</span>
                    </div>
                  )}
                  {invoice.notes && (
                    <p className="text-xs text-surface-500 pt-1">{invoice.notes}</p>
                  )}
                  {invoice.paidAt && (
                    <p className="text-xs text-green-400">Paid {format(invoice.paidAt, 'dd MMM yyyy')}</p>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
