import { describe, expect, it } from 'vitest'
import { defaultCompany } from './company'
import type { ContributionPlan } from './contributions'
import { creditFromInvoice, depositFromQuote, finalFromQuote, newInvoiceLine, newStandardInvoice } from './invoices'
import { newPayment } from './payments'
import { newLine, newQuote } from './quotes'
import { businessTodos, remainingToBillCents, todoText } from './todo'
import type { Invoice, InvoiceLine, Quote, QuoteLine } from './types'

const company = { ...defaultCompany(), siret: '73282932000074' }
const today = '2026-12-12'

const noPlan: ContributionPlan = {
  current: { key: 'x', label: 'décembre', start: '2026-12-01', end: '2026-12-31', deadline: '2027-01-31', collectedCents: 0, contributionCents: 0, incomeTaxCents: 0 },
  toDeclare: null,
  daysLeft: null,
  year: { collectedCents: 0, contributionCents: 0, incomeTaxCents: 0, netCents: 0 },
} as unknown as ContributionPlan

function quote(id: string, status: Quote['status'], priceCents: number, extra: Partial<Quote> = {}): { q: Quote; lines: QuoteLine[] } {
  const q = { ...newQuote(company, '2026-11-01'), id, status, number: status === 'draft' ? null : `D-2026-${id}`, issue_date: '2026-11-01', ...extra }
  const line = { ...newLine(id, 0), label: 'Logo', unit_price_cents: priceCents, quantity_milli: 1000 }
  return { q, lines: [line] }
}

function issue(inv: Invoice, number: string, issue_date = '2026-11-10', due_date = '2026-12-10'): Invoice {
  return { ...inv, number, status: 'issued', issue_date, due_date }
}

const base = { invoices: [] as Invoice[], invoiceLines: [] as InvoiceLine[], payments: [], plan: noPlan, today, reminderAfterDays: 7 }

describe('reste à facturer sur un devis', () => {
  it("déduit l'acompte émis, puis le solde, et tient compte des avoirs", () => {
    const { q, lines } = quote('001', 'accepted', 100000, { deposit_percent: 30 })
    expect(remainingToBillCents(q, lines, [], [])).toBe(100000)

    const dep = depositFromQuote(company, today, q, lines)
    const depIssued = issue({ ...dep.invoice, id: 'dep' }, 'F-2026-001')
    const depLines = dep.lines.map((l) => ({ ...l, invoice_id: 'dep' }))
    expect(remainingToBillCents(q, lines, [depIssued], depLines)).toBe(70000)

    const fin = finalFromQuote(company, today, q, lines, [depIssued], depLines)
    const finIssued = issue({ ...fin.invoice, id: 'fin' }, 'F-2026-002')
    const finLines = fin.lines.map((l) => ({ ...l, invoice_id: 'fin' }))
    expect(remainingToBillCents(q, lines, [depIssued, finIssued], [...depLines, ...finLines])).toBe(0)

    // Un avoir total sur le solde : le solde redevient à facturer.
    const cr = creditFromInvoice(company, today, finIssued, finLines)
    const crIssued = issue({ ...cr.invoice, id: 'cr' }, 'A-2026-001')
    const crLines = cr.lines.map((l) => ({ ...l, invoice_id: 'cr' }))
    expect(remainingToBillCents(q, lines, [depIssued, finIssued, crIssued], [...depLines, ...finLines, ...crLines])).toBe(70000)
  })

  it('ne compte pas les brouillons comme facturés', () => {
    const { q, lines } = quote('001', 'accepted', 50000, { deposit_percent: 0 })
    const fin = finalFromQuote(company, today, q, lines, [], [])
    expect(remainingToBillCents(q, lines, [fin.invoice], fin.lines)).toBe(50000)
  })
})

