import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search, Users, Globe, Phone } from 'lucide-react';
import { useAllClients, createClient } from '../../hooks/useClients';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { EmptyState } from '../../components/ui/EmptyState';
import { format } from 'date-fns';

export default function AdminClients() {
  const { clients, loading } = useAllClients();
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    name: '', email: '', company: '', phone: '', website: '', whatsapp: '', uid: '', warrantyEndsAt: '',
  });

  const filtered = clients.filter(c =>
    !search ||
    c.name.toLowerCase().includes(search.toLowerCase()) ||
    c.company.toLowerCase().includes(search.toLowerCase()) ||
    c.email.toLowerCase().includes(search.toLowerCase())
  );

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await createClient({
        ...form,
        status: 'active',
        warrantyEndsAt: form.warrantyEndsAt ? new Date(form.warrantyEndsAt) : undefined,
      });
      setShowModal(false);
      setForm({ name: '', email: '', company: '', phone: '', website: '', whatsapp: '', uid: '', warrantyEndsAt: '' });
    } finally {
      setSubmitting(false);
    }
  };

  const set = (field: string) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm(f => ({ ...f, [field]: e.target.value }));

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-surface-100">Clients</h1>
          <p className="text-sm text-surface-500 mt-1">{clients.length} client{clients.length !== 1 ? 's' : ''}</p>
        </div>
        <Button icon={<Plus size={16} />} onClick={() => setShowModal(true)}>Add Client</Button>
      </div>

      <Input
        placeholder="Search clients…"
        value={search}
        onChange={e => setSearch(e.target.value)}
        icon={<Search size={14} />}
      />

      {loading ? (
        <div className="space-y-2">
          {[1,2,3].map(i => <div key={i} className="h-20 bg-surface-900/50 rounded-xl animate-pulse" />)}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Users size={36} />}
          title={clients.length === 0 ? 'No clients yet' : 'No clients match your search'}
          action={clients.length === 0 ? (
            <Button size="sm" icon={<Plus size={14} />} onClick={() => setShowModal(true)}>Add First Client</Button>
          ) : undefined}
        />
      ) : (
        <div className="space-y-2">
          {filtered.map(client => (
            <Link
              key={client.id}
              to={`/admin/clients/${client.id}`}
              className="flex items-center gap-4 p-4 rounded-xl bg-surface-900/50 hover:bg-surface-900 transition-all group"
            >
              <div className="w-9 h-9 rounded-xl bg-brand-600/15 flex items-center justify-center text-brand-400 font-semibold text-sm flex-shrink-0">
                {client.company.charAt(0).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-surface-200 group-hover:text-white transition-colors">{client.company}</p>
                <p className="text-xs text-surface-500 mt-0.5">{client.name} · {client.email}</p>
              </div>
              <div className="flex items-center gap-3 flex-shrink-0">
                {client.website && <Globe size={13} className="text-surface-600" />}
                {client.phone && <Phone size={13} className="text-surface-600" />}
                <span className="text-xs text-surface-600">{format(client.createdAt, 'dd MMM yyyy')}</span>
                <Badge className={client.status === 'active' ? 'text-green-400 bg-green-400/10' : 'text-surface-500 bg-surface-500/10'}>
                  {client.status}
                </Badge>
              </div>
            </Link>
          ))}
        </div>
      )}

      <Modal open={showModal} onClose={() => setShowModal(false)} title="Add New Client" size="md">
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Input label="Full Name" value={form.name} onChange={set('name')} placeholder="Jane Smith" required />
            <Input label="Company" value={form.company} onChange={set('company')} placeholder="Acme Ltd" required />
          </div>
          <Input label="Email" type="email" value={form.email} onChange={set('email')} placeholder="jane@acme.com" required />
          <div className="grid grid-cols-2 gap-4">
            <Input label="Phone" type="tel" value={form.phone} onChange={set('phone')} placeholder="+44 7700 000000" />
            <Input label="WhatsApp" value={form.whatsapp} onChange={set('whatsapp')} placeholder="+44 7700 000000" />
          </div>
          <Input label="Website" type="url" value={form.website} onChange={set('website')} placeholder="https://acme.com" />
          <Input
            label="Warranty End Date"
            type="date"
            value={form.warrantyEndsAt}
            onChange={set('warrantyEndsAt')}
            hint="All tickets during the warranty period will auto-flag as warranty jobs."
          />
          <Input
            label="Firebase UID"
            value={form.uid}
            onChange={set('uid')}
            placeholder="Paste Firebase Auth UID after creating account"
            hint="Create the user in Firebase Auth first, then paste their UID here."
            required
          />
          <div className="flex gap-3 pt-2">
            <Button type="submit" loading={submitting}>Create Client</Button>
            <Button type="button" variant="ghost" onClick={() => setShowModal(false)}>Cancel</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
