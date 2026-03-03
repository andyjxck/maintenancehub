import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Ticket, Users, AlertTriangle, Receipt, Clock, TrendingUp } from 'lucide-react';
import { useAllTickets } from '../../hooks/useTickets';
import { useAllClients } from '../../hooks/useClients';
import { useAllCrashLogs } from '../../hooks/useCrashLogs';
import { useAllInvoices } from '../../hooks/useInvoices';
import { StatCard } from '../../components/ui/StatCard';
import { Badge } from '../../components/ui/Badge';
import {
  STATUS_COLORS, STATUS_DOT_COLORS, STATUS_LABELS,
  PRIORITY_COLORS, PRIORITY_DOT_COLORS, PRIORITY_LABELS,
  formatCurrency,
} from '../../lib/ticketHelpers';
import { formatDistanceToNow } from 'date-fns';

export default function AdminOverview() {
  const { tickets, loading: ticketsLoading } = useAllTickets();
  const { clients } = useAllClients();
  const { crashLogs } = useAllCrashLogs(20);
  const { invoices } = useAllInvoices();

  const stats = useMemo(() => ({
    open: tickets.filter(t => t.status === 'open').length,
    inProgress: tickets.filter(t => t.status === 'in_progress').length,
    critical: tickets.filter(t => t.priority === 'critical' && t.status !== 'closed' && t.status !== 'resolved').length,
    unpaidRevenue: invoices.filter(i => i.status === 'unpaid').reduce((s, i) => s + i.amount, 0),
    activeClients: clients.filter(c => c.status === 'active').length,
    unresolvedCrashes: crashLogs.filter(c => !c.resolved).length,
  }), [tickets, clients, crashLogs, invoices]);

  const urgentTickets = tickets
    .filter(t => (t.priority === 'critical' || t.priority === 'high') && t.status !== 'closed' && t.status !== 'resolved')
    .slice(0, 6);

  const recentTickets = tickets.slice(0, 8);

  return (
    <div className="space-y-8 animate-fade-in">
      <div>
        <h1 className="text-xl font-semibold text-surface-100">Overview</h1>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <StatCard label="Open Tickets" value={ticketsLoading ? '—' : stats.open} icon={<Ticket size={16} />} accent="text-brand-400" />
        <StatCard label="In Progress" value={ticketsLoading ? '—' : stats.inProgress} icon={<Clock size={16} />} accent="text-blue-400" />
        <StatCard label="Critical" value={ticketsLoading ? '—' : stats.critical} icon={<AlertTriangle size={16} />} accent="text-red-400" />
        <StatCard label="Active Clients" value={stats.activeClients} icon={<Users size={16} />} accent="text-purple-400" />
        <StatCard label="Unpaid Revenue" value={formatCurrency(stats.unpaidRevenue)} icon={<Receipt size={16} />} accent="text-amber-400" />
        <StatCard label="Live Crashes" value={stats.unresolvedCrashes} icon={<TrendingUp size={16} />} accent="text-orange-400" />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Urgent tickets */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-surface-300 uppercase tracking-wide">Urgent / Critical</h2>
            <Link to="/admin/tickets" className="text-xs text-brand-400 hover:text-brand-300 transition-colors">View all</Link>
          </div>
          {urgentTickets.length === 0 ? (
            <div className="py-8 text-center">
              <p className="text-sm text-surface-600">No urgent tickets — all clear.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {urgentTickets.map(ticket => (
                <Link
                  key={ticket.id}
                  to={`/admin/tickets/${ticket.id}`}
                  className="flex items-center gap-3 p-3 rounded-xl bg-surface-900/50 hover:bg-surface-900 transition-all group"
                >
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-surface-200 group-hover:text-white truncate transition-colors">{ticket.title}</p>
                    <p className="text-xs text-surface-600 mt-0.5">{ticket.clientName} · {formatDistanceToNow(ticket.createdAt, { addSuffix: true })}</p>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <Badge className={PRIORITY_COLORS[ticket.priority]} dot dotColor={PRIORITY_DOT_COLORS[ticket.priority]}>
                      {PRIORITY_LABELS[ticket.priority]}
                    </Badge>
                    <Badge className={STATUS_COLORS[ticket.status]} dot dotColor={STATUS_DOT_COLORS[ticket.status]}>
                      {STATUS_LABELS[ticket.status]}
                    </Badge>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Recent activity */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-surface-300 uppercase tracking-wide">Recent Tickets</h2>
            <Link to="/admin/tickets" className="text-xs text-brand-400 hover:text-brand-300 transition-colors">View all</Link>
          </div>
          <div className="space-y-2">
            {ticketsLoading ? (
              [1,2,3,4].map(i => <div key={i} className="h-14 bg-surface-900/50 rounded-xl animate-pulse" />)
            ) : (
              recentTickets.map(ticket => (
                <Link
                  key={ticket.id}
                  to={`/admin/tickets/${ticket.id}`}
                  className="flex items-center gap-3 p-3 rounded-xl bg-surface-900/50 hover:bg-surface-900 transition-all group"
                >
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-surface-200 group-hover:text-white truncate transition-colors">{ticket.title}</p>
                    <p className="text-xs text-surface-600 mt-0.5">{ticket.clientName}</p>
                  </div>
                  <Badge className={STATUS_COLORS[ticket.status]} dot dotColor={STATUS_DOT_COLORS[ticket.status]}>
                    {STATUS_LABELS[ticket.status]}
                  </Badge>
                </Link>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