describe('liste « À faire »', () => {
  it('est vide quand tout est en ordre', () => {
    expect(businessTodos({ ...base, quotes: [], quoteLines: [] })).toEqual([])
  })

  it("propose l'acompte puis le solde d'un devis accepté", () => {
    const { q, lines } = quote('001', 'accepted', 100000, { deposit_percent: 30 })
    const first = businessTodos({ ...base, quotes: [q], quoteLines: lines })
    expect(first).toHaveLength(1)
    expect(first[0]).toMatchObject({ kind: 'quote_to_bill', id: '001', amountCents: 100000, next: 'deposit' })

    const dep = depositFromQuote(company, today, q, lines)
    const depIssued = { ...issue({ ...dep.invoice, id: 'dep' }, 'F-2026-001'), due_date: '2026-12-30' }
    const depLines = dep.lines.map((l) => ({ ...l, invoice_id: 'dep' }))
    const second = businessTodos({ ...base, quotes: [q], quoteLines: lines, invoices: [depIssued], invoiceLines: depLines })
    expect(second.find((t) => t.kind === 'quote_to_bill')).toMatchObject({ amountCents: 70000, next: 'final' })
  })

  it("n'affiche pas le devis quand un brouillon de facture est déjà en cours, mais affiche le brouillon", () => {
    const { q, lines } = quote('001', 'accepted', 100000, { deposit_percent: 30 })
    const dep = depositFromQuote(company, today, q, lines)
    const todos = businessTodos({ ...base, quotes: [q], quoteLines: lines, invoices: [{ ...dep.invoice, created_at: '2026-12-10T10:00:00Z' }], invoiceLines: dep.lines })
    expect(todos.map((t) => t.kind)).toEqual(['draft_invoice'])
    expect(todos[0]).toMatchObject({ amountCents: 30000, days: 2 })
  })

  it('signale les factures en retard et dit quand relancer', () => {
    const a = newStandardInvoice(company, today)
    const late = issue({ ...a.invoice, id: 'late' }, 'F-2026-003', '2026-10-01', '2026-11-01')
    const soon = issue({ ...a.invoice, id: 'soon' }, 'F-2026-004', '2026-11-01', '2026-12-09')
    const future = issue({ ...a.invoice, id: 'future' }, 'F-2026-005', '2026-12-01', '2026-12-31')
    const lines = ['late', 'soon', 'future'].map((id) => newInvoiceLine(id, 0, { label: 'x', unit_price_cents: 10000 }))
    const payments = [newPayment('late', '2026-11-20', 4000)]
    const todos = businessTodos({ ...base, quotes: [], quoteLines: [], invoices: [late, soon, future], invoiceLines: lines, payments })
    expect(todos.map((t) => t.id)).toEqual(['late', 'soon'])
    expect(todos[0]).toMatchObject({ amountCents: 6000, days: 41, chase: true })
    expect(todos[1]).toMatchObject({ amountCents: 10000, days: 3, chase: false })
  })

  it('relance un devis envoyé sans réponse après 7 jours seulement', () => {
    const old = quote('010', 'sent', 20000, { issue_date: '2026-11-20' })
    const recent = quote('011', 'sent', 20000, { issue_date: '2026-12-08' })
    const todos = businessTodos({ ...base, quotes: [old.q, recent.q], quoteLines: [...old.lines, ...recent.lines] })
    expect(todos).toHaveLength(1)
    expect(todos[0]).toMatchObject({ kind: 'quote_waiting', id: '010', days: 22, amountCents: 20000 })
  })

  it('met la déclaration URSSAF en tête quand la date limite approche', () => {
    const { q, lines } = quote('001', 'accepted', 100000, { deposit_percent: 0 })
    const plan = { ...noPlan, toDeclare: { ...noPlan.current, collectedCents: 123400 }, daysLeft: 5 } as ContributionPlan
    const todos = businessTodos({ ...base, quotes: [q], quoteLines: lines, plan })
    expect(todos.map((t) => t.kind)).toEqual(['declaration', 'quote_to_bill'])
    expect(todos[0]).toMatchObject({ amountCents: 123400, days: 5 })

    const relaxed = businessTodos({ ...base, quotes: [q], quoteLines: lines, plan: { ...plan, daysLeft: 20 } })
    expect(relaxed.map((t) => t.kind)).toEqual(['quote_to_bill', 'declaration'])
  })
})

describe('todoText', () => {
  const ctx = { client: 'Studio Marcel', number: 'F-2026-014', formatEuros: (c: number) => `${c / 100} €`, formatDate: (d: string) => d }
  it('facture en retard à relancer : urgente', () => {
    const r = todoText({ kind: 'late_invoice', id: 'i', clientId: 'c', amountCents: 45000, days: 9, chase: true, rank: 1 }, ctx)
    expect(r).toEqual({ title: 'Facture F-2026-014 impayée', detail: 'Studio Marcel, en retard de 9 j', urgent: true })
  })
  it('devis à facturer : montant restant dans le détail', () => {
    const r = todoText({ kind: 'quote_to_bill', id: 'q', clientId: 'c', amountCents: 168000, days: 0, next: 'final', rank: 2 }, { ...ctx, number: 'D-2026-004' })
    expect(r.detail).toBe('Studio Marcel, reste 1680 € à facturer')
    expect(r.urgent).toBe(false)
  })
})
