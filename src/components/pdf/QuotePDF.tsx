import { Document, Page, Text, View, StyleSheet, Font } from '@react-pdf/renderer';
import type { Quote } from '../../types';
import { format } from 'date-fns';

Font.register({
  family: 'Inter',
  fonts: [
    { src: 'https://fonts.gstatic.com/s/inter/v13/UcCO3FwrK3iLTeHuS_fvQtMwCp50KnMw2boKoduKmMEVuLyfAZ9hiA.woff2', fontWeight: 400 },
    { src: 'https://fonts.gstatic.com/s/inter/v13/UcCO3FwrK3iLTeHuS_fvQtMwCp50KnMw2boKoduKmMEVuGKYAZ9hiA.woff2', fontWeight: 600 },
    { src: 'https://fonts.gstatic.com/s/inter/v13/UcCO3FwrK3iLTeHuS_fvQtMwCp50KnMw2boKoduKmMEVuFuYAZ9hiA.woff2', fontWeight: 700 },
  ],
});

const styles = StyleSheet.create({
  page: {
    fontFamily: 'Inter',
    backgroundColor: '#ffffff',
    paddingTop: 48,
    paddingBottom: 60,
    paddingHorizontal: 48,
    fontSize: 10,
    color: '#1a1a2e',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 36,
    paddingBottom: 24,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  brandName: {
    fontSize: 22,
    fontWeight: 700,
    color: '#7c3aed',
    letterSpacing: -0.5,
  },
  brandSubtitle: {
    fontSize: 8,
    color: '#9ca3af',
    marginTop: 2,
    letterSpacing: 0.5,
  },
  docLabel: {
    fontSize: 9,
    fontWeight: 600,
    color: '#7c3aed',
    textTransform: 'uppercase',
    letterSpacing: 1.5,
    textAlign: 'right',
  },
  docNumber: {
    fontSize: 18,
    fontWeight: 700,
    color: '#111827',
    textAlign: 'right',
    marginTop: 2,
  },
  docDate: {
    fontSize: 9,
    color: '#6b7280',
    textAlign: 'right',
    marginTop: 3,
  },
  metaRow: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 28,
  },
  metaBox: {
    flex: 1,
    backgroundColor: '#f9fafb',
    borderRadius: 6,
    padding: 14,
  },
  metaLabel: {
    fontSize: 7.5,
    fontWeight: 600,
    color: '#9ca3af',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 4,
  },
  metaValue: {
    fontSize: 10,
    fontWeight: 600,
    color: '#111827',
  },
  metaValueSub: {
    fontSize: 9,
    color: '#6b7280',
    marginTop: 2,
  },
  sectionTitle: {
    fontSize: 8,
    fontWeight: 600,
    color: '#9ca3af',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 8,
  },
  descriptionBox: {
    backgroundColor: '#f9fafb',
    borderRadius: 6,
    padding: 14,
    marginBottom: 20,
  },
  descriptionText: {
    fontSize: 10,
    color: '#374151',
    lineHeight: 1.6,
  },
  maxValueBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#7c3aed',
    borderRadius: 8,
    padding: 16,
    marginBottom: 20,
  },
  maxValueLeft: {
    flex: 1,
  },
  maxValueLabel: {
    fontSize: 9,
    fontWeight: 600,
    color: 'rgba(255,255,255,0.7)',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  maxValueNote: {
    fontSize: 8,
    color: 'rgba(255,255,255,0.5)',
    marginTop: 3,
    lineHeight: 1.5,
  },
  maxValueAmount: {
    fontSize: 28,
    fontWeight: 700,
    color: '#ffffff',
  },
  hoursBox: {
    backgroundColor: '#f3f0ff',
    borderRadius: 6,
    padding: 12,
    marginBottom: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  hoursText: {
    fontSize: 10,
    color: '#5b21b6',
  },
  statusBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 100,
    marginBottom: 20,
  },
  statusText: {
    fontSize: 9,
    fontWeight: 600,
    letterSpacing: 0.5,
  },
  termsBox: {
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
    paddingTop: 16,
    marginTop: 8,
  },
  termsTitle: {
    fontSize: 8,
    fontWeight: 600,
    color: '#9ca3af',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 8,
  },
  termItem: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 5,
  },
  termBullet: {
    fontSize: 9,
    color: '#7c3aed',
    marginTop: 0.5,
  },
  termText: {
    fontSize: 9,
    color: '#6b7280',
    flex: 1,
    lineHeight: 1.5,
  },
  footer: {
    position: 'absolute',
    bottom: 24,
    left: 48,
    right: 48,
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
    paddingTop: 10,
  },
  footerText: {
    fontSize: 8,
    color: '#9ca3af',
  },
});

