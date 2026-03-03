import type { TicketPriority } from '../types';

interface ScoringRule {
  keywords: string[];
  points: number;
  priority: TicketPriority;
}

const CRITICAL_KEYWORDS = [
  // Site availability
  'down', 'offline', 'not loading', 'broken', 'crash', 'crashed', 'crashing',
  'site down', 'website down', 'completely broken', 'complete failure',
  'cannot access', 'cant access', "can't access", 'unreachable',
  'database error', 'server error', '500', '503', 'timeout',
  'customers cannot', 'nobody can', 'complete failure',
  // Payments
  'payment', 'checkout', 'purchase', 'transaction', 'stripe', 'paypal',
  // Auth
  'locked out', 'login broken',
  // Data integrity
  'data loss', 'lost data', 'deleted', 'corrupted',
  // Security & privacy — any exposure of data to wrong parties is critical
  'security', 'security breach', 'security issue', 'security vulnerability',
  'hacked', 'hack', 'compromised', 'exploit', 'injection', 'xss', 'csrf',
  'vulnerability', 'exposed', 'exposure', 'leak', 'leaking', 'leaked',
  'visible to', 'showing to', 'showing up for', 'can see', 'can see other',
  'seeing other', 'seeing someone', 'other users', 'other people',
  'wrong user', 'wrong account', 'another user', 'someone else',
  'everyone can see', 'anyone can see', 'publicly visible', 'public',
  'unauthorized', 'unauthorised', 'unauthenticated', 'without login',
  'without auth', 'bypassed', 'bypass', 'access control',
  // PII / personal data
  'personal data', 'personal information', 'pii', 'private data',
  'private information', 'sensitive data', 'sensitive information',
  'username', 'usernames', 'email address', 'emails', 'phone number',
  'address', 'full name', 'real name', 'profile', 'profiles',
  'password', 'passwords', 'credentials', 'api key', 'secret', 'token',
  'account details', 'billing details', 'card details', 'card number',
  'bank', 'financial data', 'financial information',
  // Legal / regulatory
  'gdpr', 'dpa', 'ccpa', 'hipaa', 'pci', 'data protection',
  'data breach', 'breach', 'ico', 'regulator', 'regulatory',
  'compliance', 'legal', 'lawsuit', 'liability', 'fine', 'penalty',
  'notification obligation', 'reportable', 'notifiable',
  // Urgency signals
  'urgent', 'emergency', 'critical', 'revenue', 'all users',
];

const HIGH_KEYWORDS = [
  'not working', 'broken feature', 'major', 'important', 'significant',
  'api', 'integration', 'sync', 'failed', 'failing', 'error', 'errors',
  'blocked', 'blocking', 'cannot complete', 'form broken', 'submit',
  'email not sending', 'notification', 'authentication', 'sign in', 'register',
  'upload', 'download failed', 'load fail', 'display broken', 'layout broken',
  'mobile broken', 'responsive broken', 'users affected', 'multiple users',
  'slow', 'performance', 'speed', 'taking too long',
];

const MEDIUM_KEYWORDS = [
  'issue', 'problem', 'wrong', 'incorrect', 'bug', 'glitch',
  'sometimes', 'occasionally', 'intermittent', 'weird', 'unexpected',
  'improve', 'improvement', 'change', 'update', 'modify', 'adjust',
  'styling', 'style', 'colour', 'color', 'font', 'spacing', 'padding',
  'margin', 'text', 'wording', 'copy', 'image', 'icon', 'button',
];

const LOW_KEYWORDS = [
  'cosmetic', 'minor', 'small', 'tiny', 'tweak', 'preference',
  'nice to have', 'would be nice', 'when possible', 'no rush',
  'suggestion', 'idea', 'feature request', 'enhancement', 'addition',
  'logo', 'favicon', 'placeholder', 'dummy', 'test content',
];

const RULES: ScoringRule[] = [
  { keywords: CRITICAL_KEYWORDS, points: 10, priority: 'critical' },
  { keywords: HIGH_KEYWORDS, points: 5, priority: 'high' },
  { keywords: MEDIUM_KEYWORDS, points: 2, priority: 'medium' },
  { keywords: LOW_KEYWORDS, points: 1, priority: 'low' },
];

export function suggestPriority(title: string, description: string): TicketPriority {
  const text = `${title} ${description}`.toLowerCase();

  let criticalScore = 0;
  let highScore = 0;
  let mediumScore = 0;
  let lowScore = 0;

  for (const rule of RULES) {
    for (const keyword of rule.keywords) {
      if (text.includes(keyword)) {
        switch (rule.priority) {
          case 'critical': criticalScore += rule.points; break;
          case 'high': highScore += rule.points; break;
          case 'medium': mediumScore += rule.points; break;
          case 'low': lowScore += rule.points; break;
        }
      }
    }
  }

  if (criticalScore >= 10) return 'critical';
  if (criticalScore > 0 || highScore >= 10) return 'high';
  if (highScore > 0 || mediumScore >= 6) return 'medium';
  if (mediumScore > 0 || lowScore > 0) return 'low';

  return 'medium';
}

export function suggestClassification(title: string, description: string): 'critical_issue' | 'enhancement' {
  const text = `${title} ${description}`.toLowerCase();
  const criticalHits = CRITICAL_KEYWORDS.filter(kw => text.includes(kw)).length;
  const highHits = HIGH_KEYWORDS.filter(kw => text.includes(kw)).length;
  const enhancementHits = [...LOW_KEYWORDS, 'enhancement', 'feature', 'new', 'add', 'request'].filter(kw => text.includes(kw)).length;

  if (criticalHits > 0 || highHits > enhancementHits) return 'critical_issue';
  return 'enhancement';
}
