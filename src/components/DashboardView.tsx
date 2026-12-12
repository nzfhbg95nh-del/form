import { useMemo, useState } from 'react'
import { AlarmClock, Check, ChevronRight, FilePen, FileText, Landmark, Send, X } from 'lucide-react'
import { clientDisplayName, formatEuros } from '@/lib/business'
import { todayISO } from '@/lib/backup'
import { missingForIssuing } from '@/lib/company'
import {
  collectedByMonth, collectedForMonth, collectedForYear, invoicedForYear, pendingQuotes, thresholdState, vatState, yearMonthOf,
  type Level, type VatLevel,
} from '@/lib/dashboard'
import { contributionPlan } from '@/lib/contributions'
import { receivables } from '@/lib/payments'
import { formatDateFr } from '@/lib/quotes'
import { findDueTasks } from '@/lib/reminders'
import { businessTodos, type TodoItem } from '@/lib/todo'
import { askConfirm } from '@/lib/confirm'
import { cn } from '@/lib/utils'
import { useApp } from '@/store/app'

const MONTHS = ['Janv.', 'Févr.', 'Mars', 'Avr.', 'Mai', 'Juin', 'Juil.', 'Août', 'Sept.', 'Oct.', 'Nov.', 'Déc.']
const COLORS: Record<Level, string> = { ok: 'var(--accent)', near: '#e0a100', over: '#dc2626' }
const URSSAF_URL = 'https://autoentrepreneur.urssaf.fr'
const TODO_LIMIT = 8

function Bar({ ratio, level }: { ratio: number; level: Level }) {
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-hover)]">
      <div className="h-full rounded-full" style={{ width: `${Math.min(100, ratio * 100)}%`, background: COLORS[level] }} />
    </div>
  )
}

function Link({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return <button className="text-sm text-[var(--accent)] hover:underline" onClick={onClick}>{children}</button>
}

const VAT_TEXT: Record<VatLevel, string> = {
  ok: '',
  near: 'Tu approches du seuil de franchise de TVA.',
  over_base: 'Seuil de base dépassé : vérifie avec un comptable si tu restes en franchise (seuil majoré).',
  over_majored: 'Seuil majoré dépassé : la TVA peut devenir due. À vérifier sans attendre avec un comptable.',
}

const FOLD_KEY = 'form-overview-open'
function readFolds(): Record<string, boolean> {
  try { return JSON.parse(localStorage.getItem(FOLD_KEY) ?? '{}') } catch { return {} }
}

/** Section repliable : un résumé sur une ligne, le détail au clic. */
function Fold({ id, title, summary, alert, children }: { id: string; title: string; summary: React.ReactNode; alert?: boolean; children: React.ReactNode }) {
  const [open, setOpen] = useState(() => readFolds()[id] ?? !!alert)
  const toggle = () => {
    setOpen(!open)
    localStorage.setItem(FOLD_KEY, JSON.stringify({ ...readFolds(), [id]: !open }))
  }
  return (
    <section className="border-t border-[var(--border)]">
      <button onClick={toggle} aria-expanded={open} className="flex w-full items-center gap-2 py-3 text-left hover:bg-[var(--bg-hover)]">
        <ChevronRight size={15} className={cn('shrink-0 text-[var(--fg-muted)] transition-transform', open && 'rotate-90')} />
        <span className="font-medium">{title}</span>
        <span className="ml-auto truncate text-sm text-[var(--fg-muted)]">{summary}</span>
      </button>
      {open && <div className="pb-5 pl-6">{children}</div>}
    </section>
  )
}

function Figure({ label, value, hint, onClick }: { label: string; value: string; hint?: string; onClick?: () => void }) {
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag onClick={onClick} className={cn('min-w-0 px-4 py-3 text-left first:pl-0', onClick && 'rounded hover:bg-[var(--bg-hover)]')}>
      <div className="text-xs text-[var(--fg-muted)]">{label}</div>
      <div className="text-xl font-semibold tabular-nums">{value}</div>
      {hint && <div className="truncate text-xs text-[var(--fg-muted)]">{hint}</div>}
    </Tag>
  )
}

