import { useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, Ticket, Receipt, Globe, Phone, MessageCircle, Coins, ShieldCheck, Pencil, Trash2, Plus } from 'lucide-react';
import { useAllClients, useClientProfile, updateClient, deleteClient } from '../../hooks/useClients';
import { useClientTickets, createTicket } from '../../hooks/useTickets';
import { useClientInvoices } from '../../hooks/useInvoices';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Badge } from '../../components/ui/Badge';
import { StatCard } from '../../components/ui/StatCard';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import {
  STATUS_COLORS, STATUS_DOT_COLORS, STATUS_LABELS,
  PRIORITY_COLORS, PRIORITY_DOT_COLORS, PRIORITY_LABELS,
  formatCurrency,
} from '../../lib/ticketHelpers';
import { format, formatDistanceToNow, isPast, isValid } from 'date-fns';

export default function AdminClientDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { clients, loading } = useAllClients();
  const client = clients.find(c => c.id === id);
  const { client: liveClient } = useClientProfile(id);

  const { tickets } = useClientTickets(id);
  const { invoices } = useClientInvoices(id);

  const unpaidTotal = invoices.filter(i => i.status === 'unpaid').reduce((s, i) => s + i.amount, 0);
  const openTickets = tickets.filter(t => t.status !== 'closed' && t.status !== 'resolved').length;
  const creditMinutes = liveClient?.creditMinutes ?? client?.creditMinutes ?? 0;
  const warrantyEndsAt = liveClient?.warrantyEndsAt ?? client?.warrantyEndsAt;
  const inWarranty = warrantyEndsAt && isValid(warrantyEndsAt) && !isPast(warrantyEndsAt);

  const [showWarrantyModal, setShowWarrantyModal] = useState(false);
  const [warrantyDate, setWarrantyDate] = useState('');
  const [savingWarranty, setSavingWarranty] = useState(false);

  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [showTicketModal, setShowTicketModal] = useState(false);
  const [ticketForm, setTicketForm] = useState({ title: '', description: '', priority: 'medium' as 'low' | 'medium' | 'high' | 'critical' });
  const [submittingTicket, setSubmittingTicket] = useState(false);

  const handleDeleteClient = async () => {
    if (!id) return;
    setDeleting(true);
    try {
      await deleteClient(id);
      navigate('/admin/clients');
    } finally {
      setDeleting(false);
    }
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!client || !id) return;
    setSubmittingTicket(true);
    try {
      await createTicket({
        clientId: id,
        clientName: client.company,
        title: ticketForm.title,
        description: ticketForm.description,
        status: 'open',
        priority: ticketForm.priority,
        classification: 'critical_issue',
        isBillable: !inWarranty,
        isWarranty: !!inWarranty,
        aiProcessed: false,
        attachments: [],
        timeSpentMinutes: 0,
      });
      setShowTicketModal(false);
      setTicketForm({ title: '', description: '', priority: 'medium' });
    } finally {
      setSubmittingTicket(false);
    }
  };

  const handleSaveWarranty = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;
    setSavingWarranty(true);
    try {
      await updateClient(id, { warrantyEndsAt: warrantyDate ? new Date(warrantyDate) : undefined });
      setShowWarrantyModal(false);
    } finally {
      setSavingWarranty(false);
    }
  };

  if (loading) return <div className="h-32 bg-surface-900/50 rounded-xl animate-pulse" />;
  if (!client) return (
    <div className="text-center py-20">
      <p className="text-surface-500">Client not found.</p>
      <button onClick={() => navigate(-1)} className="mt-4 text-sm text-brand-400 hover:text-brand-300">Go back</button>
    </div>
  );

  return (
    <div className="max-w-4xl space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-start gap-3">
        <button onClick={() => navigate(-1)} className="p-2 rounded-lg text-surface-500 hover:text-surface-300 hover:bg-surface-800 transition-all mt-0.5">
          <ArrowLeft size={16} />
        </button>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-brand-600/15 flex items-center justify-center text-brand-400 font-bold text-base">
              {client.company.charAt(0).toUpperCase()}
            </div>
            <div>
              <h1 className="text-xl font-semibold text-surface-100">{client.company}</h1>
              <p className="text-sm text-surface-500">{client.name} · {client.email}</p>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge className={client.status === 'active' ? 'text-green-400 bg-green-400/10' : 'text-surface-500 bg-surface-500/10'}>
            {client.status}
          </Badge>
          <Button size="sm" icon={<Plus size={13} />} onClick={() => setShowTicketModal(true)}>Raise Ticket</Button>
          <button
            onClick={() => setShowDeleteConfirm(true)}
            className="p-2 rounded-lg text-red-400/60 hover:text-red-400 hover:bg-red-400/10 transition-all"
            title="Delete client"
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>

      {/* Contact info */}
      <div className="flex flex-wrap gap-4 p-4 rounded-xl bg-surface-900/50">
        {client.phone && (
          <a href={`tel:${client.phone}`} className="flex items-center gap-2 text-sm text-surface-400 hover:text-surface-200 transition-colors">
            <Phone size={14} className="text-surface-600" />
            {client.phone}
          </a>
        )}
        {client.website && (
          <a href={client.website} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-sm text-surface-400 hover:text-surface-200 transition-colors">
            <Globe size={14} className="text-surface-600" />
            {client.website}
          </a>
        )}
        {client.whatsapp && (
          <a href={`https://wa.me/${client.whatsapp.replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-sm text-green-400 hover:text-green-300 transition-colors">
            <MessageCircle size={14} />
            WhatsApp
          </a>
        )}
        <span className="text-xs text-surface-600 ml-auto">Client since {format(client.createdAt, 'dd MMM yyyy')}</span>
      </div>

      {/* Warranty status */}
      <div className={`flex items-center justify-between p-3 rounded-xl border ${
        inWarranty ? 'bg-blue-400/5 border-blue-400/20' : 'bg-surface-900/50 border-surface-800'
      }`}>
        <div className="flex items-center gap-3">
          <ShieldCheck size={15} className={inWarranty ? 'text-blue-400' : 'text-surface-600'} />
          <div>
            <p className={`text-sm font-medium ${inWarranty ? 'text-blue-300' : 'text-surface-500'}`}>
              {inWarranty ? 'Warranty active' : warrantyEndsAt ? 'Warranty expired' : 'No warranty set'}
            </p>
            {warrantyEndsAt && isValid(warrantyEndsAt) && (
              <p className="text-xs text-surface-500 mt-0.5">
                {inWarranty ? `Expires ${format(warrantyEndsAt, 'dd MMM yyyy')}` : `Expired ${format(warrantyEndsAt, 'dd MMM yyyy')}`}
              </p>
            )}
          </div>
        </div>
        <button
          className="flex items-center gap-1.5 text-xs text-surface-400 hover:text-surface-200 transition-colors"
          onClick={() => { setWarrantyDate(warrantyEndsAt ? format(warrantyEndsAt, 'yyyy-MM-dd') : ''); setShowWarrantyModal(true); }}
        >
          <Pencil size={12} />
          Edit
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Open Tickets" value={openTickets} icon={<Ticket size={16} />} accent="text-brand-400" />
        <StatCard label="Total Tickets" value={tickets.length} icon={<Ticket size={16} />} accent="text-surface-400" />
        <StatCard label="Outstanding" value={formatCurrency(unpaidTotal)} icon={<Receipt size={16} />} accent="text-amber-400" />
        <StatCard
          label="Credit Balance"
          value={creditMinutes > 0 ? `${Math.floor(creditMinutes / 60)}h ${creditMinutes % 60}m` : '0h 0m'}
          icon={<Coins size={16} />}
          accent={creditMinutes > 0 ? 'text-green-400' : 'text-surface-500'}
        />
      </div>

      {/* Credit detail */}
      {creditMinutes > 0 && (
        <div className="flex items-center gap-3 p-4 rounded-xl bg-green-400/5 border border-green-400/20">
          <Coins size={15} className="text-green-400 flex-shrink-0" />
          <div>
            <p className="text-sm font-medium text-green-300">Client has prepaid credit</p>
            <p className="text-xs text-surface-500 mt-0.5">
              {Math.floor(creditMinutes / 60)}h {creditMinutes % 60}m remaining
              {liveClient?.creditExpiresAt && <> · Expires {format(liveClient.creditExpiresAt, 'dd MMM yyyy')}</>}
            </p>
          </div>
        </div>
      )}

      {/* Delete confirmation modal */}
      <Modal open={showDeleteConfirm} onClose={() => setShowDeleteConfirm(false)} title="Delete Client">
        <div className="space-y-4">
          <p className="text-sm text-surface-400">Are you sure you want to delete <span className="font-semibold text-surface-200">{client.company}</span>? This cannot be undone.</p>
          <div className="flex gap-3">
            <Button variant="danger" loading={deleting} onClick={handleDeleteClient}>Yes, Delete</Button>
            <Button variant="ghost" onClick={() => setShowDeleteConfirm(false)}>Cancel</Button>
          </div>
        </div>
      </Modal>

      {/* Raise ticket on behalf modal */}
      <Modal open={showTicketModal} onClose={() => setShowTicketModal(false)} title={`Raise Ticket for ${client.company}`} size="md">
        <form onSubmit={handleCreateTicket} className="space-y-4">
          <Input
            label="Title"
            value={ticketForm.title}
            onChange={e => setTicketForm(f => ({ ...f, title: e.target.value }))}
            placeholder="Brief summary of the issue"
            required
          />
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-surface-400 uppercase tracking-wide">Description</label>
            <textarea
              className="w-full bg-surface-800 border border-surface-700 rounded-xl px-3 py-2.5 text-sm text-surface-200 placeholder-surface-600 focus:outline-none focus:ring-2 focus:ring-brand-500/50 focus:border-brand-500 resize-none"
              rows={4}
              value={ticketForm.description}
              onChange={e => setTicketForm(f => ({ ...f, description: e.target.value }))}
              placeholder="Full description of the issue or request"
              required
            />
          </div>
          <Select
            label="Priority"
            value={ticketForm.priority}
            onChange={e => setTicketForm(f => ({ ...f, priority: e.target.value as typeof ticketForm.priority }))}
            options={[
              { value: 'low', label: 'Low' },
              { value: 'medium', label: 'Medium' },
              { value: 'high', label: 'High' },
              { value: 'critical', label: 'Critical' },
            ]}
          />
          {inWarranty && (
            <p className="text-xs text-blue-400 bg-blue-400/10 rounded-lg px-3 py-2">This client is under warranty — ticket will be marked as warranty job automatically.</p>
          )}
          <div className="flex gap-3 pt-2">
            <Button type="submit" loading={submittingTicket}>Create Ticket</Button>
            <Button type="button" variant="ghost" onClick={() => setShowTicketModal(false)}>Cancel</Button>
          </div>
        </form>
      </Modal>

      {/* Warranty edit modal */}
      <Modal open={showWarrantyModal} onClose={() => setShowWarrantyModal(false)} title="Edit Warranty End Date">
        <form onSubmit={handleSaveWarranty} className="space-y-4">
          <Input
            label="Warranty End Date"
            type="date"
            value={warrantyDate}
            onChange={e => setWarrantyDate(e.target.value)}
            hint="All tickets submitted before this date will auto-flag as warranty jobs."
          />
          <div className="flex gap-3 pt-2">
            <Button type="submit" loading={savingWarranty}>Save</Button>
            <Button type="button" variant="ghost" onClick={() => setShowWarrantyModal(false)}>Cancel</Button>
          </div>
        </form>
      </Modal>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Tickets */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-surface-300 uppercase tracking-wide">Tickets</h2>
            <Link to={`/admin/tickets?client=${id}`} className="text-xs text-brand-400 hover:text-brand-300 transition-colors">View all</Link>
          </div>
          <div className="space-y-2">
            {tickets.slice(0, 6).map(ticket => (
              <Link
                key={ticket.id}
                to={`/admin/tickets/${ticket.id}`}
                className="flex items-center gap-3 p-3 rounded-xl bg-surface-900/50 hover:bg-surface-900 transition-all group"
              >
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-surface-200 group-hover:text-white truncate transition-colors">{ticket.title}</p>
                  <p className="text-xs text-surface-600 mt-0.5">{formatDistanceToNow(ticket.createdAt, { addSuffix: true })}</p>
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
            {tickets.length === 0 && <p className="text-xs text-surface-600 py-4 text-center">No tickets yet.</p>}
          </div>
        </div>

        {/* Invoices */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-surface-300 uppercase tracking-wide">Invoices</h2>
          </div>
          <div className="space-y-2">
            {invoices.slice(0, 6).map(invoice => (
              <div key={invoice.id} className="flex items-center gap-3 p-3 rounded-xl bg-surface-900/50">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-surface-200 truncate">{invoice.title}</p>
                  <p className="text-xs text-surface-600 mt-0.5">Due {format(invoice.dueDate, 'dd MMM yyyy')}</p>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <span className="text-sm font-semibold text-surface-100">{formatCurrency(invoice.amount)}</span>
                  <Badge className={invoice.status === 'paid' ? 'text-green-400 bg-green-400/10' : 'text-amber-400 bg-amber-400/10'}>
                    {invoice.status}
                  </Badge>
                </div>
              </div>
            ))}
            {invoices.length === 0 && <p className="text-xs text-surface-600 py-4 text-center">No invoices yet.</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
