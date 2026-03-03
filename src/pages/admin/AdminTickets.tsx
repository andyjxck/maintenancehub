import { useState, useMemo } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Search, Plus } from 'lucide-react';
import { useAllTickets, createTicket } from '../../hooks/useTickets';
import { useAllClients } from '../../hooks/useClients';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Modal } from '../../components/ui/Modal';
import { EmptyState } from '../../components/ui/EmptyState';
import {
  STATUS_COLORS, STATUS_DOT_COLORS, STATUS_LABELS,
  PRIORITY_COLORS, PRIORITY_DOT_COLORS, PRIORITY_LABELS,
  CLASSIFICATION_LABELS,
} from '../../lib/ticketHelpers';
import { formatDistanceToNow, isPast, isValid } from 'date-fns';
import { Ticket } from 'lucide-react';
import type { TicketPriority, PricingModel } from '../../types';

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

const PRIORITY_OPTIONS = [
  { value: 'all', label: 'All Priorities' },
  { value: 'critical', label: 'Critical' },
  { value: 'high', label: 'High' },
  { value: 'medium', label: 'Medium' },
  { value: 'low', label: 'Low' },
];

const CLASS_OPTIONS = [
  { value: 'all', label: 'All Types' },
  { value: 'critical_issue', label: 'Critical Issue' },
  { value: 'enhancement', label: 'Enhancement' },
];

const BILLABLE_OPTIONS = [
  { value: 'all', label: 'All' },
  { value: 'billable', label: 'Billable' },
  { value: 'non_billable', label: 'Non-billable' },
];

const PRICING_OPTIONS: { value: PricingModel; label: string }[] = [
  { value: 'standard', label: 'Standard (£30/hr + £30 admin fee)' },
  { value: 'block_5hr', label: '5 Hour Block (£135 flat)' },
  { value: 'block_10hr', label: '10 Hour Block (£250 flat)' },
];

