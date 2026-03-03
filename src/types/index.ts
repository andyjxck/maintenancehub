export type TicketStatus =
  | 'open'
  | 'reviewing'
  | 'quoted'
  | 'approved'
  | 'in_progress'
  | 'resolved'
  | 'awaiting_approval'
  | 'closed';

export type PricingModel = 'standard' | 'block_5hr' | 'block_10hr';

export type TicketPriority = 'critical' | 'high' | 'medium' | 'low';

export type TicketClassification = 'critical_issue' | 'enhancement';

export type InvoiceStatus = 'unpaid' | 'paid';

export type UserRole = 'admin' | 'client';

export type CrashSeverity = 'fatal' | 'error' | 'warning' | 'info';

export interface Client {
  id: string;
  name: string;
  email: string;
  phone?: string;
  company: string;
  website?: string;
  whatsapp?: string;
  createdAt: Date;
  status: 'active' | 'inactive';
  uid: string;
  creditMinutes?: number;
  creditExpiresAt?: Date;
  creditPurchasedAt?: Date;
  warrantyEndsAt?: Date;
}

export interface Ticket {
  id: string;
  clientId: string;
  clientName: string;
  title: string;
  description: string;
  status: TicketStatus;
  priority: TicketPriority;
  suggestedPriority?: TicketPriority;
  suggestedClassification?: TicketClassification;
  classification: TicketClassification;
  aiProcessed?: boolean;
  aiProcessedAt?: Date;
  isBillable: boolean;
  isWarranty: boolean;
  pricingModel?: PricingModel;
  resolutionNotes?: string;
  workSummary?: string;
  adminFee?: number;
  creditExhausted?: boolean;
  creditExhaustedAt?: Date;
  warrantyOverrideReason?: string;
  createdAt: Date;
  updatedAt: Date;
  resolvedAt?: Date;
  assignedTo?: string;
  assignedToName?: string;
  attachments?: string[];
  quoteId?: string;
  invoiceId?: string;
  timeSpentMinutes: number;
}

export interface TicketMessage {
  id: string;
  ticketId: string;
  clientId: string;
  authorId: string;
  authorName: string;
  authorRole: UserRole;
  content: string;
  createdAt: Date;
  attachments?: string[];
}

export interface Quote {
  id: string;
  ticketId: string;
  clientId: string;
  clientName: string;
  title: string;
  description: string;
  maxValue: number;
  maxHours?: number;
  finalValue?: number;
  status: 'pending' | 'accepted' | 'rejected' | 'locked';
  createdAt: Date;
  acceptedAt?: Date;
  lockedAt?: Date;
  notes?: string;
}

export interface Invoice {
  id: string;
  ticketId: string;
  clientId: string;
  clientName: string;
  quoteId?: string;
  title: string;
  description: string;
  amount: number;
  grossAmount?: number;
  creditHoursApplied?: number;
  creditApplied?: number;
  pricingModel?: PricingModel;
  status: InvoiceStatus;
  createdAt: Date;
  dueDate: Date;
  paidAt?: Date;
  lineItems: InvoiceLineItem[];
  notes?: string;
}

export interface InvoiceLineItem {
  description: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

export interface TimeLog {
  id: string;
  ticketId: string;
  clientId: string;
  adminId: string;
  adminName: string;
  description: string;
  minutes: number;
  loggedAt: Date;
  isBillable: boolean;
}

export interface CrashLog {
  id: string;
  clientId: string;
  clientName?: string;
  errorMessage: string;
  stackTrace: string;
  url: string;
  userAction: string;
  severity: CrashSeverity;
  createdAt: Date;
  resolved: boolean;
  ticketId?: string;
  metadata?: Record<string, unknown>;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  clientId?: string;
  createdAt: Date;
  photoURL?: string;
  phone?: string;
  whatsapp?: string;
}
