import { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Sparkles, AlertTriangle, ChevronRight, Upload, X, Film } from 'lucide-react';
import { ref as storageRef, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
import { storage } from '../../lib/firebase';
import { useAuth } from '../../contexts/AuthContext';
import { createTicket } from '../../hooks/useTickets';
import { getClient, useClientProfile } from '../../hooks/useClients';
import { suggestPriority, suggestClassification } from '../../lib/prioritySuggestion';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Textarea } from '../../components/ui/Textarea';
import { Select } from '../../components/ui/Select';
import { Badge } from '../../components/ui/Badge';
import { PRIORITY_COLORS, PRIORITY_DOT_COLORS, PRIORITY_LABELS } from '../../lib/ticketHelpers';
import type { TicketPriority, PricingModel } from '../../types';

const CLASSIFICATION_OPTIONS = [
  { value: 'critical_issue', label: 'Critical Issue — site/functionality broken' },
  { value: 'enhancement', label: 'Enhancement — new feature or improvement' },
];

const PRIORITY_OPTIONS = [
  { value: 'critical', label: 'Critical — site is down / nothing works' },
  { value: 'high', label: 'High — major feature broken, urgent' },
  { value: 'medium', label: 'Medium — partial issue, workaround exists' },
  { value: 'low', label: 'Low — minor / cosmetic issue' },
];

const PRICING_OPTIONS: { value: PricingModel; label: string; desc: string; price: string }[] = [
  { value: 'standard', label: 'Standard Hourly', desc: '£30/hr · 1hr minimum · Quote sent before work begins', price: 'From £30' },
  { value: 'block_5hr', label: '5 Hour Block', desc: '£135 flat · £27/hr effective · No quote needed · Unused time credited', price: '£135' },
  { value: 'block_10hr', label: '10 Hour Block', desc: '£250 flat · £25/hr effective · No quote needed · Unused time credited', price: '£250' },
];

const SEVERE_MISMATCH_PAIRS: Array<[TicketPriority, TicketPriority]> = [
  ['low', 'critical'], ['low', 'high'],
  ['medium', 'critical'],
];

const SOFT_MISMATCH_PAIRS: Array<[TicketPriority, TicketPriority]> = [
  ['critical', 'low'], ['critical', 'medium'],
];

function isMismatch(suggested: TicketPriority, chosen: TicketPriority): boolean {
  return [...SEVERE_MISMATCH_PAIRS, ...SOFT_MISMATCH_PAIRS].some(([a, b]) => a === suggested && b === chosen);
}

function isSevereMismatch(suggested: TicketPriority, chosen: TicketPriority): boolean {
  return SEVERE_MISMATCH_PAIRS.some(([a, b]) => a === suggested && b === chosen);
}

const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'video/mp4', 'video/quicktime', 'video/webm'];
const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50 MB

interface FileItem { file: File; preview?: string; }

