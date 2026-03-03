import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { PDFDownloadLink } from '@react-pdf/renderer';
import { Receipt, Download } from 'lucide-react';
import { useAllInvoices, markInvoicePaid } from '../../hooks/useInvoices';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { StatCard } from '../../components/ui/StatCard';
import { EmptyState } from '../../components/ui/EmptyState';
import { formatCurrency } from '../../lib/ticketHelpers';
import { format } from 'date-fns';
import { InvoicePDF } from '../../components/InvoicePDF';

export default function AdminInvoices() {
  const { invoices, loading } = useAllInvoices();

  const stats = useMemo(() => ({
    unpaidTotal: invoices.filter(i => i.status === 'unpaid').reduce((s, i) => s + i.amount, 0),
    paidTotal: invoices.filter(i => i.status === 'paid').reduce((s, i) => s + i.amount, 0),
    unpaidCount: invoices.filter(i => i.status === 'unpaid').length,
  }), [invoices]);

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-xl font-semibold text-surface-100">Invoices</h1>
        <p className="text-sm text-surface-500 mt-1">{invoices.length} invoice{invoices.length !== 1 ? 's' : ''} total</p>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <StatCard label="Outstanding" value={formatCurrency(stats.unpaidTotal)} icon={<Receipt size={16} />} accent="text-amber-400" />
        <StatCard label="Collected" value={formatCurrency(stats.paidTotal)} icon={<Receipt size={16} />} accent="text-green-400" />
        <StatCard label="Unpaid Count" value={stats.unpaidCount} icon={<Receipt size={16} />} accent="text-red-400" />
      </div>

      {loading ? (
        <div className="space-y-2">
          {[1,2,3].map(i => <div key={i} className="h-20 bg-surface-900/50 rounded-xl animate-pulse" />)}
        </div>
      ) : invoices.length === 0 ? (
        <EmptyState
          icon={<Receipt size={36} />}
          title="No invoices yet"
          description="Invoices are generated from ticket detail pages after work is complete."
        />
      ) : (
        <div className="space-y-2">
          {invoices.map(invoice => (
            <div key={invoice.id} className="flex items-center gap-4 p-4 rounded-xl bg-surface-900/50">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <Link
                    to={`/admin/tickets/${invoice.ticketId}`}
                    className="text-sm font-medium text-surface-200 hover:text-white truncate transition-colors"
                  >
                    {invoice.title}
                  </Link>
                </div>
                <p className="text-xs text-surface-600 mt-0.5">
                  {invoice.clientName} · Issued {format(invoice.createdAt, 'dd MMM yyyy')} · Due {format(invoice.dueDate, 'dd MMM yyyy')}
                  {invoice.paidAt && ` · Paid ${format(invoice.paidAt, 'dd MMM yyyy')}`}
                </p>
              </div>
              <div className="flex items-center gap-3 flex-shrink-0">
                <span className="text-base font-semibold text-surface-100">{formatCurrency(invoice.amount)}</span>
                <Badge
                  className={invoice.status === 'paid' ? 'text-green-400 bg-green-400/10' : 'text-amber-400 bg-amber-400/10'}
                  dot
                  dotColor={invoice.status === 'paid' ? 'bg-green-400' : 'bg-amber-400'}
                >
                  {invoice.status === 'paid' ? 'Paid' : 'Unpaid'}
                </Badge>
                <PDFDownloadLink
                  document={<InvoicePDF invoice={invoice} ticketRef={invoice.ticketId} />}
                  fileName={`invoice-${invoice.id.slice(0,8).toUpperCase()}.pdf`}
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
                    variant="success"
                    size="sm"
                    onClick={() => markInvoicePaid(invoice.id, invoice.ticketId)}
                  >
                    Mark Paid
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
