// L'écran « Devis et factures » : une seule liste où chaque devis porte ses factures (acompte, solde, avoirs).

import { invoiceTotalCents } from './invoices'
import { receivables, remainingCents } from './payments'
import { quoteTotalCents } from './quotes'
import { remainingToBillCents } from './todo'
import type { Invoice, InvoiceLine, Payment, Quote, QuoteLine } from './types'

export type DocPill = 'all' | 'quotes' | 'invoices' | 'drafts' | 'unpaid'

export const PILL_LABELS: Record<DocPill, string> = {
  all: 'Tout', quotes: 'Devis', invoices: 'Factures', drafts: 'Brouillons', unpaid: 'Impayées',
}

/** Où en est un devis, du brouillon jusqu'au paiement complet. */
export type QuoteStage = 'draft' | 'sent' | 'refused' | 'to_bill' | 'partly_billed' | 'awaiting_payment' | 'paid'

export const STAGE_LABELS: Record<QuoteStage, string> = {
  draft: 'Brouillon',
  sent: 'Envoyé, en attente de réponse',
  refused: 'Refusé',
  to_bill: 'Accepté, à facturer',
  partly_billed: 'Acompte facturé, solde à facturer',
  awaiting_payment: 'Facturé, en attente du paiement',
  paid: 'Payé',
}

export interface QuoteProgress {
  stage: QuoteStage
  totalCents: number
  /** Facturé sur ce devis (acomptes et soldes émis, avoirs déduits). */
  billedCents: number
  /** Encaissé sur les factures de ce devis. */
  paidCents: number
  /** Reste à encaisser sur les factures émises de ce devis. */
  dueCents: number
}

export interface DocData {
  quotes: Quote[]
  quoteLines: QuoteLine[]
  invoices: Invoice[]
  invoiceLines: InvoiceLine[]
  payments: Payment[]
}

export function quoteProgress(quote: Quote, data: DocData): QuoteProgress {
  const totalCents = quoteTotalCents(data.quoteLines.filter((l) => l.quote_id === quote.id))
  const billedCents = totalCents - remainingToBillCents(quote, data.quoteLines, data.invoices, data.invoiceLines)
  const linked = data.invoices.filter((i) => i.quote_id === quote.id && i.number && i.kind !== 'credit')
  const ids = new Set(linked.map((i) => i.id))
  const paidCents = data.payments.filter((p) => ids.has(p.invoice_id)).reduce((s, p) => s + p.amount_cents, 0)
  const dueCents = linked.reduce((s, i) => s + remainingCents(i, data.invoices, data.invoiceLines, data.payments), 0)
  let stage: QuoteStage
  if (quote.status === 'draft') stage = 'draft'
  else if (quote.status === 'sent') stage = 'sent'
  else if (quote.status === 'refused') stage = 'refused'
  else if (billedCents <= 0) stage = 'to_bill'
  else if (billedCents < totalCents) stage = 'partly_billed'
  else stage = dueCents > 0 ? 'awaiting_payment' : 'paid'
  return { stage, totalCents, billedCents, paidCents, dueCents }
}

export type DocRow =
  | { type: 'quote'; quote: Quote; children: Invoice[]; date: string }
  | { type: 'invoice'; invoice: Invoice; date: string; dueCents: number; daysLate: number }

/** La date qui sert à trier : date d'émission, ou de création pour un brouillon (il n'a pas encore de date). */
const docDate = (d: Pick<Quote | Invoice, 'number' | 'issue_date' | 'created_at'>) => (d.number ? d.issue_date : d.created_at.slice(0, 10))

export function docRows(pill: DocPill, data: DocData, today: string): DocRow[] {
  const due = new Map(receivables(data.invoices, data.invoiceLines, data.payments, today).map((r) => [r.invoice.id, r]))
  const invoiceRow = (invoice: Invoice): DocRow => ({
    type: 'invoice', invoice, date: docDate(invoice), dueCents: due.get(invoice.id)?.remaining ?? 0, daysLate: due.get(invoice.id)?.daysLate ?? 0,
  })
  const quoteIds = new Set(data.quotes.map((q) => q.id))
  const childrenOf = (q: Quote) => data.invoices.filter((i) => i.quote_id === q.id).sort((a, b) => docDate(a).localeCompare(docDate(b)))
  const quoteRow = (quote: Quote, withChildren = true): DocRow => {
    const children = withChildren ? childrenOf(quote) : []
    const date = [docDate(quote), ...children.map(docDate)].sort().at(-1)!
    return { type: 'quote', quote, children, date }
  }
  const byDateDesc = (a: DocRow, b: DocRow) => b.date.localeCompare(a.date)

  switch (pill) {
    case 'all':
      return [
        ...data.quotes.map((q) => quoteRow(q)),
        ...data.invoices.filter((i) => !i.quote_id || !quoteIds.has(i.quote_id)).map(invoiceRow),
      ].sort(byDateDesc)
    case 'quotes':
      return data.quotes.map((q) => quoteRow(q)).sort(byDateDesc)
    case 'invoices':
      return data.invoices.map(invoiceRow).sort(byDateDesc)
    case 'drafts':
      return [...data.quotes.filter((q) => !q.number).map((q) => quoteRow(q, false)), ...data.invoices.filter((i) => !i.number).map(invoiceRow)].sort(byDateDesc)
    case 'unpaid':
      return [...due.values()].map((r) => invoiceRow(r.invoice))
  }
}

/** Combien d'éléments sous chaque pastille. */
export function pillCounts(data: DocData, today: string): Record<DocPill, number> {
  return {
    all: data.quotes.length + data.invoices.length,
    quotes: data.quotes.length,
    invoices: data.invoices.length,
    drafts: data.quotes.filter((q) => !q.number).length + data.invoices.filter((i) => !i.number).length,
    unpaid: receivables(data.invoices, data.invoiceLines, data.payments, today).length,
  }
}

export const invoiceTotal = (id: string, lines: InvoiceLine[]) => invoiceTotalCents(lines.filter((l) => l.invoice_id === id))
