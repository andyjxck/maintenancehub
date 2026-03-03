import { Link } from 'react-router-dom';
import { FileText } from 'lucide-react';
import { useAllQuotes } from '../../hooks/useQuotes';
import { Badge } from '../../components/ui/Badge';
import { EmptyState } from '../../components/ui/EmptyState';
import { formatCurrency } from '../../lib/ticketHelpers';
import { format } from 'date-fns';

const QUOTE_STATUS_COLORS: Record<string, string> = {
  pending: 'text-amber-400 bg-amber-400/10',
  accepted: 'text-green-400 bg-green-400/10',
  rejected: 'text-red-400 bg-red-400/10',
  locked: 'text-blue-400 bg-blue-400/10',
};

export default function AdminQuotes() {
  const { quotes, loading } = useAllQuotes();

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-xl font-semibold text-surface-100">Quotes</h1>
        <p className="text-sm text-surface-500 mt-1">{quotes.length} quote{quotes.length !== 1 ? 's' : ''} total</p>
      </div>

      {loading ? (
        <div className="space-y-2">
          {[1,2,3].map(i => <div key={i} className="h-20 bg-surface-900/50 rounded-xl animate-pulse" />)}
        </div>
      ) : quotes.length === 0 ? (
        <EmptyState
          icon={<FileText size={36} />}
          title="No quotes yet"
          description="Quotes are created from ticket detail pages."
        />
      ) : (
        <div className="space-y-2">
          {quotes.map(quote => (
            <Link
              key={quote.id}
              to={`/admin/tickets/${quote.ticketId}`}
              className="flex items-center gap-4 p-4 rounded-xl bg-surface-900/50 hover:bg-surface-900 transition-all group"
            >
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-surface-200 group-hover:text-white truncate transition-colors">
                  {quote.title}
                </p>
                <p className="text-xs text-surface-600 mt-0.5">
                  {quote.clientName} · Created {format(quote.createdAt, 'dd MMM yyyy')}
                  {quote.acceptedAt && ` · Accepted ${format(quote.acceptedAt, 'dd MMM yyyy')}`}
                </p>
              </div>
              <div className="flex items-center gap-3 flex-shrink-0">
                {quote.finalValue !== undefined ? (
                  <div className="text-right">
                    <p className="text-sm font-semibold text-surface-100">{formatCurrency(quote.finalValue)}</p>
                    <p className="text-xs text-surface-600">of {formatCurrency(quote.maxValue)} max</p>
                  </div>
                ) : (
                  <span className="text-base font-semibold text-surface-100">{formatCurrency(quote.maxValue)}</span>
                )}
                <Badge className={QUOTE_STATUS_COLORS[quote.status] ?? 'text-surface-400 bg-surface-400/10'}>
                  {quote.status}
                </Badge>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
