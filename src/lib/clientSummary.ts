import { displayStatus, invoiceTotalCents, type DisplayStatus } from './invoices'
import { isFullyCredited, receivables } from './payments'
import { quoteTotalCents } from './quotes'
import type { Invoice, InvoiceLine, Payment, PaymentMethod, Quote, QuoteLine, QuoteStatus } from './types'

export interface ClientData {
  quotes: Quote[]
  quoteLines: QuoteLine[]
  invoices: Invoice[]
  invoiceLines: InvoiceLine[]
  payments: Payment[]
}

export type HistoryEntry =
  | { type: 'quote'; id: string; date: string; number: string | null; title: string; amountCents: number; status: QuoteStatus }
  | { type: 'invoice'; id: string; date: string; number: string | null; title: string; amountCents: number; status: DisplayStatus; kind: Invoice['kind'] }
  | { type: 'payment'; id: string; date: string; invoiceId: string; invoiceNumber: string | null; amountCents: number; method: PaymentMethod }

export interface ClientSummary {
  /** Encaissé de ce client, depuis toujours. */
  collectedCents: number
  /** Encaissé cette année. */
  collectedYearCents: number
  /** Facturé (factures émises moins avoirs émis). */
  invoicedCents: number
  /** Reste à encaisser sur les factures émises. */
  dueCents: number
  /** Dont échu (date d'échéance passée). */
  lateCents: number
  /** Devis envoyés en attente de réponse. */
  pendingQuotesCents: number
  /** Date de la dernière chose qui s'est passée (devis, facture ou paiement), ou null. */
  lastActivity: string | null
  /** Tout l'historique, le plus récent d'abord. */
  history: HistoryEntry[]
}

export function clientSummary(clientId: string, data: ClientData, today: string): ClientSummary {
  const quotes = data.quotes.filter((q) => q.client_id === clientId)
  const invoices = data.invoices.filter((i) => i.client_id === clientId)
  const invoiceIds = new Set(invoices.map((i) => i.id))
  const payments = data.payments.filter((p) => invoiceIds.has(p.invoice_id))
  const totalOf = (id: string) => invoiceTotalCents(data.invoiceLines.filter((l) => l.invoice_id === id))

  const due = receivables(invoices, data.invoiceLines, payments, today)
  const year = `${today.slice(0, 4)}-`

  const history: HistoryEntry[] = [
    ...quotes.map((q): HistoryEntry => ({
      type: 'quote', id: q.id, date: q.number ? q.issue_date : q.created_at.slice(0, 10), number: q.number, title: q.title,
      amountCents: quoteTotalCents(data.quoteLines.filter((l) => l.quote_id === q.id)), status: q.status,
    })),
    ...invoices.map((i): HistoryEntry => ({
      type: 'invoice', id: i.id, date: i.number ? i.issue_date : i.created_at.slice(0, 10), number: i.number, title: i.title,
      amountCents: totalOf(i.id), kind: i.kind,
      status: displayStatus(i, today, isFullyCredited(i, data.invoices, data.invoiceLines)),
    })),
    ...payments.map((p): HistoryEntry => ({
      type: 'payment', id: p.id, date: p.paid_on, invoiceId: p.invoice_id,
      invoiceNumber: invoices.find((i) => i.id === p.invoice_id)?.number ?? null, amountCents: p.amount_cents, method: p.method,
    })),
  ].sort((a, b) => b.date.localeCompare(a.date))

  return {
    collectedCents: payments.reduce((s, p) => s + p.amount_cents, 0),
    collectedYearCents: payments.filter((p) => p.paid_on.startsWith(year)).reduce((s, p) => s + p.amount_cents, 0),
    invoicedCents: invoices.filter((i) => i.number).reduce((s, i) => s + totalOf(i.id), 0),
    dueCents: due.reduce((s, r) => s + r.remaining, 0),
    lateCents: due.filter((r) => r.daysLate > 0).reduce((s, r) => s + r.remaining, 0),
    pendingQuotesCents: quotes.filter((q) => q.status === 'sent').reduce((s, q) => s + quoteTotalCents(data.quoteLines.filter((l) => l.quote_id === q.id)), 0),
    lastActivity: history[0]?.date ?? null,
    history,
  }
}