export default function AdminTickets() {
  const { tickets, loading } = useAllTickets();
  const { clients } = useAllClients();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const clientFilter = searchParams.get('client') ?? 'all';

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [classFilter, setClassFilter] = useState('all');
  const [billableFilter, setBillableFilter] = useState('all');

  const [showNewModal, setShowNewModal] = useState(false);
  const [clientSearch, setClientSearch] = useState('');
  const [selectedClientId, setSelectedClientId] = useState('');
  const [newForm, setNewForm] = useState({
    title: '',
    description: '',
    priority: 'medium' as TicketPriority,
    classification: 'critical_issue' as 'critical_issue' | 'enhancement',
    pricingModel: 'standard' as PricingModel,
  });
  const [submittingNew, setSubmittingNew] = useState(false);

  const filteredClients = useMemo(() => {
    if (!clientSearch.trim()) return clients.slice(0, 8);
    const q = clientSearch.toLowerCase();
    return clients.filter(c =>
      c.company.toLowerCase().includes(q) || c.name.toLowerCase().includes(q)
    ).slice(0, 8);
  }, [clients, clientSearch]);

  const selectedClient = clients.find(c => c.id === selectedClientId);
  const clientInWarranty = selectedClient?.warrantyEndsAt && isValid(selectedClient.warrantyEndsAt) && !isPast(selectedClient.warrantyEndsAt);

  const resetNewForm = () => {
    setClientSearch('');
    setSelectedClientId('');
    setNewForm({ title: '', description: '', priority: 'medium', classification: 'critical_issue', pricingModel: 'standard' });
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClient) return;
    setSubmittingNew(true);
    try {
      const ticketId = await createTicket({
        clientId: selectedClient.id,
        clientName: selectedClient.company,
        title: newForm.title,
        description: newForm.description,
        status: 'open',
        priority: newForm.priority,
        classification: newForm.classification,
        pricingModel: newForm.pricingModel,
        isBillable: !clientInWarranty,
        isWarranty: !!clientInWarranty,
        aiProcessed: false,
        attachments: [],
        timeSpentMinutes: 0,
      });
      setShowNewModal(false);
      resetNewForm();
      navigate(`/admin/tickets/${ticketId}`);
    } finally {
      setSubmittingNew(false);
    }
  };

  const filtered = useMemo(() => {
    return tickets.filter(t => {
      if (clientFilter !== 'all' && t.clientId !== clientFilter) return false;
      if (search && !t.title.toLowerCase().includes(search.toLowerCase()) && !t.clientName.toLowerCase().includes(search.toLowerCase())) return false;
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
      if (classFilter !== 'all' && t.classification !== classFilter) return false;
      if (billableFilter === 'billable' && !t.isBillable) return false;
      if (billableFilter === 'non_billable' && t.isBillable) return false;
      return true;
    });
  }, [tickets, search, statusFilter, priorityFilter, classFilter, billableFilter, clientFilter]);

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-surface-100">Tickets</h1>
          <p className="text-sm text-surface-500 mt-1">
            {filtered.length} of {tickets.length} ticket{tickets.length !== 1 ? 's' : ''}
          </p>
        </div>
        <Button icon={<Plus size={16} />} onClick={() => setShowNewModal(true)}>New Ticket</Button>
      </div>

      {/* Filters */}
      <div className="space-y-3">
        <Input
          placeholder="Search by title or client…"
          value={search}
          onChange={e => setSearch(e.target.value)}
          icon={<Search size={14} />}
        />
        <div className="flex gap-3 flex-wrap">
          <div className="w-44">
            <Select options={STATUS_OPTIONS} value={statusFilter} onChange={e => setStatusFilter(e.target.value)} />
          </div>
          <div className="w-40">
            <Select options={PRIORITY_OPTIONS} value={priorityFilter} onChange={e => setPriorityFilter(e.target.value)} />
          </div>
          <div className="w-44">
            <Select options={CLASS_OPTIONS} value={classFilter} onChange={e => setClassFilter(e.target.value)} />
          </div>
          <div className="w-40">
            <Select options={BILLABLE_OPTIONS} value={billableFilter} onChange={e => setBillableFilter(e.target.value)} />
          </div>
        </div>
      </div>

      {loading ? (
        <div className="space-y-2">
          {[1,2,3,4,5].map(i => <div key={i} className="h-20 bg-surface-900/50 rounded-xl animate-pulse" />)}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState icon={<Ticket size={36} />} title="No tickets match filters" />
      ) : (
        <div className="space-y-2">
          {filtered.map(ticket => (
            <Link
              key={ticket.id}
              to={`/admin/tickets/${ticket.id}`}
              className="flex items-center gap-4 p-4 rounded-xl bg-surface-900/50 hover:bg-surface-900 transition-all group"
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-medium text-surface-200 group-hover:text-white truncate transition-colors">
                    {ticket.title}
                  </p>
                  {ticket.isBillable && (
                    <span className="text-xs px-1.5 py-0.5 rounded bg-amber-400/10 text-amber-400 flex-shrink-0">£</span>
                  )}
                  {ticket.isWarranty && (
                    <span className="text-xs px-1.5 py-0.5 rounded bg-blue-400/10 text-blue-400 flex-shrink-0">W</span>
                  )}
                </div>
                <p className="text-xs text-surface-600 mt-0.5">
                  {ticket.clientName} · {CLASSIFICATION_LABELS[ticket.classification]} · {formatDistanceToNow(ticket.createdAt, { addSuffix: true })}
                </p>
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
      <Modal open={showNewModal} onClose={() => { setShowNewModal(false); resetNewForm(); }} title="New Ticket" size="md">
        <form onSubmit={handleCreateTicket} className="space-y-4">
          {/* Client picker */}
          <div className="space-y-2">
            <label className="text-xs font-medium text-surface-400 uppercase tracking-wide">Client</label>
            {selectedClient ? (
              <div className="flex items-center justify-between p-3 rounded-xl bg-brand-600/10 border border-brand-500/30">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-surface-200 truncate">{selectedClient.company}</p>
                  <p className="text-xs text-surface-500">{selectedClient.name}</p>
                </div>
                <button type="button" onClick={() => { setSelectedClientId(''); setClientSearch(''); }} className="text-xs text-surface-500 hover:text-surface-300 ml-3 flex-shrink-0">Change</button>
              </div>
            ) : (
              <div className="space-y-2">
                <Input placeholder="Search clients…" value={clientSearch} onChange={e => setClientSearch(e.target.value)} icon={<Search size={13} />} />
                {filteredClients.length > 0 && (
                  <div className="rounded-xl border border-surface-800 divide-y divide-surface-800 overflow-hidden">
                    {filteredClients.map(c => (
                      <button key={c.id} type="button" onClick={() => { setSelectedClientId(c.id); setClientSearch(''); }} className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-surface-800 transition-colors text-left">
                        <div className="min-w-0">
                          <p className="text-sm text-surface-200 truncate">{c.company}</p>
                          <p className="text-xs text-surface-600">{c.name}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
            {clientInWarranty && (
              <p className="text-xs text-blue-400 bg-blue-400/10 rounded-lg px-3 py-2">Client is under warranty — ticket will be flagged as warranty job automatically.</p>
            )}
          </div>

          <Input label="Title" value={newForm.title} onChange={e => setNewForm(f => ({ ...f, title: e.target.value }))} placeholder="Brief summary of the issue" required />

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-surface-400 uppercase tracking-wide">Description</label>
            <textarea
              className="w-full bg-surface-800 border border-surface-700 rounded-xl px-3 py-2.5 text-sm text-surface-200 placeholder-surface-600 focus:outline-none focus:ring-2 focus:ring-brand-500/50 focus:border-brand-500 resize-none"
              rows={4}
              value={newForm.description}
              onChange={e => setNewForm(f => ({ ...f, description: e.target.value }))}
              placeholder="Full description of the issue or request"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Select
              label="Priority"
              value={newForm.priority}
              onChange={e => setNewForm(f => ({ ...f, priority: e.target.value as TicketPriority }))}
              options={[
                { value: 'critical', label: 'Critical' },
                { value: 'high', label: 'High' },
                { value: 'medium', label: 'Medium' },
                { value: 'low', label: 'Low' },
              ]}
            />
            <Select
              label="Classification"
              value={newForm.classification}
              onChange={e => setNewForm(f => ({ ...f, classification: e.target.value as 'critical_issue' | 'enhancement' }))}
              options={[
                { value: 'critical_issue', label: 'Critical Issue' },
                { value: 'enhancement', label: 'Enhancement' },
              ]}
            />
          </div>

          {!clientInWarranty && (
            <Select
              label="Pricing Model"
              value={newForm.pricingModel}
              onChange={e => setNewForm(f => ({ ...f, pricingModel: e.target.value as PricingModel }))}
              options={PRICING_OPTIONS}
            />
          )}

          <div className="flex gap-3 pt-2">
            <Button type="submit" loading={submittingNew} disabled={!selectedClientId}>Create Ticket</Button>
            <Button type="button" variant="ghost" onClick={() => { setShowNewModal(false); resetNewForm(); }}>Cancel</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
