import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Ticket, Receipt, Clock, CheckCircle, AlertTriangle, Plus, Coins } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useClientTickets } from '../../hooks/useTickets';
import { useClientInvoices } from '../../hooks/useInvoices';
import { useClientProfile } from '../../hooks/useClients';
import { StatCard } from '../../components/ui/StatCard';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { STATUS_COLORS, STATUS_DOT_COLORS, STATUS_LABELS, PRIORITY_COLORS, PRIORITY_DOT_COLORS, PRIORITY_LABELS } from '../../lib/ticketHelpers';
import { formatDistanceToNow } from 'date-fns';

export default function ClientDashboard() {
  const { profile } = useAuth();
  const { tickets, loading: ticketsLoading } = useClientTickets(profile?.clientId);
  const { invoices } = useClientInvoices(profile?.clientId);
  const { client, loading: clientLoading } = useClientProfile(profile?.clientId);

  const stats = useMemo(() => ({
    open: tickets.filter(t => ['open', 'reviewing', 'quoted', 'approved'].includes(t.status)).length,
    inProgress: tickets.filter(t => t.status === 'in_progress').length,
    awaitingApproval: tickets.filter(t => t.status === 'awaiting_approval').length,
    unpaidInvoices: invoices.filter(i => i.status === 'unpaid').length,
  }), [tickets, invoices]);

  const recentTickets = tickets.slice(0, 5);

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-xl font-semibold text-surface-100">
            Welcome back, {profile?.displayName?.split(' ')[0]}
          </h1>
        </div>
        <Link to="/portal/tickets/new">
          <Button icon={<Plus size={16} />}>New Ticket</Button>
        </Link>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard
          label="Open"
          value={ticketsLoading ? '—' : stats.open}
          icon={<Ticket size={16} />}
          accent="text-brand-400"
        />
        <StatCard
          label="In Progress"
          value={ticketsLoading ? '—' : stats.inProgress}
          icon={<Clock size={16} />}
          accent="text-blue-400"
        />
        <StatCard
          label="Awaiting Approval"
          value={ticketsLoading ? '—' : stats.awaitingApproval}
          icon={<CheckCircle size={16} />}
          accent="text-orange-400"
        />
        <StatCard
          label="Unpaid Invoices"
          value={stats.unpaidInvoices}
          icon={<Receipt size={16} />}
          accent="text-amber-400"
        />
        <StatCard
          label="Credit Remaining"
          value={clientLoading ? '—' : `${Math.floor((client?.creditMinutes ?? 0) / 60)}h ${(client?.creditMinutes ?? 0) % 60}m`}
          icon={<Coins size={16} />}
          accent={(client?.creditMinutes ?? 0) > 0 ? 'text-green-400' : 'text-surface-500'}
        />
      </div>

      {/* Recent Tickets */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold text-surface-300 uppercase tracking-wide">Recent Tickets</h2>
          <Link to="/portal/tickets" className="text-xs text-brand-400 hover:text-brand-300 transition-colors">
            View all
          </Link>
        </div>

        {ticketsLoading ? (
          <div className="space-y-3">
            {[1,2,3].map(i => (
              <div key={i} className="h-16 bg-surface-900/50 rounded-xl animate-pulse" />
            ))}
          </div>
        ) : recentTickets.length === 0 ? (
          <div className="py-12 text-center">
            <AlertTriangle size={32} className="mx-auto text-surface-700 mb-3" />
            <p className="text-sm text-surface-500">No tickets yet. Submit your first issue below.</p>
            <Link to="/portal/tickets/new" className="inline-block mt-4">
              <Button size="sm" icon={<Plus size={14} />}>Submit a Ticket</Button>
            </Link>
          </div>
        ) : (
          <div className="space-y-2">
            {recentTickets.map(ticket => (
              <Link
                key={ticket.id}
                to={`/portal/tickets/${ticket.id}`}
                className="flex items-center gap-4 p-4 rounded-xl bg-surface-900/50 hover:bg-surface-900 transition-all group"
              >
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-surface-200 group-hover:text-white truncate transition-colors">
                    {ticket.title}
                  </p>
                  <p className="text-xs text-surface-600 mt-0.5">
                    {formatDistanceToNow(ticket.createdAt, { addSuffix: true })}
                  </p>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <Badge
                    className={PRIORITY_COLORS[ticket.priority]}
                    dot
                    dotColor={PRIORITY_DOT_COLORS[ticket.priority]}
                  >
                    {PRIORITY_LABELS[ticket.priority]}
                  </Badge>
                  <Badge
                    className={STATUS_COLORS[ticket.status]}
                    dot
                    dotColor={STATUS_DOT_COLORS[ticket.status]}
                  >
                    {STATUS_LABELS[ticket.status]}
                  </Badge>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* Unpaid invoices alert */}
      {stats.unpaidInvoices > 0 && (
        <div className="flex items-center justify-between p-4 rounded-xl bg-amber-400/5 border border-amber-400/20">
          <div className="flex items-center gap-3">
            <Receipt size={16} className="text-amber-400" />
            <div>
              <p className="text-sm font-medium text-amber-300">
                {stats.unpaidInvoices} unpaid invoice{stats.unpaidInvoices > 1 ? 's' : ''} outstanding
              </p>
              <p className="text-xs text-surface-500 mt-0.5">Review and action your outstanding invoices.</p>
            </div>
          </div>
          <Link to="/portal/invoices">
            <Button variant="secondary" size="sm">View Invoices</Button>
          </Link>
        </div>
      )}
    </div>
  );
}
