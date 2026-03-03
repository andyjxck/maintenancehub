import {
  Document,
  Page,
  Text,
  View,
  Image,
  StyleSheet,
} from '@react-pdf/renderer';
import type { Invoice } from '../types';

const BRAND = '#6366f1';
const BRAND_LIGHT = '#eef2ff';
const TEXT_DARK = '#0f172a';
const TEXT_MID = '#475569';
const TEXT_LIGHT = '#94a3b8';
const BORDER = '#e2e8f0';
const BG_ROW = '#f8fafc';

const s = StyleSheet.create({
  page: {
    fontFamily: 'Helvetica',
    fontSize: 9,
    color: TEXT_DARK,
    backgroundColor: '#ffffff',
    paddingTop: 0,
    paddingBottom: 60,
    paddingHorizontal: 0,
  },

  // ── Header band ──────────────────────────────────────
  headerBand: {
    backgroundColor: BRAND,
    paddingHorizontal: 40,
    paddingTop: 28,
    paddingBottom: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  logoBox: {
    width: 120,
    height: 40,
  },
  logoPlaceholder: {
    width: 120,
    height: 40,
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoPlaceholderText: {
    color: '#ffffff',
    fontWeight: 700,
    fontSize: 13,
    letterSpacing: 0.5,
  },
  logoSubText: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 7,
    marginTop: 2,
    letterSpacing: 1,
  },
  headerRight: {
    alignItems: 'flex-end',
  },
  headerLabel: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 8,
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  invoiceNumber: {
    color: '#ffffff',
    fontSize: 22,
    fontWeight: 700,
  },
  invoiceStatus: {
    marginTop: 6,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  invoiceStatusText: {
    color: '#ffffff',
    fontSize: 7,
    fontWeight: 600,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },

  // ── Body ─────────────────────────────────────────────
  body: {
    paddingHorizontal: 40,
    paddingTop: 28,
  },

  // ── Meta row ─────────────────────────────────────────
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 28,
  },
  metaBlock: {
    flex: 1,
  },
  metaBlockRight: {
    flex: 1,
    alignItems: 'flex-end',
  },
  metaLabel: {
    fontSize: 7,
    color: TEXT_LIGHT,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    marginBottom: 5,
  },
  metaValue: {
    fontSize: 10,
    fontWeight: 600,
    color: TEXT_DARK,
    marginBottom: 2,
  },
  metaSub: {
    fontSize: 8,
    color: TEXT_MID,
    marginBottom: 1,
  },

  // ── Divider ───────────────────────────────────────────
  divider: {
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
    marginBottom: 20,
  },

  // ── Description ───────────────────────────────────────
  sectionLabel: {
    fontSize: 7,
    color: TEXT_LIGHT,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  descriptionText: {
    fontSize: 9,
    color: TEXT_MID,
    lineHeight: 1.6,
    marginBottom: 20,
  },

  // ── Line items table ──────────────────────────────────
  table: {
    marginBottom: 24,
  },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: BRAND,
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 2,
  },
  tableHeaderText: {
    color: '#ffffff',
    fontSize: 7,
    fontWeight: 600,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  tableRow: {
    flexDirection: 'row',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 4,
    marginBottom: 1,
  },
  tableRowAlt: {
    backgroundColor: BG_ROW,
  },
  colDesc: { flex: 5 },
  colQty: { flex: 1, textAlign: 'center' },
  colUnit: { flex: 1.5, textAlign: 'right' },
  colTotal: { flex: 1.5, textAlign: 'right' },
  cellText: {
    fontSize: 8.5,
    color: TEXT_DARK,
  },
  cellTextMid: {
    fontSize: 8.5,
    color: TEXT_MID,
  },
  cellTextRight: {
    fontSize: 8.5,
    color: TEXT_DARK,
    textAlign: 'right',
  },
  cellTextCredit: {
    fontSize: 8.5,
    color: '#16a34a',
    textAlign: 'right',
    fontWeight: 600,
  },

  // ── Totals ────────────────────────────────────────────
  totalsBox: {
    alignSelf: 'flex-end',
    width: 220,
    marginBottom: 28,
  },
  totalsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 5,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
  },
  totalsRowFinal: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: BRAND_LIGHT,
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 10,
    marginTop: 4,
  },
  totalsLabel: {
    fontSize: 8.5,
    color: TEXT_MID,
  },
  totalsValue: {
    fontSize: 8.5,
    color: TEXT_DARK,
    fontWeight: 600,
  },
  totalsFinalLabel: {
    fontSize: 11,
    color: BRAND,
    fontWeight: 700,
  },
  totalsFinalValue: {
    fontSize: 11,
    color: BRAND,
    fontWeight: 700,
  },

  // ── Notes ─────────────────────────────────────────────
  notesBox: {
    backgroundColor: BG_ROW,
    borderRadius: 6,
    padding: 12,
    marginBottom: 24,
    borderLeftWidth: 3,
    borderLeftColor: BRAND,
  },
  notesText: {
    fontSize: 8.5,
    color: TEXT_MID,
    lineHeight: 1.5,
  },

  // ── Payment box ───────────────────────────────────────
  paymentBox: {
    backgroundColor: BRAND_LIGHT,
    borderRadius: 8,
    padding: 16,
    marginBottom: 28,
  },
  paymentTitle: {
    fontSize: 9,
    fontWeight: 700,
    color: BRAND,
    marginBottom: 8,
  },
  paymentGrid: {
    flexDirection: 'row',
    gap: 20,
  },
  paymentItem: {
    flex: 1,
  },
  paymentLabel: {
    fontSize: 7,
    color: TEXT_LIGHT,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    marginBottom: 3,
  },
  paymentValue: {
    fontSize: 9,
    color: TEXT_DARK,
    fontWeight: 600,
  },

  // ── Footer band ───────────────────────────────────────
  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: TEXT_DARK,
    paddingHorizontal: 40,
    paddingVertical: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  footerLeft: {
    flex: 1,
  },
  footerText: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 7,
    marginBottom: 2,
  },
  footerBrand: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: 8,
    fontWeight: 600,
  },
  footerRight: {
    alignItems: 'flex-end',
  },
  footerPageText: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 7,
  },
});

