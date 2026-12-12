import { describe, expect, it } from 'vitest'
import { defaultCompany } from './company'
import { docRows, pillCounts, quoteProgress, type DocData } from './documents'
import { creditFromInvoice, depositFromQuote, finalFromQuote, newInvoiceLine, newStandardInvoice } from './invoices'
import { newPayment } from './payments'
import { newLine, newQuote } from './quotes'
import type { Invoice, Quote } from './types'

const company = { ...defaultCompany(), siret: '73282932000074' }
const today = '2026-12-12'

function quote(id: string, status: Quote['status'], cents: number, issue: string, deposit = 30): { q: Quote; lines: ReturnType<typeof newLine>[] } {
  const q = { ...newQuote(company, issue), id, status, number: status === 'draft' ? null : `D-${id}`, issue_date: issue, deposit_percent: deposit, created_at: `${issue}T08:00:00Z` }
  return { q, lines: [{ ...newLine(id, 0), unit_price_cents: cents, quantity_milli: 1000 }] }
}
const issued = (inv: Invoice, id: string, number: string, issue: string, due = '2027-01-31'): Invoice => ({ ...inv, id, number, status: 'issued', issue_date: issue, due_date: due, created_at: `${issue}T09:00:00Z` })

describe("avancement d'un devis", () => {
  const { q, lines } = quote('q', 'accepted', 100000, '2026-10-01')
  const dep = depositFromQuote(company, today, q, lines)
  const depInv = issued(dep.invoice, 'dep', 'F-1', '2026-10-02')
  const depLines = dep.lines.map((l) => ({ ...l, invoice_id: 'dep' }))

  it('suit les étapes : à facturer, acompte facturé, facturé, payé', () => {
    const base: DocData = { quotes: [q], quoteLines: lines, invoices: [], invoiceLines: [], payments: [] }
    expect(quoteProgress(q, base)).toMatchObject({ stage: 'to_bill', totalCents: 100000, billedCents: 0 })

    const withDep = { ...base, invoices: [depInv], invoiceLines: depLines }
    expect(quoteProgress(q, withDep)).toMatchObject({ stage: 'partly_billed', billedCents: 30000, dueCents: 30000, paidCents: 0 })

    const fin = finalFromQuote(company, today, q, lines, [depInv], depLines)
    const finInv = issued(fin.invoice, 'fin', 'F-2', '2026-11-01')
    const finLines = fin.lines.map((l) => ({ ...l, invoice_id: 'fin' }))
    const billed = { ...withDep, invoices: [depInv, finInv], invoiceLines: [...depLines, ...finLines], payments: [newPayment('dep', '2026-10-10', 30000)] }
    expect(quoteProgress(q, billed)).toMatchObject({ stage: 'awaiting_payment', billedCents: 100000, paidCents: 30000, dueCents: 70000 })

    const paid = { ...billed, payments: [...billed.payments, newPayment('fin', '2026-11-20', 70000)] }
    expect(quoteProgress(q, paid)).toMatchObject({ stage: 'paid', paidCents: 100000, dueCents: 0 })
  })

  it("un avoir sur l'acompte remet le devis « à facturer »", () => {
    const cr = creditFromInvoice(company, today, depInv, depLines)
    const crInv = issued(cr.invoice, 'cr', 'A-1', '2026-10-05')
    const data: DocData = { quotes: [q], quoteLines: lines, invoices: [depInv, crInv], invoiceLines: [...depLines, ...cr.lines.map((l) => ({ ...l, invoice_id: 'cr' }))], payments: [] }
    expect(quoteProgress(q, data)).toMatchObject({ stage: 'to_bill', billedCents: 0, dueCents: 0 })
  })

  it('reprend le statut du devis tant qu’il n’est pas accepté', () => {
    const data: DocData = { quotes: [], quoteLines: [], invoices: [], invoiceLines: [], payments: [] }
    expect(quoteProgress(quote('a', 'draft', 1, today).q, data).stage).toBe('draft')
    expect(quoteProgress(quote('b', 'sent', 1, today).q, data).stage).toBe('sent')
    expect(quoteProgress(quote('c', 'refused', 1, today).q, data).stage).toBe('refused')
  })
})

describe('la liste commune', () => {
  const a = quote('a', 'accepted', 100000, '2026-09-01')
  const b = quote('b', 'draft', 5000, '2026-12-01')
  const dep = depositFromQuote(company, today, a.q, a.lines)
  const depInv = issued(dep.invoice, 'dep', 'F-1', '2026-11-15', '2026-12-01')
  const lone = issued(newStandardInvoice(company, today).invoice, 'lone', 'F-2', '2026-10-01', '2026-10-31')
  const draft = { ...newStandardInvoice(company, today).invoice, id: 'dr', created_at: '2026-12-10T10:00:00Z' }
  const data: DocData = {
    quotes: [a.q, b.q], quoteLines: [...a.lines, ...b.lines],
    invoices: [depInv, lone, draft],
    invoiceLines: [...dep.lines.map((l) => ({ ...l, invoice_id: 'dep' })), newInvoiceLine('lone', 0, { label: 'x', unit_price_cents: 20000 }), newInvoiceLine('dr', 0, { label: 'y', unit_price_cents: 100 })],
    payments: [newPayment('lone', '2026-11-01', 20000)],
  }
  const ids = (rows: ReturnType<typeof docRows>) => rows.map((r) => (r.type === 'quote' ? `Q:${r.quote.id}` : `I:${r.invoice.id}`))

  it('« Tout » range les factures sous leur devis, trié par dernière activité', () => {
    const rows = docRows('all', data, today)
    expect(ids(rows)).toEqual(['I:dr', 'Q:b', 'Q:a', 'I:lone'])
    const qa = rows.find((r) => r.type === 'quote' && r.quote.id === 'a')
    expect(qa && qa.type === 'quote' && qa.children.map((c) => c.id)).toEqual(['dep'])
    expect(qa?.date).toBe('2026-11-15')
  })

  it('les autres pastilles', () => {
    expect(ids(docRows('quotes', data, today))).toEqual(['Q:b', 'Q:a'])
    expect(ids(docRows('invoices', data, today))).toEqual(['I:dr', 'I:dep', 'I:lone'])
    expect(ids(docRows('drafts', data, today))).toEqual(['I:dr', 'Q:b'])
    const unpaid = docRows('unpaid', data, today)
    expect(ids(unpaid)).toEqual(['I:dep'])
    expect(unpaid[0]).toMatchObject({ dueCents: 30000, daysLate: 11 })
    expect(pillCounts(data, today)).toEqual({ all: 5, quotes: 2, invoices: 3, drafts: 2, unpaid: 1 })
  })
})
