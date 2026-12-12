import { describe, expect, it } from 'vitest'
import { clientSummary } from './clientSummary'
import { defaultCompany } from './company'
import { creditFromInvoice, newInvoiceLine, newStandardInvoice } from './invoices'
import { newPayment } from './payments'
import { newLine, newQuote } from './quotes'
import type { Invoice } from './types'

const company = { ...defaultCompany(), siret: '73282932000074' }
const today = '2026-12-12'

function invoice(id: string, client: string, number: string | null, issue: string, due: string, cents: number) {
  const inv: Invoice = { ...newStandardInvoice(company, issue).invoice, id, client_id: client, number, status: number ? 'issued' : 'draft', issue_date: issue, due_date: due, created_at: `${issue}T09:00:00Z` }
  return { inv, line: newInvoiceLine(id, 0, { label: 'x', unit_price_cents: cents }) }
}

describe('résumé par client', () => {
  const a = invoice('a', 'c1', 'F-2026-001', '2026-03-01', '2026-03-31', 100000)
  const b = invoice('b', 'c1', 'F-2026-002', '2026-11-01', '2026-12-01', 50000)
  const c = invoice('c', 'c1', 'F-2026-003', '2026-12-05', '2027-01-04', 30000)
  const draft = invoice('d', 'c1', null, '2026-12-10', '2027-01-09', 99900)
  const other = invoice('o', 'c2', 'F-2026-004', '2026-06-01', '2026-07-01', 77700)
  const q1 = { ...newQuote(company, '2026-12-01'), id: 'q1', client_id: 'c1', status: 'sent' as const, number: 'D-2026-001', issue_date: '2026-12-01' }
  const q2 = { ...newQuote(company, '2026-02-01'), id: 'q2', client_id: 'c1', status: 'accepted' as const, number: 'D-2026-002', issue_date: '2026-02-01' }
  const data = {
    quotes: [q1, q2],
    quoteLines: [{ ...newLine('q1', 0), unit_price_cents: 40000, quantity_milli: 1000 }, { ...newLine('q2', 0), unit_price_cents: 100000, quantity_milli: 1000 }],
    invoices: [a.inv, b.inv, c.inv, draft.inv, other.inv],
    invoiceLines: [a.line, b.line, c.line, draft.line, other.line],
    payments: [newPayment('a', '2025-12-20', 30000), newPayment('a', '2026-04-02', 70000), newPayment('b', '2026-12-03', 20000), newPayment('o', '2026-07-01', 77700)],
  }

  it("additionne ce que le client a payé, ce qu'il doit et ce qui est en retard", () => {
    const s = clientSummary('c1', data, today)
    expect(s.collectedCents).toBe(120000)
    expect(s.collectedYearCents).toBe(90000)
    expect(s.invoicedCents).toBe(180000)
    expect(s.dueCents).toBe(60000)
    expect(s.lateCents).toBe(30000)
    expect(s.pendingQuotesCents).toBe(40000)
  })

  it("range l'historique du plus récent au plus ancien, sans mélanger les clients", () => {
    const s = clientSummary('c1', data, today)
    expect(s.lastActivity).toBe('2026-12-10')
    expect(s.history.map((h) => `${h.type}:${h.date}`)).toEqual([
      'invoice:2026-12-10', 'invoice:2026-12-05', 'payment:2026-12-03', 'quote:2026-12-01', 'invoice:2026-11-01',
      'payment:2026-04-02', 'invoice:2026-03-01', 'quote:2026-02-01', 'payment:2025-12-20',
    ])
    const b = s.history.find((h) => h.id === 'b')
    expect(b).toMatchObject({ type: 'invoice', status: 'overdue', amountCents: 50000 })
  })

  it('tient compte des avoirs : facture annulée, plus rien à encaisser', () => {
    const credit = creditFromInvoice(company, today, b.inv, [b.line])
    const cr = { ...credit.invoice, id: 'cr', number: 'A-2026-001', status: 'issued' as const, client_id: 'c1' }
    const withCredit = { ...data, payments: data.payments.filter((p) => p.invoice_id !== 'b'), invoices: [...data.invoices, cr], invoiceLines: [...data.invoiceLines, ...credit.lines.map((l) => ({ ...l, invoice_id: 'cr' }))] }
    const s = clientSummary('c1', withCredit, today)
    expect(s.invoicedCents).toBe(130000)
    expect(s.dueCents).toBe(30000)
    expect(s.lateCents).toBe(0)
    expect(s.history.find((h) => h.id === 'b')).toMatchObject({ status: 'cancelled' })
  })

  it('un client sans rien : tout à zéro', () => {
    const s = clientSummary('vide', data, today)
    expect(s).toMatchObject({ collectedCents: 0, dueCents: 0, lastActivity: null, history: [] })
  })
})
