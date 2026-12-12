import { Fragment, useMemo, useState } from 'react'
import { ChevronRight, FilePlus2, FileSignature, Plus, Receipt } from 'lucide-react'
import { DocFilterBar } from '@/components/DocFilterBar'
import { NewDepositButton } from '@/components/InvoicesView'
import { RowMenu, RowMenuHead, runRowAction, type RowAction } from '@/components/RowMenu'
import { EmptyState } from '@/components/States'
import { todayISO } from '@/lib/backup'
import { clientDisplayName, formatEuros } from '@/lib/business'
import { askConfirm } from '@/lib/confirm'
import { docMatches, NO_DOC_FILTERS, type DocFacts, type DocFilters } from '@/lib/docFilters'
import {
  docRows, invoiceTotal, PILL_LABELS, pillCounts, quoteProgress, STAGE_LABELS, type DocData, type DocPill, type QuoteStage,
} from '@/lib/documents'
import { DISPLAY_COLORS, DISPLAY_LABELS, displayStatus, isInvoiceDraft, KIND_LABELS } from '@/lib/invoices'
import { isFullyCredited } from '@/lib/payments'
import { formatDateFr, isDraft, quoteTotalCents, STATUS_LABELS } from '@/lib/quotes'
import type { Invoice, Quote } from '@/lib/types'
import { cn } from '@/lib/utils'
import { useApp } from '@/store/app'

const PILLS: DocPill[] = ['all', 'quotes', 'invoices', 'drafts', 'unpaid']

const STAGE_SHORT: Record<QuoteStage, string> = {
  draft: 'Brouillon', sent: 'Envoyé', refused: 'Refusé', to_bill: 'À facturer', partly_billed: 'Acompte facturé', awaiting_payment: 'Facturé', paid: 'Payé',
}
const STAGE_COLORS: Record<QuoteStage, string> = {
  draft: '#e3e2e0', sent: '#d3e5ef', refused: '#ffe2dd', to_bill: '#fdecc8', partly_billed: '#fdecc8', awaiting_payment: '#d3e5ef', paid: '#dbeddb',
}
const STATUS_FILTER_LABELS: Record<string, string> = { ...STATUS_LABELS, ...DISPLAY_LABELS }
const KIND_FILTER_LABELS: Record<string, string> = { quote: 'Devis', ...KIND_LABELS }

// Pastille et filtres gardés quand on ouvre un document puis qu'on revient à la liste.
let lastPill: DocPill = 'all'
let lastFilters: DocFilters = NO_DOC_FILTERS
const lastOpen = new Set<string>()

function Chip({ label, color, title }: { label: string; color: string; title?: string }) {
  return <span title={title} className="whitespace-nowrap rounded px-2 py-0.5 text-xs" style={{ background: color, color: '#37352f' }}>{label}</span>
}

