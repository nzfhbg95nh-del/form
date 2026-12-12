import { useMemo, useState } from 'react'
import { ArrowLeft, Banknote, FileSignature, Mail, Pencil, Phone, Plus, Receipt, User } from 'lucide-react'
import { clientAddressLines, clientDisplayName, formatEuros } from '@/lib/business'
import { todayISO } from '@/lib/backup'
import { clientSummary, type HistoryEntry } from '@/lib/clientSummary'
import { DISPLAY_COLORS, DISPLAY_LABELS, KIND_LABELS } from '@/lib/invoices'
import { METHOD_LABELS } from '@/lib/payments'
import { formatDateFr, STATUS_COLORS, STATUS_LABELS } from '@/lib/quotes'
import { cn } from '@/lib/utils'
import { useApp } from '@/store/app'
import type { Client } from '@/lib/types'

type Filter = 'all' | 'quote' | 'invoice' | 'payment'
const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'Tout' },
  { id: 'quote', label: 'Devis' },
  { id: 'invoice', label: 'Factures' },
  { id: 'payment', label: 'Paiements' },
]

function Figure({ label, value, hint, alert }: { label: string; value: string; hint?: string; alert?: boolean }) {
  return (
    <div className="min-w-0 px-4 py-2 first:pl-0">
      <div className="text-xs text-[var(--fg-muted)]">{label}</div>
      <div className={cn('text-xl font-semibold tabular-nums', alert && 'text-red-500')}>{value}</div>
      {hint && <div className={cn('truncate text-xs', alert ? 'text-red-500' : 'text-[var(--fg-muted)]')}>{hint}</div>}
    </div>
  )
}

function Pill({ color, children }: { color: string; children: React.ReactNode }) {
  return <span className="shrink-0 rounded px-2 py-0.5 text-xs" style={{ background: color, color: '#37352f' }}>{children}</span>
}

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mb-3">
      <div className="text-xs text-[var(--fg-muted)]">{label}</div>
      <div className="text-sm break-words">{children}</div>
    </div>
  )
}