function fmt(n: number) {
  return new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' }).format(n);
}

function fmtDate(d: Date) {
  return new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'long', year: 'numeric' }).format(d);
}

interface Props {
  invoice: Invoice;
  clientEmail?: string;
  clientPhone?: string;
  ticketRef?: string;
}

export function InvoicePDF({ invoice, clientEmail, clientPhone, ticketRef }: Props) {
  const isPaid = invoice.status === 'paid';
  const invoiceNumber = `INV-${invoice.id.slice(0, 8).toUpperCase()}`;

  const logoSrc = '/assets/images/logo.png';

  return (
    <Document
      title={`Invoice ${invoiceNumber} — AndySocial Apps`}
      author="AndySocial Apps"
      subject={invoice.title}
    >
      <Page size="A4" style={s.page}>

        {/* ── Header band ──────────────────────────────── */}
        <View style={s.headerBand} fixed>
          {/* Logo */}
          <View style={s.logoBox}>
            <Image
              src={logoSrc}
              style={{ width: 120, height: 40, objectFit: 'contain' }}
            />
          </View>

          {/* Invoice number + status */}
          <View style={s.headerRight}>
            <Text style={s.headerLabel}>Invoice</Text>
            <Text style={s.invoiceNumber}>{invoiceNumber}</Text>
            <View style={s.invoiceStatus}>
              <Text style={s.invoiceStatusText}>{isPaid ? 'Paid' : 'Payment Due'}</Text>
            </View>
          </View>
        </View>

        {/* ── Body ─────────────────────────────────────── */}
        <View style={s.body}>

          {/* ── Meta row ─────────────────────────────────── */}
          <View style={s.metaRow}>
            {/* Bill to */}
            <View style={s.metaBlock}>
              <Text style={s.metaLabel}>Bill To</Text>
              <Text style={s.metaValue}>{invoice.clientName}</Text>
              {clientEmail && <Text style={s.metaSub}>{clientEmail}</Text>}
              {clientPhone && <Text style={s.metaSub}>{clientPhone}</Text>}
            </View>

            {/* From */}
            <View style={s.metaBlock}>
              <Text style={s.metaLabel}>From</Text>
              <Text style={s.metaValue}>AndySocial Apps</Text>
              <Text style={s.metaSub}>hello@andysocialapps.com</Text>
            </View>

            {/* Dates */}
            <View style={s.metaBlockRight}>
              <View style={{ marginBottom: 10 }}>
                <Text style={s.metaLabel}>Issue Date</Text>
                <Text style={s.metaValue}>{fmtDate(invoice.createdAt)}</Text>
              </View>
              <View style={{ marginBottom: 10 }}>
                <Text style={s.metaLabel}>Due Date</Text>
                <Text style={[s.metaValue, !isPaid ? { color: '#dc2626' } : {}]}>
                  {fmtDate(invoice.dueDate)}
                </Text>
              </View>
              {ticketRef && (
                <View>
                  <Text style={s.metaLabel}>Reference</Text>
                  <Text style={s.metaValue}>{ticketRef.slice(0, 10).toUpperCase()}</Text>
                </View>
              )}
            </View>
          </View>

          <View style={s.divider} />

          {/* Description */}
          {invoice.description && (
            <>
              <Text style={s.sectionLabel}>Job Summary</Text>
              <Text style={s.descriptionText}>{invoice.description}</Text>
            </>
          )}

          {/* ── Line items ──────────────────────────────── */}
          <View style={s.table}>
            {/* Header */}
            <View style={s.tableHeader}>
              <Text style={[s.tableHeaderText, s.colDesc]}>Description</Text>
              <Text style={[s.tableHeaderText, s.colQty]}>Qty</Text>
              <Text style={[s.tableHeaderText, s.colUnit]}>Unit</Text>
              <Text style={[s.tableHeaderText, s.colTotal]}>Total</Text>
            </View>

            {/* Rows */}
            {invoice.lineItems.map((item, i) => (
              <View key={i} style={[s.tableRow, i % 2 === 1 ? s.tableRowAlt : {}]}>
                <Text style={[item.unitPrice < 0 ? s.cellTextMid : s.cellText, s.colDesc]}>{item.description}</Text>
                <Text style={[s.cellText, s.colQty, { textAlign: 'center' }]}>{item.quantity}</Text>
                <Text style={[
                  item.unitPrice < 0 ? s.cellTextCredit : s.cellTextRight,
                  s.colUnit,
                ]}>
                  {item.unitPrice === 0 ? '—' : fmt(item.unitPrice)}
                </Text>
                <Text style={[
                  item.total < 0 ? s.cellTextCredit : s.cellTextRight,
                  s.colTotal,
                ]}>
                  {item.total === 0 ? '—' : fmt(item.total)}
                </Text>
              </View>
            ))}
          </View>

          {/* ── Totals ──────────────────────────────────── */}
          <View style={s.totalsBox}>
            {invoice.grossAmount !== undefined && invoice.grossAmount !== invoice.amount && (
              <View style={s.totalsRow}>
                <Text style={s.totalsLabel}>Subtotal</Text>
                <Text style={s.totalsValue}>{fmt(invoice.grossAmount)}</Text>
              </View>
            )}
            {invoice.creditApplied !== undefined && invoice.creditApplied > 0 && (
              <View style={s.totalsRow}>
                <Text style={[s.totalsLabel, { color: '#16a34a' }]}>Credit Applied</Text>
                <Text style={[s.totalsValue, { color: '#16a34a' }]}>−{fmt(invoice.creditApplied)}</Text>
              </View>
            )}
            <View style={s.totalsRowFinal}>
              <Text style={s.totalsFinalLabel}>{isPaid ? 'Amount Paid' : 'Amount Due'}</Text>
              <Text style={s.totalsFinalValue}>{fmt(invoice.amount)}</Text>
            </View>
          </View>

          {/* ── Notes ───────────────────────────────────── */}
          {invoice.notes && (
            <View style={s.notesBox}>
              <Text style={[s.sectionLabel, { marginBottom: 4 }]}>Notes</Text>
              <Text style={s.notesText}>{invoice.notes}</Text>
            </View>
          )}

          {/* ── Payment instructions ─────────────────────── */}
          {!isPaid && (
            <View style={s.paymentBox}>
              <Text style={s.paymentTitle}>Payment Instructions</Text>
              <View style={s.paymentGrid}>
                <View style={s.paymentItem}>
                  <Text style={s.paymentLabel}>Payment Method</Text>
                  <Text style={s.paymentValue}>Bank Transfer / Card</Text>
                </View>
                <View style={s.paymentItem}>
                  <Text style={s.paymentLabel}>Reference</Text>
                  <Text style={s.paymentValue}>{invoiceNumber}</Text>
                </View>
                <View style={s.paymentItem}>
                  <Text style={s.paymentLabel}>Due By</Text>
                  <Text style={[s.paymentValue, { color: '#dc2626' }]}>{fmtDate(invoice.dueDate)}</Text>
                </View>
              </View>
            </View>
          )}

        </View>

        {/* ── Footer band ──────────────────────────────── */}
        <View style={s.footer} fixed>
          <View style={s.footerLeft}>
            <Text style={s.footerBrand}>AndySocial Apps</Text>
            <Text style={s.footerText}>hello@andysocialapps.com</Text>
            <Text style={s.footerText}>All work carried out under agreed terms of service.</Text>
          </View>
          <View style={s.footerRight}>
            <Text style={s.footerPageText}>{invoiceNumber}</Text>
            <Text
              style={s.footerPageText}
              render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`}
              fixed
            />
          </View>
        </View>

      </Page>
    </Document>
  );
}
