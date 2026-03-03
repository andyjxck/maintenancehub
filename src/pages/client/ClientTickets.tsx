import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search, Ticket } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useClientTickets } from '../../hooks/useTickets';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { EmptyState } from '../../components/ui/EmptyState';
import {
  STATUS_COLORS, STATUS_DOT_COLORS, STATUS_LABELS,
  PRIORITY_COLORS, PRIORITY_DOT_COLORS, PRIORITY_LABELS,
} from '../../lib/ticketHelpers';
import { formatDistanceToNow } from 'date-fns';
const STATUS_OPTIONS = [
  { value: 'all', label: 'All Statuses' },
  { value: 'open', label: 'Open' },
  { value: 'reviewing', label: 'Reviewing' },
  { value: 'quoted', label: 'Quoted' },
  { value: 'approved', label: 'Approved' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'closed', label: 'Closed' },
];

export default function ClientTickets() {
  const { profile } = useAuth();
  const { tickets, loading } = useClientTickets(profile?.clientId);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const filtered = useMemo(() => {
    return tickets.filter(t => {
      const matchesSearch = !search || t.title.toLowerCase().includes(search.toLowerCase()) || t.description.toLowerCase().includes(search.toLowerCase());
      const matchesStatus = statusFilter === 'all' || t.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [tickets, search, statusFilter]);

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-surface-100">My Tickets</h1>
          <p className="text-sm text-surface-500 mt-1">{tickets.length} total ticket{tickets.length !== 1 ? 's' : ''}</p>
        </div>
        <Link to="/portal/tickets/new">
          <Button icon={<Plus size={16} />}>New Ticket</Button>
        </Link>
      </div>

      {/* Filters */}
      <div className="flex gap-3">
        <div className="flex-1">
          <Input
            placeholder="Search tickets…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            icon={<Search size={14} />}
          />
        </div>
        <div className="w-44">
          <Select
            options={STATUS_OPTIONS}
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
          />
        </div>
      </div>

      {/* List */}
      {loading ? (
        <div className="space-y-2">
          {[1,2,3,4].map(i => (
            <div key={i} className="h-20 bg-surface-900/50 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Ticket size={36} />}
          title={tickets.length === 0 ? 'No tickets yet' : 'No tickets match your filters'}
          description={tickets.length === 0 ? 'Submit your first ticket to get started.' : 'Try adjusting your search or filter.'}
          action={tickets.length === 0 ? (
            <Link to="/portal/tickets/new">
              <Button size="sm" icon={<Plus size={14} />}>Submit a Ticket</Button>
            </Link>
          ) : undefined}
        />
      ) : (
        <div className="space-y-2">
          {filtered.map(ticket => (
            <Link
              key={ticket.id}
              to={`/portal/tickets/${ticket.id}`}
              className="flex items-center gap-4 p-4 rounded-xl bg-surface-900/50 hover:bg-surface-900 transition-all group"
            >
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-surface-200 group-hover:text-white truncate transition-colors">
                  {ticket.title}
                </p>
                <p className="text-xs text-surface-600 mt-0.5 truncate">{ticket.description}</p>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0 text-xs text-surface-600">
                <span>{formatDistanceToNow(ticket.createdAt, { addSuffix: true })}</span>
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
  );
}