export function ClientPage({ client, onBack, onEdit }: { client: Client; onBack: () => void; onEdit: () => void }) {
  const { quotes, quoteLines, invoices, invoiceLines, payments, openQuote, openInvoice, createQuote, createStandardInvoice } = useApp()
  const today = todayISO()
  const [filter, setFilter] = useState<Filter>('all')
  const s = useMemo(
    () => clientSummary(client.id, { quotes, quoteLines, invoices, invoiceLines, payments }, today),
    [client.id, quotes, quoteLines, invoices, invoiceLines, payments, today],
  )
  const shown = filter === 'all' ? s.history : s.history.filter((h) => h.type === filter)
  const address = clientAddressLines(client)
  const name = clientDisplayName(client)
  const person = client.company_name && client.name ? client.name : ''

  const open = (h: HistoryEntry) => {
    if (h.type === 'quote') openQuote(h.id)
    else if (h.type === 'invoice') openInvoice(h.id)
    else openInvoice(h.invoiceId)
  }

  return (
    <div className="mx-auto max-w-5xl px-12 py-10">
      <button onClick={onBack} className="mb-4 flex items-center gap-1 text-sm text-[var(--fg-muted)] hover:text-[var(--fg)]">
        <ArrowLeft size={14} /> Clients
      </button>

      <div className="mb-6 flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="text-3xl font-bold">{name}</h1>
          <p className="mt-1 text-sm text-[var(--fg-muted)]">
            {[client.kind === 'pro' ? 'Professionnel' : 'Particulier', client.city, s.lastActivity && `dernière activité le ${formatDateFr(s.lastActivity)}`].filter(Boolean).join(', ')}
          </p>
        </div>
        <button className="btn flex items-center gap-1" onClick={() => void createQuote(client.id)}><Plus size={14} /> Devis</button>
        <button className="btn flex items-center gap-1" onClick={() => void createStandardInvoice(client.id)}><Plus size={14} /> Facture</button>
      </div>

      <div className="mb-8 grid grid-cols-2 divide-x divide-[var(--border)] border-y border-[var(--border)] py-2 md:grid-cols-4">
        <Figure label={`Encaissé en ${today.slice(0, 4)}`} value={formatEuros(s.collectedYearCents)} hint={s.collectedCents !== s.collectedYearCents ? `Depuis le début : ${formatEuros(s.collectedCents)}` : undefined} />
        <Figure label="Facturé" value={formatEuros(s.invoicedCents)} hint="Factures émises, avoirs déduits" />
        <Figure label="Te doit" value={formatEuros(s.dueCents)} alert={s.lateCents > 0} hint={s.lateCents > 0 ? `dont ${formatEuros(s.lateCents)} en retard` : s.dueCents > 0 ? 'Rien en retard' : 'Tout est payé'} />
        <Figure label="Devis en attente" value={formatEuros(s.pendingQuotesCents)} hint="Envoyés, sans réponse" />
      </div>

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1fr_15rem]">
        <section className="min-w-0">
          <div className="section-title">
            Historique
            <div className="ml-auto flex gap-1">
              {FILTERS.map((f) => (
                <button
                  key={f.id} onClick={() => setFilter(f.id)} aria-pressed={filter === f.id}
                  className={cn('rounded-full px-2.5 py-0.5 text-xs font-normal', filter === f.id ? 'bg-[var(--fg)] text-[var(--bg)]' : 'text-[var(--fg-muted)] hover:bg-[var(--bg-hover)]')}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
          {s.history.length === 0 && (
            <p className="py-2 text-sm text-[var(--fg-muted)]">Rien pour l'instant. Commence par un devis avec le bouton « + Devis ».</p>
          )}
          {s.history.length > 0 && shown.length === 0 && <p className="py-2 text-sm text-[var(--fg-muted)]">Rien dans cette catégorie.</p>}
          <ul>
            {shown.map((h) => (
              <li key={`${h.type}-${h.id}`}>
                <button onClick={() => open(h)} className="flex w-full items-center gap-3 rounded px-1 py-2 text-left text-sm hover:bg-[var(--bg-hover)]">
                  <span className="w-20 shrink-0 text-xs tabular-nums text-[var(--fg-muted)]">{formatDateFr(h.date)}</span>
                  {h.type === 'quote' && <FileSignature size={15} className="shrink-0 text-[var(--fg-muted)]" />}
                  {h.type === 'invoice' && <Receipt size={15} className="shrink-0 text-[var(--fg-muted)]" />}
                  {h.type === 'payment' && <Banknote size={15} className="shrink-0 text-green-600" />}
                  <span className="min-w-0 flex-1 truncate">
                    {h.type === 'quote' && <><span className="font-medium">Devis {h.number ?? '(brouillon)'}</span>{h.title && <span className="text-[var(--fg-muted)]"> {h.title}</span>}</>}
                    {h.type === 'invoice' && <><span className="font-medium">{KIND_LABELS[h.kind]} {h.number ?? '(brouillon)'}</span>{h.title && <span className="text-[var(--fg-muted)]"> {h.title}</span>}</>}
                    {h.type === 'payment' && <><span className="font-medium">Paiement reçu</span><span className="text-[var(--fg-muted)]"> {METHOD_LABELS[h.method].toLowerCase()}{h.invoiceNumber ? `, facture ${h.invoiceNumber}` : ''}</span></>}
                  </span>
                  <span className={cn('shrink-0 tabular-nums', h.type === 'payment' && 'text-green-600')}>{h.type === 'payment' ? '+ ' : ''}{formatEuros(h.amountCents)}</span>
                  <span className="flex w-24 shrink-0 justify-end">
                    {h.type === 'quote' && <Pill color={STATUS_COLORS[h.status]}>{STATUS_LABELS[h.status]}</Pill>}
                    {h.type === 'invoice' && <Pill color={DISPLAY_COLORS[h.status]}>{DISPLAY_LABELS[h.status]}</Pill>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>

        <aside>
          <div className="section-title">
            Coordonnées
            <button className="ml-auto rounded p-1 text-[var(--fg-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--fg)]" onClick={onEdit} title="Modifier les coordonnées" aria-label="Modifier les coordonnées">
              <Pencil size={14} />
            </button>
          </div>
          {person && <Detail label="Contact"><span className="flex items-center gap-1.5"><User size={13} /> {person}</span></Detail>}
          {!person && client.contact && <Detail label="Contact"><span className="flex items-center gap-1.5"><User size={13} /> {client.contact}</span></Detail>}
          {person && client.contact && <Detail label="Personne à contacter">{client.contact}</Detail>}
          {client.email && <Detail label="E-mail"><a className="flex items-center gap-1.5 text-[var(--accent)] hover:underline" href={`mailto:${client.email}`}><Mail size={13} /> {client.email}</a></Detail>}
          {client.phone && <Detail label="Téléphone"><span className="flex items-center gap-1.5"><Phone size={13} /> {client.phone}</span></Detail>}
          {address.length > 0 && <Detail label="Adresse">{address.map((l) => <div key={l}>{l}</div>)}</Detail>}
          {client.siret && <Detail label="SIRET">{client.siret}</Detail>}
          {!client.siret && client.siren && <Detail label="SIREN">{client.siren}</Detail>}
          {client.vat_number && <Detail label="TVA intracommunautaire">{client.vat_number}</Detail>}
          {client.notes && <Detail label="Notes"><span className="whitespace-pre-wrap">{client.notes}</span></Detail>}
          {!client.email && !client.phone && address.length === 0 && (
            <button className="text-sm text-[var(--accent)] hover:underline" onClick={onEdit}>Ajouter les coordonnées</button>
          )}
        </aside>
      </div>
    </div>
  )
}