export function DashboardView() {
  const {
    payments, invoices, invoiceLines, quotes, quoteLines, objects, clients, company,
    show, select, openInvoice, openQuote, openSettings, createDepositInvoice, createFinalInvoice, setQuoteStatus,
  } = useApp()
  const today = todayISO()
  const { year, month } = yearMonthOf(today)
  const [allTodos, setAllTodos] = useState(false)

  const data = useMemo(() => {
    const collectedYear = collectedForYear(payments, year)
    const plan = contributionPlan(payments, today, {
      ratePercent: company.contributionRatePercent,
      liberatory: company.liberatoryTax,
      liberatoryRatePercent: company.liberatoryRatePercent,
      period: company.contributionPeriod,
    })
    return {
      collectedYear,
      collectedMonth: collectedForMonth(payments, year, month),
      invoicedYear: invoicedForYear(invoices, invoiceLines, year),
      monthly: collectedByMonth(payments, year),
      receivable: receivables(invoices, invoiceLines, payments, today),
      tasks: findDueTasks(objects, today),
      quotes: pendingQuotes(quotes, quoteLines),
      micro: thresholdState(collectedYear, company.microCeilingCents),
      vat: vatState(collectedYear, company.vatBaseCents, company.vatMajoredCents),
      plan,
      todos: businessTodos({ quotes, quoteLines, invoices, invoiceLines, payments, plan, today, reminderAfterDays: company.reminderAfterDays }),
    }
  }, [payments, invoices, invoiceLines, quotes, quoteLines, objects, company, today, year, month])

  const missing = missingForIssuing(company)
  const totalDue = data.receivable.reduce((s, r) => s + r.remaining, 0)
  const lateTotal = data.receivable.filter((r) => r.daysLate > 0).reduce((s, r) => s + r.remaining, 0)
  const max = Math.max(...data.monthly, 1)
  const clientName = (id: string | null) => {
    const c = clients.find((x) => x.id === id)
    return c ? clientDisplayName(c) : 'Sans client'
  }
  const todos = allTodos ? data.todos : data.todos.slice(0, TODO_LIMIT)
  const vatBarLevel: Level = data.vat.level === 'over_majored' ? 'over' : data.vat.level === 'ok' ? 'ok' : 'near'
  const thresholdsAlert = data.micro.level !== 'ok' || data.vat.level !== 'ok'
  const setAside = data.plan.current.contributionCents + data.plan.current.incomeTaxCents

  return (
    <div className="mx-auto max-w-5xl px-12 py-10">
      <h1 className="mb-1 text-3xl font-bold">Vue d'ensemble</h1>
      <p className="mb-6 text-sm text-[var(--fg-muted)] first-letter:uppercase">{new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>

      {missing.length > 0 && (
        <div className="mb-5 rounded border border-yellow-500/50 bg-yellow-500/10 p-3 text-sm">
          Pour pouvoir émettre de vraies factures, il manque encore : <strong>{missing.join(', ')}</strong>. <Link onClick={() => openSettings('identity')}>Ouvrir les réglages</Link>
        </div>
      )}

      <div className="mb-8 grid grid-cols-1 gap-8 md:grid-cols-3">
        <section className="md:col-span-2">
          <h2 className="section-title">
            À faire
            {data.todos.length > 0 && <span className="rounded-full bg-[var(--bg-hover)] px-2 text-xs font-medium text-[var(--fg-muted)]">{data.todos.length}</span>}
          </h2>
          {data.todos.length === 0 && (
            <p className="flex items-center gap-2 py-2 text-sm text-[var(--fg-muted)]"><Check size={15} /> Rien à faire côté entreprise : tout est à jour.</p>
          )}
          <ul>
            {todos.map((t) => (
              <TodoRow
                key={`${t.kind}-${t.id}`}
                item={t}
                client={clientName(t.clientId)}
                number={t.kind === 'late_invoice' ? invoices.find((i) => i.id === t.id)?.number ?? '' : quotes.find((q) => q.id === t.id)?.number ?? ''}
                draftTitle={t.kind === 'draft_invoice' ? invoices.find((i) => i.id === t.id)?.title ?? '' : ''}
                plan={data.plan}
                onOpen={() => {
                  if (t.kind === 'declaration') void openExternal(URSSAF_URL)
                  else if (t.kind === 'late_invoice' || t.kind === 'draft_invoice') openInvoice(t.id)
                  else openQuote(t.id)
                }}
                onChase={() => show('payments')}
                onBill={() => void (t.next === 'deposit' ? createDepositInvoice(t.id!) : createFinalInvoice(t.id!))}
                onAnswer={async (status) => {
                  const q = quotes.find((x) => x.id === t.id)
                  const msg = status === 'accepted' ? `Le client a accepté le devis ${q?.number ?? ''} ? Il passera en « Accepté ».` : `Le client a refusé le devis ${q?.number ?? ''} ? Il passera en « Refusé ».`
                  if (await askConfirm(msg)) await setQuoteStatus(t.id!, status)
                }}
              />
            ))}
          </ul>
          {data.todos.length > TODO_LIMIT && (
            <button className="mt-1 text-sm text-[var(--fg-muted)] hover:text-[var(--fg)]" onClick={() => setAllTodos(!allTodos)}>
              {allTodos ? 'Afficher moins' : `Afficher les ${data.todos.length - TODO_LIMIT} autres`}
            </button>
          )}
        </section>

        <section>
          <h2 className="section-title">Tâches du jour</h2>
          {data.tasks.length === 0 && <p className="py-2 text-sm text-[var(--fg-muted)]">Aucune tâche pour aujourd'hui.</p>}
          {data.tasks.slice(0, 8).map((t) => (
            <button key={t.id} data-page-id={t.id} onClick={() => select(t.id)} className="flex w-full items-center gap-2 rounded px-1 py-1 text-left text-sm hover:bg-[var(--bg-hover)]">
              <span className="flex-1 truncate">{t.title}</span>
              <span className={cn('shrink-0 text-xs', t.overdue ? 'text-red-500' : 'text-[var(--fg-muted)]')}>{t.overdue ? `en retard (${formatDateFr(t.due)})` : "aujourd'hui"}</span>
            </button>
          ))}
          {data.tasks.length > 8 && <p className="mt-1 text-xs text-[var(--fg-muted)]">… et {data.tasks.length - 8} autres</p>}
        </section>
      </div>

      <h2 className="section-title">Les chiffres</h2>
      <div className="mb-6 grid grid-cols-2 divide-x divide-[var(--border)] md:grid-cols-4">
        <Figure label={`Encaissé en ${new Date(year, month - 1, 1).toLocaleDateString('fr-FR', { month: 'long' })}`} value={formatEuros(data.collectedMonth)} />
        <Figure label={`Encaissé en ${year}`} value={formatEuros(data.collectedYear)} hint={`Facturé : ${formatEuros(data.invoicedYear)}`} />
        <Figure
          label="À encaisser" value={formatEuros(totalDue)} onClick={() => show('payments')}
          hint={lateTotal > 0 ? `dont ${formatEuros(lateTotal)} en retard` : 'Aucun retard'}
        />
        <Figure
          label="Devis en attente" value={formatEuros(data.quotes.waitingCents)} onClick={() => show('documents')}
          hint={`${data.quotes.waiting} devis envoyé${data.quotes.waiting > 1 ? 's' : ''}`}
        />
      </div>

      <div className="mb-8">
        <div className="mb-1 text-xs text-[var(--fg-muted)]">Encaissements {year} par mois</div>
        <div className="flex h-24 items-end gap-2">
          {data.monthly.map((cents, i) => (
            <div key={i} className="flex flex-1 flex-col items-center justify-end" title={`${MONTHS[i]} : ${formatEuros(cents)}`}>
              <div className={cn('w-full rounded-t bg-[var(--accent)]', i === month - 1 ? 'opacity-90' : 'opacity-50')} style={{ height: `${(cents / max) * 72}px`, minHeight: cents > 0 ? 2 : 0 }} />
              <div className={cn('mt-1 text-[10px]', i === month - 1 ? 'font-semibold text-[var(--fg)]' : 'text-[var(--fg-muted)]')}>{MONTHS[i]}</div>
            </div>
          ))}
        </div>
      </div>

      <Fold
        id="thresholds" title={`Plafonds ${year}`} alert={thresholdsAlert}
        summary={
          <span style={thresholdsAlert ? { color: COLORS[data.micro.level === 'over' || data.vat.level === 'over_majored' ? 'over' : 'near'] } : undefined}>
            {Math.round(data.micro.ratio * 100)} % du plafond micro, {Math.round(data.vat.base.ratio * 100)} % du seuil de TVA
          </span>
        }
      >
        {!company.thresholdsConfirmed && (
          <p className="mb-3 text-xs text-[var(--fg-muted)]">
            Ces plafonds n'ont pas encore été vérifiés : les alertes sont indicatives. <Link onClick={() => openSettings('taxes')}>Les vérifier dans Réglages &gt; Plafonds</Link>
          </p>
        )}
        <div className="mb-4">
          <div className="mb-1 flex justify-between text-sm">
            <span>Plafond de chiffre d'affaires de la micro-entreprise</span>
            <span className="tabular-nums">{formatEuros(data.collectedYear)} / {formatEuros(company.microCeilingCents)}</span>
          </div>
          <Bar ratio={data.micro.ratio} level={data.micro.level} />
          <p className={cn('mt-1 text-xs', data.micro.level === 'ok' ? 'text-[var(--fg-muted)]' : 'font-medium')} style={data.micro.level === 'ok' ? undefined : { color: COLORS[data.micro.level] }}>
            {data.micro.level === 'ok' && `Il te reste ${formatEuros(data.micro.remaining)} avant le plafond.`}
            {data.micro.level === 'near' && `Tu approches du plafond : il te reste ${formatEuros(data.micro.remaining)}.`}
            {data.micro.level === 'over' && 'Plafond dépassé : vérifie ta situation (changement de régime) avec un comptable.'}
          </p>
        </div>
        <div>
          <div className="mb-1 flex justify-between text-sm">
            <span>Seuil de franchise de TVA (majoré : {formatEuros(company.vatMajoredCents)})</span>
            <span className="tabular-nums">{formatEuros(data.collectedYear)} / {formatEuros(company.vatBaseCents)}</span>
          </div>
          <Bar ratio={data.vat.base.ratio} level={vatBarLevel} />
          <p className="mt-1 text-xs" style={{ color: data.vat.level === 'ok' ? 'var(--fg-muted)' : data.vat.level === 'over_majored' ? COLORS.over : COLORS.near }}>
            {data.vat.level === 'ok' ? `Il te reste ${formatEuros(data.vat.base.remaining)} avant le seuil de base.` : VAT_TEXT[data.vat.level]}
          </p>
        </div>
      </Fold>

      <Fold id="contributions" title="Cotisations (estimation)" summary={`À mettre de côté sur ${data.plan.current.label} : ${formatEuros(setAside)}`}>
        {!company.ratesConfirmed && (
          <p className="mb-3 text-xs text-[var(--fg-muted)]">
            Le taux de cotisations n'a pas encore été vérifié : les montants sont indicatifs. <Link onClick={() => openSettings('taxes')}>Le vérifier dans Réglages &gt; Plafonds</Link>
          </p>
        )}
        <div className="mb-3 grid grid-cols-1 divide-x divide-[var(--border)] sm:grid-cols-3">
          <Figure label={`À mettre de côté sur ${data.plan.current.label}`} value={formatEuros(setAside)} hint={`sur ${formatEuros(data.plan.current.collectedCents)} encaissés`} />
          <Figure
            label={data.plan.toDeclare ? `À déclarer : ${data.plan.toDeclare.label}` : 'Prochaine déclaration'}
            value={data.plan.toDeclare ? formatEuros(data.plan.toDeclare.collectedCents) : '—'}
            hint={
              data.plan.toDeclare
                ? `avant le ${formatDateFr(data.plan.toDeclare.deadline)} (${data.plan.daysLeft} j)`
                : `après le ${formatDateFr(data.plan.current.end)}`
            }
          />
          <Figure label={`Cumul ${year}`} value={formatEuros(data.plan.year.netCents)} hint={`reste après ${formatEuros(data.plan.year.contributionCents + data.plan.year.incomeTaxCents)} de cotisations`} />
        </div>
        <p className="text-xs text-[var(--fg-muted)]">
          Estimation : {company.contributionRatePercent} % du chiffre d'affaires encaissé{company.liberatoryTax ? ` + ${company.liberatoryRatePercent} % de versement libératoire` : ''}. La déclaration se fait sur autoentrepreneur.urssaf.fr.
        </p>
      </Fold>
    </div>
  )
}

async function openExternal(url: string) {
  try {
    const { openUrl } = await import('@tauri-apps/plugin-opener')
    await openUrl(url)
  } catch {
    window.open(url, '_blank')
  }
}

const ICONS = { late_invoice: AlarmClock, declaration: Landmark, quote_to_bill: FileText, draft_invoice: FilePen, quote_waiting: Send }

function TodoRow({ item: t, client, number, draftTitle, plan, onOpen, onChase, onBill, onAnswer }: {
  item: TodoItem
  client: string
  number: string
  draftTitle: string
  plan: ReturnType<typeof contributionPlan>
  onOpen: () => void
  onChase: () => void
  onBill: () => void
  onAnswer: (status: 'accepted' | 'refused') => void
}) {
  const Icon = ICONS[t.kind]
  const urgent = (t.kind === 'late_invoice' && t.chase) || (t.kind === 'declaration' && t.days <= 7)
  let title = ''
  let detail = ''
  switch (t.kind) {
    case 'late_invoice':
      title = `Facture ${number} impayée`
      detail = `${client}, en retard de ${t.days} j`
      break
    case 'declaration':
      title = `Déclarer ${plan.toDeclare?.label ?? ''} à l'URSSAF`
      detail = `Avant le ${formatDateFr(plan.toDeclare?.deadline ?? '')}, dans ${t.days} j`
      break
    case 'quote_to_bill':
      title = `Devis ${number} accepté, à facturer`
      detail = `${client}, reste ${formatEuros(t.amountCents)} à facturer`
      break
    case 'draft_invoice':
      title = 'Brouillon de facture à émettre'
      detail = [client, draftTitle].filter(Boolean).join(', ')
      break
    case 'quote_waiting':
      title = `Devis ${number} sans réponse`
      detail = `${client}, envoyé il y a ${t.days} j`
      break
  }
  return (
    <li className="group flex items-center gap-3 border-b border-[var(--border)] py-2 last:border-b-0">
      <Icon size={16} className={cn('shrink-0', urgent ? 'text-red-500' : 'text-[var(--fg-muted)]')} />
      <button onClick={onOpen} className="min-w-0 flex-1 text-left">
        <div className="truncate text-sm font-medium group-hover:underline">{title}</div>
        <div className={cn('truncate text-xs', urgent ? 'text-red-500' : 'text-[var(--fg-muted)]')}>{detail}</div>
      </button>
      {t.kind !== 'quote_to_bill' && <span className="shrink-0 text-sm tabular-nums">{formatEuros(t.amountCents)}</span>}
      <div className="flex shrink-0 items-center gap-1">
        {t.kind === 'late_invoice' && (t.chase
          ? <button className="btn btn-primary" onClick={onChase}>Relancer</button>
          : <button className="btn" onClick={onOpen}>Ouvrir</button>)}
        {t.kind === 'declaration' && <button className="btn" onClick={onOpen}>Déclarer</button>}
        {t.kind === 'quote_to_bill' && <button className="btn btn-primary" onClick={onBill}>{t.next === 'deposit' ? "Facturer l'acompte" : 'Facturer le solde'}</button>}
        {t.kind === 'draft_invoice' && <button className="btn" onClick={onOpen}>Émettre</button>}
        {t.kind === 'quote_waiting' && (
          <>
            <button className="btn" onClick={() => onAnswer('accepted')} title="Le client a accepté"><Check size={14} /> Accepté</button>
            <button className="btn" onClick={() => onAnswer('refused')} title="Le client a refusé" aria-label="Refusé"><X size={14} /></button>
          </>
        )}
      </div>
    </li>
  )
}