const STATUS_COLORS: Record<string, { bg: string; text: string }> = {
  pending: { bg: '#fef3c7', text: '#92400e' },
  accepted: { bg: '#d1fae5', text: '#065f46' },
  rejected: { bg: '#fee2e2', text: '#991b1b' },
  locked: { bg: '#ede9fe', text: '#5b21b6' },
};

interface QuotePDFProps {
  quote: Quote;
  clientName: string;
  ticketTitle: string;
}

export function QuotePDF({ quote, clientName, ticketTitle }: QuotePDFProps) {
  const statusColor = STATUS_COLORS[quote.status] ?? STATUS_COLORS.pending;
  const quoteRef = `QT-${quote.id.slice(-6).toUpperCase()}`;

  return (
    <Document
      title={`Quote ${quoteRef}`}
      author="Maintaina"
      subject={quote.title}
    >
      <Page size="A4" style={styles.page}>
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.brandName}>Maintaina</Text>
            <Text style={styles.brandSubtitle}>Built on Industry Fluid principles</Text>
          </View>
          <View>
            <Text style={styles.docLabel}>Quotation</Text>
            <Text style={styles.docNumber}>{quoteRef}</Text>
            <Text style={styles.docDate}>Issued {format(quote.createdAt, 'dd MMM yyyy')}</Text>
          </View>
        </View>

        {/* Meta row */}
        <View style={styles.metaRow}>
          <View style={styles.metaBox}>
            <Text style={styles.metaLabel}>Prepared for</Text>
            <Text style={styles.metaValue}>{clientName}</Text>
          </View>
          <View style={styles.metaBox}>
            <Text style={styles.metaLabel}>Related Ticket</Text>
            <Text style={styles.metaValue}>{ticketTitle}</Text>
          </View>
          <View style={styles.metaBox}>
            <Text style={styles.metaLabel}>Status</Text>
            <Text style={styles.metaValue}>{quote.status.charAt(0).toUpperCase() + quote.status.slice(1)}</Text>
            {quote.acceptedAt && (
              <Text style={styles.metaValueSub}>Accepted {format(quote.acceptedAt, 'dd MMM yyyy')}</Text>
            )}
          </View>
        </View>

        {/* Quote title */}
        <Text style={styles.sectionTitle}>Quote Subject</Text>
        <View style={[styles.descriptionBox, { marginBottom: 12 }]}>
          <Text style={[styles.descriptionText, { fontWeight: 600 }]}>{quote.title}</Text>
        </View>

        {/* Description / scope */}
        <Text style={styles.sectionTitle}>Scope of Work</Text>
        <View style={styles.descriptionBox}>
          <Text style={styles.descriptionText}>{quote.description}</Text>
        </View>

        {/* Hours estimate */}
        {quote.maxHours && (
          <View style={styles.hoursBox}>
            <Text style={styles.hoursText}>
              Estimated effort: <Text style={{ fontWeight: 600 }}>{quote.maxHours} hour{quote.maxHours !== 1 ? 's' : ''}</Text>
            </Text>
          </View>
        )}

        {/* Max value */}
        <View style={styles.maxValueBox}>
          <View style={styles.maxValueLeft}>
            <Text style={styles.maxValueLabel}>Maximum Charge</Text>
            <Text style={styles.maxValueNote}>
              This is the absolute maximum you will be charged.{'\n'}Final cost may be lower — never higher.
            </Text>
          </View>
          <Text style={styles.maxValueAmount}>£{quote.maxValue.toFixed(2)}</Text>
        </View>

        {/* Status badge */}
        <View style={[styles.statusBadge, { backgroundColor: statusColor.bg }]}>
          <Text style={[styles.statusText, { color: statusColor.text }]}>
            {quote.status === 'pending' ? 'AWAITING YOUR RESPONSE'
              : quote.status === 'accepted' ? 'ACCEPTED'
              : quote.status === 'rejected' ? 'DECLINED'
              : 'LOCKED'}
          </Text>
        </View>

        {/* Terms */}
        <View style={styles.termsBox}>
          <Text style={styles.termsTitle}>Important Terms</Text>
          {[
            'The maximum charge shown above is legally binding and cannot be increased once this quote is issued.',
            'Work will only begin after you accept this quote.',
            'Final invoice will reflect actual time spent — you may be charged less than the quoted maximum.',
            'This quote is valid for 30 days from the issue date.',
          ].map((term, i) => (
            <View key={i} style={styles.termItem}>
              <Text style={styles.termBullet}>•</Text>
              <Text style={styles.termText}>{term}</Text>
            </View>
          ))}
        </View>

        {/* Footer */}
        <View style={styles.footer} fixed>
          <Text style={styles.footerText}>Maintaina — maintaina.co.uk</Text>
          <Text style={styles.footerText}>{quoteRef} · Generated {format(new Date(), 'dd MMM yyyy')}</Text>
        </View>
      </Page>
    </Document>
  );
}