export function DocumentsView() {
  const {
    quotes, quoteLines, invoices, invoiceLines, payments, clients,
    openQuote, openInvoice, createQuote, createStandardInvoice, duplicateQuote, deleteDraftQuote, setQuoteStatus,
    deleteDraftInvoice, createCredit, createDepositInvoice, createFinalInvoice,
  } = useApp()
  const [pill, setPillState] = useState<DocPill>(lastPill)
  const [filters, setFiltersState] = useState<DocFilters>(lastFilters)
  const [open, setOpen] = useState<Set<string>>(() => new Set(lastOpen))
  const setPill = (p: DocPill) => { lastPill = p; setPillState(p) }
  const setFilters = (f: DocFilters) => { lastFilters = f; setFiltersState(f) }
  const toggle = (id: string) => {
    if (lastOpen.has(id)) lastOpen.delete(id)
    else lastOpen.add(id)
    setOpen(new Set(lastOpen))
  }

  const today = todayISO()
  const data: DocData = useMemo(() => ({ quotes, quoteLines, invoices, invoiceLines, payments }), [quotes, quoteLines, invoices, invoiceLines, payments])
  const clientNames = useMemo(() => new Map(clients.map((c) => [c.id, clientDisplayName(c)])), [clients])
  const counts = useMemo(() => pillCounts(data, today), [data, today])
  const rows = useMemo(() => docRows(pill, data, today), [pill, data, today])

  const invStatus = (i: Invoice) => displayStatus(i, today, isFullyCredited(i, invoices, invoiceLines))
  const quoteFacts = (q: Quote): DocFacts => ({ number: q.number, title: q.title, issueDate: q.issue_date, clientId: q.client_id, clientName: clientNames.get(q.client_id ?? '') ?? '', status: q.status, kind: 'quote' })
  const invoiceFacts = (i: Invoice): DocFacts => ({ number: i.number, title: i.title, issueDate: i.issue_date, clientId: i.client_id, clientName: clientNames.get(i.client_id ?? '') ?? '', status: invStatus(i), kind: i.kind })
  const allFacts = useMemo(() => [...quotes.map(quoteFacts), ...invoices.map(invoiceFacts)], [quotes, invoices, clientNames, invoiceLines, today]) // eslint-disable-line react-hooks/exhaustive-deps

  const shown = rows.filter((r) => r.type === 'quote'
    ? docMatches(quoteFacts(r.quote), filters) || r.children.some((c) => docMatches(invoiceFacts(c), filters))
    : docMatches(invoiceFacts(r.invoice), filters))
  const shownCount = shown.reduce((s, r) => s + 1 + (r.type === 'quote' ? r.children.length : 0), 0)

  const quoteActions = (q: Quote, next: 'deposit' | 'final' | null): RowAction[] => {
    const draft = isDraft(q)
    const statuses = draft ? [] : (['accepted', 'refused', 'sent'] as const).filter((s) => s !== q.status)
    return [
      { label: 'Ouvrir', onClick: () => openQuote(q.id) },
      ...(next ? [{ label: next === 'deposit' ? "Facturer l'acompte" : 'Facturer le solde', onClick: () => runRowAction(() => (next === 'deposit' ? createDepositInvoice(q.id) : createFinalInvoice(q.id))) }] : []),
      { label: 'Dupliquer', onClick: () => runRowAction(() => duplicateQuote(q.id)) },
      ...statuses.map((s) => ({
        label: s === 'accepted' ? 'Marquer accepté' : s === 'refused' ? 'Marquer refusé' : 'Remettre « envoyé »',
        onClick: () => runRowAction(() => setQuoteStatus(q.id, s), s === 'accepted' ? 'Devis marqué accepté.' : s === 'refused' ? 'Devis marqué refusé.' : 'Devis remis en « envoyé ».'),
      })),
      {
        label: 'Supprimer', danger: true, disabled: !draft, hint: 'Un devis envoyé ne peut pas être supprimé.',
        onClick: async () => { if (await askConfirm('Supprimer ce brouillon ? Il sera effacé pour de bon.')) runRowAction(() => deleteDraftQuote(q.id), 'Brouillon supprimé.') },
      },
    ]
  }
  const invoiceActions = (i: Invoice): RowAction[] => {
    const draft = isInvoiceDraft(i)
    return [
      { label: 'Ouvrir', onClick: () => openInvoice(i.id) },
      ...(!draft && i.kind !== 'credit'
        ? [{ label: 'Créer un avoir', onClick: async () => { if (await askConfirm('Créer un avoir qui annule cette facture ?')) runRowAction(() => createCredit(i.id), 'Avoir créé : il annule cette facture.') } }]
        : []),
      {
        label: 'Supprimer', danger: true, disabled: !draft, hint: 'Une facture émise ne peut pas être supprimée : corrige-la par un avoir.',
        onClick: async () => { if (await askConfirm('Supprimer ce brouillon ? Il sera effacé pour de bon.')) runRowAction(() => deleteDraftInvoice(i.id), 'Brouillon supprimé.') },
      },
    ]
  }

  const invoiceRow = (i: Invoice, opts: { child?: boolean; dueCents?: number; daysLate?: number } = {}) => {
    const st = invStatus(i)
    return (
      <tr key={i.id} onClick={() => openInvoice(i.id)} className={cn('group cursor-pointer border-b border-[var(--border)] hover:bg-[var(--bg-hover)]', opts.child && 'bg-[var(--bg-side)]')}>
        <td className={cn('py-2 pr-3', opts.child ? 'pl-[44px]' : 'pl-[22px]')}>
          <span className="flex items-center gap-2">
            <Receipt size={14} className="shrink-0 text-[var(--fg-muted)]" />
            <span className={cn('whitespace-nowrap', i.number ? 'font-medium' : 'text-[var(--fg-muted)]')}>{i.number ?? 'Brouillon'}</span>
          </span>
        </td>
        <td className="max-w-[10rem] truncate whitespace-nowrap pr-3">{opts.child ? '' : (clientNames.get(i.client_id ?? '') ?? <span className="text-[var(--fg-muted)]">—</span>)}</td>
        <td className="max-w-xs truncate pr-3">{opts.child || i.kind !== 'standard' ? <span className="text-[var(--fg-muted)]">{KIND_LABELS[i.kind]}{!opts.child && i.title ? ` ${i.title}` : ''}</span> : i.title}</td>
        <td className="whitespace-nowrap pr-3 text-[var(--fg-muted)]">{formatDateFr(i.number ? i.issue_date : i.created_at.slice(0, 10))}</td>
        <td className="whitespace-nowrap pr-3 text-right tabular-nums">
          {formatEuros(invoiceTotal(i.id, invoiceLines))}
          {!!opts.dueCents && opts.dueCents > 0 && pill === 'unpaid' && <div className="text-xs text-[var(--fg-muted)]">reste {formatEuros(opts.dueCents)}</div>}
        </td>
        <td className="pl-3">
          <Chip label={st === 'overdue' && opts.daysLate ? `En retard (${opts.daysLate} j)` : DISPLAY_LABELS[st]} color={DISPLAY_COLORS[st]} />
        </td>
        <RowMenu label={i.number ?? 'ce brouillon'} actions={invoiceActions(i)} />
      </tr>
    )
  }

  const quoteRow = (q: Quote, children: Invoice[]) => {
    const p = quoteProgress(q, data)
    const expanded = open.has(q.id)
    const next: 'deposit' | 'final' | null = (p.stage === 'to_bill' || p.stage === 'partly_billed') && !children.some((c) => !c.number && c.kind !== 'credit')
      ? (p.stage === 'to_bill' && q.deposit_percent > 0 && !children.some((c) => c.kind === 'deposit') ? 'deposit' : 'final')
      : null
    const accepted = q.status === 'accepted'
    return (
      <Fragment key={q.id}>
        <tr onClick={() => openQuote(q.id)} className="group cursor-pointer border-b border-[var(--border)] hover:bg-[var(--bg-hover)]">
          <td className="py-2 pr-3">
            <span className="flex items-center gap-2">
              {children.length > 0
                ? (
                  <button
                    onClick={(e) => { e.stopPropagation(); toggle(q.id) }} aria-expanded={expanded}
                    title={expanded ? 'Masquer les factures' : `Voir les factures (${children.length})`} aria-label={expanded ? 'Masquer les factures' : 'Voir les factures'}
                    className="-ml-1 rounded p-0.5 text-[var(--fg-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--fg)]"
                  >
                    <ChevronRight size={14} className={cn('transition-transform', expanded && 'rotate-90')} />
                  </button>
                )
                : <span className="w-3" />}
              <FileSignature size={14} className="shrink-0 text-[var(--fg-muted)]" />
              <span className={cn('whitespace-nowrap', q.number ? 'font-medium' : 'text-[var(--fg-muted)]')}>{q.number ?? 'Brouillon'}</span>
              {children.length > 0 && !expanded && <span className="text-xs text-[var(--fg-muted)]">+{children.length}</span>}
            </span>
          </td>
          <td className="max-w-[10rem] truncate whitespace-nowrap pr-3">{clientNames.get(q.client_id ?? '') ?? <span className="text-[var(--fg-muted)]">—</span>}</td>
          <td className="max-w-xs truncate pr-3">{q.title}</td>
          <td className="whitespace-nowrap pr-3 text-[var(--fg-muted)]">{formatDateFr(q.number ? q.issue_date : q.created_at.slice(0, 10))}</td>
          <td className="whitespace-nowrap pr-3 text-right tabular-nums">{formatEuros(quoteTotalCents(quoteLines.filter((l) => l.quote_id === q.id)))}</td>
          <td className="pl-3">
            <Chip
                label={STAGE_SHORT[p.stage]} color={STAGE_COLORS[p.stage]}
                title={accepted ? `${STAGE_LABELS[p.stage]} — facturé ${formatEuros(p.billedCents)} sur ${formatEuros(p.totalCents)}, encaissé ${formatEuros(p.paidCents)}` : STAGE_LABELS[p.stage]}
              />
            {accepted && p.totalCents > 0 && (
              <div className="mt-1 flex h-1 w-28 overflow-hidden rounded-full bg-[var(--bg-hover)]" aria-hidden>
                <div className="h-full bg-green-600/70" style={{ width: `${Math.min(100, (p.paidCents / p.totalCents) * 100)}%` }} />
                <div className="h-full bg-[var(--accent)] opacity-50" style={{ width: `${Math.min(100, (Math.max(0, p.billedCents - p.paidCents) / p.totalCents) * 100)}%` }} />
              </div>
            )}
            {next && (
              <button className="mt-0.5 block whitespace-nowrap text-xs text-[var(--accent)] hover:underline" onClick={(e) => { e.stopPropagation(); runRowAction(() => (next === 'deposit' ? createDepositInvoice(q.id) : createFinalInvoice(q.id))) }}>
                {next === 'deposit' ? "Facturer l'acompte" : 'Facturer le solde'}
              </button>
            )}
          </td>
          <RowMenu label={q.number ?? 'ce brouillon'} actions={quoteActions(q, next)} />
        </tr>
        {expanded && children.map((c) => invoiceRow(c, { child: true }))}
      </Fragment>
    )
  }

  const empty = quotes.length === 0 && invoices.length === 0

  return (
    <div className="mx-auto max-w-5xl px-12 py-10">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <h1 className="text-3xl font-bold">Devis et factures</h1>
        <div className="flex-1" />
        <button className="btn btn-primary flex items-center gap-1 whitespace-nowrap" onClick={() => void createQuote()}><Plus size={14} /> Devis</button>
        <button className="btn flex items-center gap-1 whitespace-nowrap" onClick={() => void createStandardInvoice()}><Plus size={14} /> Facture</button>
        <NewDepositButton />
      </div>

      <div className="mb-3 flex flex-wrap gap-1" role="tablist" aria-label="Afficher">
        {PILLS.map((p) => (
          <button
            key={p} role="tab" aria-selected={pill === p} onClick={() => setPill(p)}
            className={cn('flex items-center gap-1.5 rounded-full px-3 py-1 text-sm', pill === p ? 'bg-[var(--fg)] text-[var(--bg)]' : 'text-[var(--fg-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--fg)]')}
          >
            {PILL_LABELS[p]}
            {counts[p] > 0 && <span className={cn('text-xs tabular-nums', pill === p ? 'opacity-70' : '', p === 'unpaid' && pill !== p && 'text-red-500')}>{counts[p]}</span>}
          </button>
        ))}
      </div>

      <DocFilterBar
        filters={filters} onChange={setFilters} docs={allFacts} shown={shownCount} noun="documents"
        statusLabels={STATUS_FILTER_LABELS} kindLabels={KIND_FILTER_LABELS} clientNames={clientNames}
      />

      {shown.length > 0 && (
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-[var(--border)] text-left text-xs text-[var(--fg-muted)]">
              <th className="py-2 pr-3 font-semibold">Numéro</th>
              <th className="pr-3 font-semibold">Client</th>
              <th className="pr-3 font-semibold">Objet</th>
              <th className="pr-3 font-semibold">Date</th>
              <th className="pr-3 text-right font-semibold">Montant</th>
              <th className="pl-3 font-semibold">État</th>
              <RowMenuHead />
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => (r.type === 'quote' ? quoteRow(r.quote, r.children) : invoiceRow(r.invoice, { dueCents: r.dueCents, daysLate: r.daysLate })))}
          </tbody>
        </table>
      )}

      {empty && (
        <EmptyState
          icon={<FilePlus2 size={24} />} title="Aucun devis ni facture pour le moment"
          hint="Commence par un devis : une fois accepté, il se transforme en facture d'acompte puis en facture de solde."
          action={{ label: 'Nouveau devis', onClick: () => void createQuote() }}
        />
      )}
      {!empty && shown.length === 0 && (
        <p className="py-4 text-sm text-[var(--fg-muted)]">
          {rows.length === 0
            ? { all: '', quotes: 'Aucun devis.', invoices: 'Aucune facture.', drafts: 'Aucun brouillon en cours.', unpaid: 'Aucune facture impayée : tout est encaissé.' }[pill]
            : 'Rien ne correspond à ces filtres.'}
        </p>
      )}
    </div>
  )
}
