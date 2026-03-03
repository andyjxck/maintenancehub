import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Clock, Plus, Search } from 'lucide-react';
import { useAllTimeLogs, logTime } from '../../hooks/useTimeLogs';
import { useAllTickets, updateTicket } from '../../hooks/useTickets';
import { useAuth } from '../../contexts/AuthContext';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { EmptyState } from '../../components/ui/EmptyState';
import { StatCard } from '../../components/ui/StatCard';
import { format } from 'date-fns';

export default function AdminTimeLogs() {
  const { timeLogs, loading } = useAllTimeLogs();
  const { tickets } = useAllTickets();
  const { profile } = useAuth();

  const [showModal, setShowModal] = useState(false);
  const [ticketSearch, setTicketSearch] = useState('');
  const [selectedTicketId, setSelectedTicketId] = useState('');
  const [description, setDescription] = useState('');
  const [hours, setHours] = useState('');
  const [mins, setMins] = useState('');
  const [isBillable, setIsBillable] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const stats = useMemo(() => {
    const totalMinutes = timeLogs.reduce((s, t) => s + t.minutes, 0);
    const billableMinutes = timeLogs.filter(t => t.isBillable).reduce((s, t) => s + t.minutes, 0);
    return { totalMinutes, billableMinutes };
  }, [timeLogs]);

  const fmtTime = (m: number) => `${Math.floor(m / 60)}h ${m % 60}m`;

  const openTickets = useMemo(() =>
    tickets.filter(t => t.status !== 'closed'),
    [tickets]
  );

  const filteredTickets = useMemo(() => {
    if (!ticketSearch.trim()) return openTickets.slice(0, 8);
    const q = ticketSearch.toLowerCase();
    return openTickets.filter(t =>
      t.title.toLowerCase().includes(q) || t.clientName.toLowerCase().includes(q)
    ).slice(0, 8);
  }, [openTickets, ticketSearch]);

  const selectedTicket = tickets.find(t => t.id === selectedTicketId);

  const resetForm = () => {
    setTicketSearch('');
    setSelectedTicketId('');
    setDescription('');
    setHours('');
    setMins('');
    setIsBillable(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket || !profile) return;
    const totalMinutes = (parseInt(hours || '0') * 60) + parseInt(mins || '0');
    if (totalMinutes <= 0) return;
    setSubmitting(true);
    try {
      await logTime({
        ticketId: selectedTicket.id,
        clientId: selectedTicket.clientId,
        adminId: profile.uid,
        adminName: profile.displayName,
        description: description.trim(),
        minutes: totalMinutes,
        isBillable,
      });
      await updateTicket(selectedTicket.id, {
        timeSpentMinutes: (selectedTicket.timeSpentMinutes || 0) + totalMinutes,
      });
      setShowModal(false);
      resetForm();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-surface-100">Time Logs</h1>
          <p className="text-sm text-surface-500 mt-1">{timeLogs.length} entries</p>
        </div>
        <Button icon={<Plus size={16} />} onClick={() => setShowModal(true)}>Log Shift</Button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        <StatCard label="Total Time" value={fmtTime(stats.totalMinutes)} icon={<Clock size={16} />} accent="text-brand-400" />
        <StatCard label="Billable" value={fmtTime(stats.billableMinutes)} icon={<Clock size={16} />} accent="text-amber-400" />
        <StatCard label="Non-billable" value={fmtTime(stats.totalMinutes - stats.billableMinutes)} icon={<Clock size={16} />} accent="text-surface-400" />
      </div>

      {loading ? (
        <div className="space-y-2">
          {[1,2,3,4].map(i => <div key={i} className="h-16 bg-surface-900/50 rounded-xl animate-pulse" />)}
        </div>
      ) : timeLogs.length === 0 ? (
        <EmptyState
          icon={<Clock size={36} />}
          title="No time logged yet"
          action={<Button size="sm" icon={<Plus size={14} />} onClick={() => setShowModal(true)}>Log First Shift</Button>}
        />
      ) : (
        <div className="space-y-2">
          {timeLogs.map(tl => (
            <Link
              key={tl.id}
              to={`/admin/tickets/${tl.ticketId}`}
              className="flex items-center gap-4 p-4 rounded-xl bg-surface-900/50 hover:bg-surface-900 transition-all group"
            >
              <div className="w-9 h-9 rounded-xl bg-brand-600/10 flex items-center justify-center flex-shrink-0">
                <Clock size={14} className="text-brand-400" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-surface-200 group-hover:text-white truncate transition-colors">
                  {tl.description}
                </p>
                <p className="text-xs text-surface-600 mt-0.5">
                  {tl.adminName} · Ticket: {tickets.find(t => t.id === tl.ticketId)?.title ?? tl.ticketId} · {format(tl.loggedAt, 'dd MMM yyyy HH:mm')}
                </p>
              </div>
              <div className="flex items-center gap-3 flex-shrink-0">
                <span className="text-sm font-semibold text-surface-200">{fmtTime(tl.minutes)}</span>
                <Badge className={tl.isBillable ? 'text-amber-400 bg-amber-400/10' : 'text-surface-500 bg-surface-500/10'}>
                  {tl.isBillable ? 'Billable' : 'Non-billable'}
                </Badge>
              </div>
            </Link>
          ))}
        </div>
      )}

      <Modal open={showModal} onClose={() => { setShowModal(false); resetForm(); }} title="Log Shift" size="md">
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Ticket picker */}
          <div className="space-y-2">
            <label className="text-xs font-medium text-surface-400 uppercase tracking-wide">Link to Ticket</label>
            {selectedTicket ? (
              <div className="flex items-center justify-between p-3 rounded-xl bg-brand-600/10 border border-brand-500/30">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-surface-200 truncate">{selectedTicket.title}</p>
                  <p className="text-xs text-surface-500">{selectedTicket.clientName}</p>
                </div>
                <button
                  type="button"
                  onClick={() => { setSelectedTicketId(''); setTicketSearch(''); }}
                  className="text-xs text-surface-500 hover:text-surface-300 ml-3 flex-shrink-0"
                >
                  Change
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <Input
                  placeholder="Search tickets…"
                  value={ticketSearch}
                  onChange={e => setTicketSearch(e.target.value)}
                  icon={<Search size={13} />}
                />
                {filteredTickets.length > 0 && (
                  <div className="rounded-xl border border-surface-800 divide-y divide-surface-800 overflow-hidden">
                    {filteredTickets.map(t => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => { setSelectedTicketId(t.id); setTicketSearch(''); }}
                        className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-surface-800 transition-colors text-left"
                      >
                        <div className="min-w-0">
                          <p className="text-sm text-surface-200 truncate">{t.title}</p>
                          <p className="text-xs text-surface-600">{t.clientName}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <Input
            label="Description"
            value={description}
            onChange={e => setDescription(e.target.value)}
            placeholder="What did you work on?"
            required
          />

          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Hours"
              type="number"
              min="0"
              value={hours}
              onChange={e => setHours(e.target.value)}
              placeholder="0"
            />
            <Input
              label="Minutes"
              type="number"
              min="0"
              max="59"
              value={mins}
              onChange={e => setMins(e.target.value)}
              placeholder="0"
            />
          </div>

          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={isBillable}
              onChange={e => setIsBillable(e.target.checked)}
              className="w-4 h-4 rounded bg-surface-800 border-surface-700 text-brand-500"
            />
            <span className="text-sm text-surface-300">Billable time</span>
          </label>

          <div className="flex gap-3 pt-2">
            <Button
              type="submit"
              loading={submitting}
              disabled={!selectedTicketId || !description.trim() || (parseInt(hours || '0') * 60 + parseInt(mins || '0')) <= 0}
            >
              Log Shift
            </Button>
            <Button type="button" variant="ghost" onClick={() => { setShowModal(false); resetForm(); }}>Cancel</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
