import type { ContributionPlan } from './contributions'
import { billedDepositsCents, invoiceTotalCents } from './invoices'
import { daysBetween, receivables } from './payments'
import { quoteTotalCents } from './quotes'
import type { Invoice, InvoiceLine, Payment, Quote, QuoteLine } from './types'

/** Ce que Victor a à faire côté entreprise, calculé à partir de ses devis, factures et paiements. */
export type TodoKind = 'late_invoice' | 'declaration' | 'quote_to_bill' | 'draft_invoice' | 'quote_waiting'

export interface TodoItem {
  kind: TodoKind
  /** Devis ou facture concerné (absent pour la déclaration). */
  id: string | null
  clientId: string | null
  /** Montant concerné en centimes (reste dû, reste à facturer, total du brouillon…). */
  amountCents: number
  /** Jours : retard de paiement, jours sans réponse, ou jours restants avant la déclaration. */
  days: number
  /** Pour « quote_to_bill » : la prochaine facture à préparer. */
  next?: 'deposit' | 'final'
  /** Pour « late_invoice » : assez de retard pour envoyer une relance. */
  chase?: boolean
  /** Plus petit = plus urgent. */
  rank: number
}

export interface TodoInput {
  quotes: Quote[]
  quoteLines: QuoteLine[]
  invoices: Invoice[]
  invoiceLines: InvoiceLine[]
  payments: Payment[]
  plan: ContributionPlan
  today: string
  /** Relance à partir de N jours après l'échéance. */
  reminderAfterDays: number
  /** Un devis envoyé est « sans réponse » à partir de N jours. */
  quoteFollowUpDays?: number
}

/** Reste à facturer sur un devis : son total moins les acomptes et soldes déjà émis (avoirs déduits). */
export function remainingToBillCents(quote: Quote, quoteLines: QuoteLine[], invoices: Invoice[], lines: InvoiceLine[]): number {
  const total = quoteTotalCents(quoteLines.filter((l) => l.quote_id === quote.id))
  const finals = invoices.filter((i) => i.quote_id === quote.id && i.kind === 'final' && i.number)
  const totalOf = (id: string) => invoiceTotalCents(lines.filter((l) => l.invoice_id === id))
  let billed = billedDepositsCents(quote.id, invoices, lines)
  for (const f of finals) {
    billed += totalOf(f.id)
    for (const c of invoices.filter((i) => i.kind === 'credit' && i.number && i.related_invoice_id === f.id)) billed += totalOf(c.id)
  }
  return Math.max(0, total - billed)
}

export function businessTodos(input: TodoInput): TodoItem[] {
  const { quotes, quoteLines, invoices, invoiceLines, payments, plan, today, reminderAfterDays } = input
  const followUp = input.quoteFollowUpDays ?? 7
  const items: TodoItem[] = []

  // Factures échues et pas (entièrement) payées.
  for (const r of receivables(invoices, invoiceLines, payments, today)) {
    if (r.daysLate <= 0) continue
    items.push({
      kind: 'late_invoice', id: r.invoice.id, clientId: r.invoice.client_id, amountCents: r.remaining, days: r.daysLate,
      chase: r.daysLate >= reminderAfterDays, rank: 100 - Math.min(r.daysLate, 99),
    })
  }

  // Déclaration URSSAF de la période terminée, tant que la date limite n'est pas passée.
  if (plan.toDeclare && plan.daysLeft !== null) {
    items.push({
      kind: 'declaration', id: null, clientId: null, amountCents: plan.toDeclare.collectedCents, days: plan.daysLeft,
      rank: plan.daysLeft <= 7 ? 150 : 450,
    })
  }

  // Devis acceptés dont il reste quelque chose à facturer (sauf si un brouillon est déjà en cours).
  for (const q of quotes) {
    if (q.status !== 'accepted') continue
    const linked = invoices.filter((i) => i.quote_id === q.id && (i.kind === 'deposit' || i.kind === 'final'))
    if (linked.some((i) => !i.number)) continue
    if (linked.some((i) => i.kind === 'final')) continue
    const remaining = remainingToBillCents(q, quoteLines, invoices, invoiceLines)
    if (remaining <= 0) continue
    const hasDeposit = linked.some((i) => i.kind === 'deposit')
    items.push({
      kind: 'quote_to_bill', id: q.id, clientId: q.client_id, amountCents: remaining, days: 0,
      next: !hasDeposit && q.deposit_percent > 0 ? 'deposit' : 'final', rank: 200,
    })
  }

  // Brouillons de factures à émettre.
  for (const i of invoices) {
    if (i.number) continue
    items.push({
      kind: 'draft_invoice', id: i.id, clientId: i.client_id,
      amountCents: invoiceTotalCents(invoiceLines.filter((l) => l.invoice_id === i.id)),
      days: daysBetween(i.created_at.slice(0, 10), today), rank: 300,
    })
  }

  // Devis envoyés sans réponse depuis un moment.
  for (const q of quotes) {
    if (q.status !== 'sent') continue
    const days = daysBetween(q.issue_date, today)
    if (days < followUp) continue
    items.push({
      kind: 'quote_waiting', id: q.id, clientId: q.client_id,
      amountCents: quoteTotalCents(quoteLines.filter((l) => l.quote_id === q.id)), days, rank: 400,
    })
  }

  return items.sort((a, b) => a.rank - b.rank || b.amountCents - a.amountCents)
}

/** Les deux lignes de texte d'une chose à faire (titre et détail), identiques sur l'Accueil et la Vue d'ensemble. */
export function todoText(
  t: TodoItem,
  ctx: { client: string; number: string; draftTitle?: string; declare?: { label: string; deadline: string } | null; formatEuros: (c: number) => string; formatDate: (iso: string) => string },
): { title: string; detail: string; urgent: boolean } {
  const urgent = (t.kind === 'late_invoice' && !!t.chase) || (t.kind === 'declaration' && t.days <= 7)
  switch (t.kind) {
    case 'late_invoice':
      return { urgent, title: `Facture ${ctx.number} impayée`, detail: `${ctx.client}, en retard de ${t.days} j` }
    case 'declaration':
      return { urgent, title: `Déclarer ${ctx.declare?.label ?? ''} à l'URSSAF`, detail: `Avant le ${ctx.formatDate(ctx.declare?.deadline ?? '')}, dans ${t.days} j` }
    case 'quote_to_bill':
      return { urgent, title: `Devis ${ctx.number} accepté, à facturer`, detail: `${ctx.client}, reste ${ctx.formatEuros(t.amountCents)} à facturer` }
    case 'draft_invoice':
      return { urgent, title: 'Brouillon de facture à émettre', detail: [ctx.client, ctx.draftTitle].filter(Boolean).join(', ') }
    case 'quote_waiting':
      return { urgent, title: `Devis ${ctx.number} sans réponse`, detail: `${ctx.client}, envoyé il y a ${t.days} j` }
  }
}