export default function NewTicket() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { client } = useClientProfile(profile?.clientId);

  const clientInWarranty = client?.warrantyEndsAt
    ? new Date() < client.warrantyEndsAt
    : false;

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [classification, setClassification] = useState<'critical_issue' | 'enhancement'>('critical_issue');
  const [pricingModel, setPricingModel] = useState<PricingModel>('standard');

  // step 1 = describe, step 2 = pricing (skipped for warranty), step 3 = priority + attachments
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [aiPriority, setAiPriority] = useState<TicketPriority>('medium');
  const [chosenPriority, setChosenPriority] = useState<TicketPriority>('medium');
  const [files, setFiles] = useState<FileItem[]>([]);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleAddFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files ?? []);
    const valid = selected.filter(f => ACCEPTED_TYPES.includes(f.type) && f.size <= MAX_FILE_SIZE);
    const invalid = selected.filter(f => !ACCEPTED_TYPES.includes(f.type) || f.size > MAX_FILE_SIZE);
    if (invalid.length) setError(`${invalid.length} file(s) skipped — only images/videos under 50 MB are allowed.`);
    const items: FileItem[] = valid.map(f => ({
      file: f,
      preview: f.type.startsWith('image/') ? URL.createObjectURL(f) : undefined,
    }));
    setFiles(prev => [...prev, ...items]);
    e.target.value = '';
  };

  const removeFile = (idx: number) => {
    setFiles(prev => {
      if (prev[idx].preview) URL.revokeObjectURL(prev[idx].preview!);
      return prev.filter((_, i) => i !== idx);
    });
  };

  const uploadFiles = async (ticketId: string): Promise<string[]> => {
    if (!files.length) return [];
    const urls: string[] = [];
    for (let i = 0; i < files.length; i++) {
      const f = files[i].file;
      const path = `tickets/${ticketId}/${Date.now()}_${f.name}`;
      const ref = storageRef(storage, path);
      await new Promise<void>((resolve, reject) => {
        const task = uploadBytesResumable(ref, f);
        task.on('state_changed',
          snap => setUploadProgress(Math.round(((i + snap.bytesTransferred / snap.totalBytes) / files.length) * 100)),
          reject,
          async () => { urls.push(await getDownloadURL(task.snapshot.ref)); resolve(); }
        );
      });
    }
    return urls;
  };

  // Step 1 → 2 (skip pricing if warranty)
  const handleStep1 = (e: React.FormEvent) => {
    e.preventDefault();
    if (clientInWarranty) {
      // warranty clients skip pricing — run AI and go straight to step 3
      const suggested = suggestPriority(title, description) as TicketPriority;
      const sugClass = suggestClassification(title, description) as 'critical_issue' | 'enhancement';
      setAiPriority(suggested);
      setChosenPriority(suggested);
      setClassification(sugClass);
      setStep(3);
    } else {
      setStep(2);
    }
  };

  // Step 2 → 3: run local AI, pre-fill priority
  const handleStep2 = (e: React.FormEvent) => {
    e.preventDefault();
    const suggested = suggestPriority(title, description) as TicketPriority;
    const sugClass = suggestClassification(title, description) as 'critical_issue' | 'enhancement';
    setAiPriority(suggested);
    setChosenPriority(suggested);
    setClassification(sugClass);
    setStep(3);
  };

  // Step 3: upload + create ticket
  const handleSubmit = async () => {
    if (!profile?.clientId) return;
    setError('');
    setSubmitting(true);
    try {
      // Auto-detect warranty: check if client's warrantyEndsAt is in the future
      const clientData = await getClient(profile.clientId);
      const isWarranty = clientData?.warrantyEndsAt
        ? new Date() < clientData.warrantyEndsAt
        : false;

      const ticketId = await createTicket({
        clientId: profile.clientId,
        clientName: profile.displayName,
        title: title.trim(),
        description: description.trim(),
        status: 'open',
        priority: chosenPriority,
        suggestedPriority: aiPriority,
        classification,
        pricingModel,
        isBillable: !isWarranty,
        isWarranty,
        attachments: [],
        timeSpentMinutes: 0,
        aiProcessed: false,
      });
      const attachmentUrls = await uploadFiles(ticketId);
      if (attachmentUrls.length) {
        const { updateTicket } = await import('../../hooks/useTickets');
        await updateTicket(ticketId, { attachments: attachmentUrls });
      }
      navigate(`/portal/tickets/${ticketId}`);
    } catch {
      setError('Failed to submit ticket. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const mismatch = isMismatch(aiPriority, chosenPriority);
  const severeMismatch = isSevereMismatch(aiPriority, chosenPriority);

  const stepHeader = (onBack: () => void, title: string, sub: string) => (
    <div className="flex items-center gap-3">
      <button onClick={onBack} className="p-2 rounded-lg text-surface-500 hover:text-surface-300 hover:bg-surface-800 transition-all">
        <ArrowLeft size={16} />
      </button>
      <div>
        <h1 className="text-xl font-semibold text-surface-100">{title}</h1>
        <p className="text-sm text-surface-500 mt-0.5">{sub}</p>
      </div>
    </div>
  );

  // ── Step 1: Describe ─────────────────────────────────────────────────────────
  if (step === 1) return (
    <div className="max-w-2xl space-y-6 animate-fade-in">
      <div className="flex items-center gap-3">
        <button onClick={() => navigate(-1)} className="p-2 rounded-lg text-surface-500 hover:text-surface-300 hover:bg-surface-800 transition-all">
          <ArrowLeft size={16} />
        </button>
        <div>
          <h1 className="text-xl font-semibold text-surface-100">Submit a Ticket</h1>
        </div>
      </div>
      <form onSubmit={handleStep1} className="space-y-5">
        <Input label="Title" value={title} onChange={e => setTitle(e.target.value)} placeholder="Brief summary of the issue" required />
        <Textarea
          label="Description"
          value={description}
          onChange={e => setDescription(e.target.value)}
          placeholder="Describe what's happening, what you expected, and any steps to reproduce…"
          rows={6}
          required
        />
        <div className="flex gap-3 pt-2">
          <Button type="submit" size="lg" icon={<ChevronRight size={15} />}>Continue</Button>
          <Button type="button" variant="ghost" size="lg" onClick={() => navigate(-1)}>Cancel</Button>
        </div>
      </form>
    </div>
  );

  // ── Step 2: Pricing Model ────────────────────────────────────────────────────
  if (step === 2) return (
    <div className="max-w-2xl space-y-6 animate-fade-in">
      {stepHeader(() => setStep(1), 'Choose Pricing', 'How would you like this job to be billed?')}
      <form onSubmit={handleStep2} className="space-y-3">
        {PRICING_OPTIONS.map(opt => (
          <button
            key={opt.value}
            type="button"
            onClick={() => setPricingModel(opt.value)}
            className={`w-full flex items-start justify-between p-4 rounded-xl border text-left transition-all ${
              pricingModel === opt.value
                ? 'border-brand-500 bg-brand-600/10'
                : 'border-surface-800 bg-surface-900/50 hover:border-surface-700'
            }`}
          >
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <div className={`w-3.5 h-3.5 rounded-full border-2 flex-shrink-0 ${pricingModel === opt.value ? 'border-brand-400 bg-brand-400' : 'border-surface-600'}`} />
                <p className="text-sm font-medium text-surface-100">{opt.label}</p>
              </div>
              <p className="text-xs text-surface-500 pl-5">{opt.desc}</p>
            </div>
            <span className={`text-sm font-semibold flex-shrink-0 ml-4 ${pricingModel === opt.value ? 'text-brand-300' : 'text-surface-400'}`}>{opt.price}</span>
          </button>
        ))}
        <div className="flex gap-3 pt-2">
          <Button type="submit" size="lg" icon={<ChevronRight size={15} />}>Continue</Button>
          <Button type="button" variant="ghost" size="lg" onClick={() => setStep(1)}>Back</Button>
        </div>
      </form>
    </div>
  );

  // ── Step 3: Priority Review + Attachments ────────────────────────────────────
  return (
    <div className="max-w-2xl space-y-6 animate-fade-in">
      {stepHeader(() => setStep(2), 'Review & Submit', 'Confirm priority and attach any screenshots or videos.')}

      {/* Ticket summary */}
      <div className="p-4 rounded-xl bg-surface-900/50 space-y-1">
        <p className="text-sm font-medium text-surface-200">{title}</p>
        <p className="text-xs text-surface-500 line-clamp-2">{description}</p>
      </div>

      {/* AI suggestion */}
      <div className="p-4 rounded-xl bg-brand-600/5 border border-brand-600/20 space-y-3">
        <div className="flex items-center gap-2">
          <Sparkles size={14} className="text-brand-400" />
          <p className="text-xs font-medium text-brand-300">AI Priority Suggestion</p>
        </div>
        <div className="flex items-center gap-3">
          <Badge className={PRIORITY_COLORS[aiPriority]} dot dotColor={PRIORITY_DOT_COLORS[aiPriority]}>
            {PRIORITY_LABELS[aiPriority]}
          </Badge>
          <span className="text-xs text-surface-500">· {classification === 'critical_issue' ? 'Critical Issue' : 'Enhancement'}</span>
        </div>
        <p className="text-xs text-surface-600">Based on your description. Admin will review and may adjust.</p>
      </div>

      {/* Manual override */}
      <div className="space-y-3">
        <p className="text-sm font-medium text-surface-300">Does this look right?</p>
        <Select label="Priority" options={PRIORITY_OPTIONS} value={chosenPriority} onChange={e => setChosenPriority(e.target.value as TicketPriority)} />
        <Select label="Issue Type" options={CLASSIFICATION_OPTIONS} value={classification} onChange={e => setClassification(e.target.value as 'critical_issue' | 'enhancement')} />
      </div>

      {/* Mismatch warning */}
      {severeMismatch && (
        <div className="flex items-start gap-3 p-4 rounded-xl bg-red-400/5 border border-red-400/20">
          <AlertTriangle size={15} className="text-red-400 mt-0.5 flex-shrink-0" />
          <div>
            <p className="text-sm font-medium text-red-300">Misclassification fee may apply</p>
            <p className="text-xs text-surface-500 mt-0.5">
              AI suggested <strong className="text-surface-300">{PRIORITY_LABELS[aiPriority]}</strong> but you've selected <strong className="text-surface-300">{PRIORITY_LABELS[chosenPriority]}</strong>. If admin determines the original priority was correct, a <strong className="text-red-300">£2.50 misclassification fee</strong> will be added to your invoice.
            </p>
          </div>
        </div>
      )}
      {!severeMismatch && mismatch && (
        <div className="flex items-start gap-3 p-4 rounded-xl bg-amber-400/5 border border-amber-400/20">
          <AlertTriangle size={15} className="text-amber-400 mt-0.5 flex-shrink-0" />
          <div>
            <p className="text-sm font-medium text-amber-300">Priority difference noted</p>
            <p className="text-xs text-surface-500 mt-0.5">
              AI suggested <strong className="text-surface-300">{PRIORITY_LABELS[aiPriority]}</strong> but you've selected <strong className="text-surface-300">{PRIORITY_LABELS[chosenPriority]}</strong>. Admin will review and may adjust.
            </p>
          </div>
        </div>
      )}

      {/* File upload */}
      <div className="space-y-3">
        <p className="text-sm font-medium text-surface-300">Attachments <span className="text-surface-600 font-normal">(optional)</span></p>
        <input ref={fileInputRef} type="file" multiple accept="image/*,video/*" className="hidden" onChange={handleAddFiles} />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="w-full flex items-center justify-center gap-2 p-4 rounded-xl border-2 border-dashed border-surface-700 hover:border-surface-500 text-surface-500 hover:text-surface-300 transition-all"
        >
          <Upload size={16} />
          <span className="text-sm">Upload screenshots or screen recordings</span>
        </button>
        {files.length > 0 && (
          <div className="grid grid-cols-3 gap-2">
            {files.map((item, i) => (
              <div key={i} className="relative rounded-lg overflow-hidden bg-surface-800 aspect-video flex items-center justify-center group">
                {item.preview
                  ? <img src={item.preview} className="w-full h-full object-cover" alt="" />
                  : <Film size={24} className="text-surface-500" />
                }
                <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                  <button type="button" onClick={() => removeFile(i)} className="p-1 rounded-full bg-red-500/80 hover:bg-red-500">
                    <X size={12} className="text-white" />
                  </button>
                </div>
                <div className="absolute bottom-0 left-0 right-0 px-1.5 py-1 bg-black/60">
                  <p className="text-xs text-surface-300 truncate">{item.file.name}</p>
                </div>
              </div>
            ))}
          </div>
        )}
        <p className="text-xs text-surface-600">Images (JPG, PNG, GIF, WebP) and videos (MP4, MOV, WebM) · Max 50 MB each</p>
      </div>

      {/* Upload progress */}
      {submitting && files.length > 0 && uploadProgress < 100 && (
        <div className="space-y-1">
          <div className="flex justify-between text-xs text-surface-500">
            <span>Uploading attachments…</span>
            <span>{uploadProgress}%</span>
          </div>
          <div className="h-1.5 rounded-full bg-surface-800 overflow-hidden">
            <div className="h-full bg-brand-500 transition-all" style={{ width: `${uploadProgress}%` }} />
          </div>
        </div>
      )}

      {error && <p className="text-sm text-red-400">{error}</p>}

      <div className="flex gap-3 pt-2">
        <Button onClick={handleSubmit} loading={submitting} size="lg" icon={<ChevronRight size={16} />}>
          Submit Ticket
        </Button>
        <Button type="button" variant="ghost" size="lg" onClick={() => setStep(2)}>Back</Button>
      </div>
    </div>
  );
}
