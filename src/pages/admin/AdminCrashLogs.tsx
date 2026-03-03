import { useState } from 'react';
import { CheckCircle, ExternalLink } from 'lucide-react';
import { useAllCrashLogs, resolveCrashLog } from '../../hooks/useCrashLogs';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Select } from '../../components/ui/Select';
import { EmptyState } from '../../components/ui/EmptyState';
import { CRASH_SEVERITY_COLORS } from '../../lib/ticketHelpers';
import { formatDistanceToNow, format } from 'date-fns';

const SEVERITY_OPTIONS = [
  { value: 'all', label: 'All Severities' },
  { value: 'fatal', label: 'Fatal' },
  { value: 'error', label: 'Error' },
  { value: 'warning', label: 'Warning' },
  { value: 'info', label: 'Info' },
];

const RESOLVED_OPTIONS = [
  { value: 'unresolved', label: 'Unresolved' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'all', label: 'All' },
];

export default function AdminCrashLogs() {
  const { crashLogs, loading } = useAllCrashLogs(200);
  const [severityFilter, setSeverityFilter] = useState('all');
  const [resolvedFilter, setResolvedFilter] = useState('unresolved');
  const [expanded, setExpanded] = useState<string | null>(null);
  const [resolving, setResolving] = useState<string | null>(null);

  const filtered = crashLogs.filter(c => {
    if (severityFilter !== 'all' && c.severity !== severityFilter) return false;
    if (resolvedFilter === 'unresolved' && c.resolved) return false;
    if (resolvedFilter === 'resolved' && !c.resolved) return false;
    return true;
  });

  const handleResolve = async (id: string) => {
    setResolving(id);
    try {
      await resolveCrashLog(id);
    } finally {
      setResolving(null);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-xl font-semibold text-surface-100">Crash Log Feed</h1>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse-slow" />
          <span className="text-xs text-surface-500">Live</span>
        </div>
      </div>

      <div className="flex gap-3">
        <div className="w-44">
          <Select options={SEVERITY_OPTIONS} value={severityFilter} onChange={e => setSeverityFilter(e.target.value)} />
        </div>
        <div className="w-40">
          <Select options={RESOLVED_OPTIONS} value={resolvedFilter} onChange={e => setResolvedFilter(e.target.value)} />
        </div>
      </div>

      {loading ? (
        <div className="space-y-2">
          {[1,2,3,4].map(i => <div key={i} className="h-20 bg-surface-900/50 rounded-xl animate-pulse" />)}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<CheckCircle size={36} />}
          title="No crash logs"
          description="No crashes matching your filters. All clear."
        />
      ) : (
        <div className="space-y-2">
          {filtered.map(log => (
            <div key={log.id} className="rounded-xl bg-surface-900/50 overflow-hidden">
              <div
                className="flex items-center gap-4 p-4 cursor-pointer hover:bg-surface-900 transition-all"
                onClick={() => setExpanded(expanded === log.id ? null : log.id)}
              >
                <Badge className={CRASH_SEVERITY_COLORS[log.severity]}>
                  {log.severity.toUpperCase()}
                </Badge>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-mono text-surface-200 truncate">{log.errorMessage}</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-xs text-surface-600">{log.clientName ?? log.clientId}</span>
                    <span className="text-xs text-surface-700">·</span>
                    <span className="text-xs text-surface-600 truncate max-w-xs">{log.url}</span>
                    <span className="text-xs text-surface-700">·</span>
                    <span className="text-xs text-surface-600">{formatDistanceToNow(log.createdAt, { addSuffix: true })}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  {log.resolved ? (
                    <Badge className="text-green-400 bg-green-400/10">Resolved</Badge>
                  ) : (
                    <Button
                      variant="ghost"
                      size="sm"
                      icon={<CheckCircle size={13} />}
                      loading={resolving === log.id}
                      onClick={e => { e.stopPropagation(); handleResolve(log.id); }}
                    >
                      Resolve
                    </Button>
                  )}
                </div>
              </div>

              {expanded === log.id && (
                <div className="px-4 pb-4 space-y-3 border-t border-surface-800">
                  <div className="grid grid-cols-2 gap-4 pt-3">
                    <div>
                      <p className="text-xs font-medium text-surface-500 uppercase tracking-wide mb-1">URL</p>
                      <a href={log.url} target="_blank" rel="noopener noreferrer" className="text-xs text-brand-400 hover:text-brand-300 flex items-center gap-1 break-all">
                        {log.url} <ExternalLink size={11} />
                      </a>
                    </div>
                    <div>
                      <p className="text-xs font-medium text-surface-500 uppercase tracking-wide mb-1">User Action</p>
                      <p className="text-xs text-surface-400">{log.userAction}</p>
                    </div>
                    <div>
                      <p className="text-xs font-medium text-surface-500 uppercase tracking-wide mb-1">Timestamp</p>
                      <p className="text-xs text-surface-400">{format(log.createdAt, 'dd MMM yyyy HH:mm:ss')}</p>
                    </div>
                    <div>
                      <p className="text-xs font-medium text-surface-500 uppercase tracking-wide mb-1">Client</p>
                      <p className="text-xs text-surface-400">{log.clientName ?? log.clientId}</p>
                    </div>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-surface-500 uppercase tracking-wide mb-2">Stack Trace</p>
                    <pre className="text-xs text-surface-400 font-mono bg-surface-950 rounded-lg p-3 overflow-x-auto whitespace-pre-wrap break-all leading-relaxed">
                      {log.stackTrace}
                    </pre>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
