import { useMemo, useState } from 'react'
import { ClientPage } from '@/components/ClientPage'
import { todayISO } from '@/lib/backup'
import { clientSummary } from '@/lib/clientSummary'
import { formatDateFr } from '@/lib/quotes'
import { Dialog } from '@/components/Dialog'
import { SearchField, SearchFilterBar, ToggleFilter } from '@/components/SearchFilters'
import { EmptyState } from '@/components/States'
import { Archive, Briefcase, Plus, Users } from 'lucide-react'
import {
  centsToInput, clientDisplayName, formatEuros, newClient, newService, parseEuros, UNITS, validateClient,
} from '@/lib/business'
import { normalize } from '@/lib/search'
import { cn } from '@/lib/utils'
import { RowMenu, RowMenuHead, rowToast, runRowAction } from '@/components/RowMenu'
import { useApp } from '@/store/app'
import type { Client, Service } from '@/lib/types'
import { askConfirm } from '@/lib/confirm'

const field = 'lib-input w-full rounded-xl border px-3 py-2 text-sm outline-none disabled:opacity-70'
const primary = 'btn btn-primary whitespace-nowrap disabled:opacity-40'
const secondary = 'btn whitespace-nowrap disabled:opacity-40'

function Row({ label, hint, children, className }: { label: string; hint?: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={cn('mb-3 block', className)}>
      <span className="mb-1 block text-xs font-medium text-[var(--fg-muted)]">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-[var(--fg-muted)]">{hint}</span>}
    </label>
  )
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return <Dialog title={title} onClose={onClose} width={640} top>{children}</Dialog>
}

function Toolbar({ title, query, setQuery, showArchived, setShowArchived, onNew, newLabel }: {
  title: string
  query: string
  setQuery: (q: string) => void
  showArchived?: boolean
  setShowArchived?: (v: boolean) => void
  onNew: () => void
  newLabel: string
}) {
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <h1 className="text-3xl font-bold">{title}</h1>
        <div className="flex-1" />
        <button className={primary + ' flex items-center gap-1'} onClick={onNew} title={newLabel} aria-label={newLabel}><Plus size={14} /></button>
      </div>
      <SearchFilterBar className="mb-3">
        <SearchField className="w-72 max-w-full" placeholder="Rechercher…" label={`Rechercher dans ${title.toLowerCase()}`} value={query} onChange={setQuery} />
        {setShowArchived && <ToggleFilter label="Archivés" icon={<Archive size={14} />} pressed={!!showArchived} onClick={() => setShowArchived(!showArchived)} />}
      </SearchFilterBar>
    </>
  )
}

// ───────────────────────── Clients ─────────────────────────

function ClientForm({ initial, isNew, onClose }: { initial: Client; isNew: boolean; onClose: () => void }) {
  const saveClient = useApp((s) => s.saveClient)
  const deleteClient = useApp((s) => s.deleteClient)
  const [problem, setProblem] = useState<string | null>(null)
  const [c, setC] = useState<Client>(initial)
  const { errors, warnings } = validateClient(c)
  const set = <K extends keyof Client>(key: K, value: Client[K]) => setC({ ...c, [key]: value })
  const text = (key: 'name' | 'company_name' | 'siren' | 'siret' | 'vat_number' | 'street' | 'postal_code' | 'city' | 'country' | 'email' | 'phone' | 'contact') => (
    <input className={field} value={c[key]} onChange={(e) => set(key, e.target.value)} />
  )
  const done = async (patch: Partial<Client> = {}) => {
    await saveClient({ ...c, ...patch })
    onClose()
    // Un nouveau client : on ouvre directement sa fiche.
    if (isNew) useApp.getState().openClient(c.id)
  }

  return (
    <Modal title={isNew ? 'Nouveau client' : clientDisplayName(initial)} onClose={onClose}>
      <Row label="Type de client">
        <select className={field} value={c.kind} onChange={(e) => set('kind', e.target.value as Client['kind'])}>
          <option value="pro">Professionnel (entreprise, association…)</option>
          <option value="particulier">Particulier</option>
        </select>
      </Row>
      <div className="grid grid-cols-2 gap-x-4">
        <Row label="Raison sociale">{text('company_name')}</Row>
        <Row label="Nom (personne)">{text('name')}</Row>
        <Row label="SIREN (9 chiffres)">{text('siren')}</Row>
        <Row label="SIRET (14 chiffres)" hint="Le SIREN se remplit tout seul à partir du SIRET.">{text('siret')}</Row>
      </div>
      <Row label="N° de TVA intracommunautaire" hint="Pour un client belge : BE0123456789.">{text('vat_number')}</Row>
      <Row label="Adresse de facturation">{text('street')}</Row>
      <div className="grid grid-cols-3 gap-x-4">
        <Row label="Code postal">{text('postal_code')}</Row>
        <Row label="Ville">{text('city')}</Row>
        <Row label="Pays">{text('country')}</Row>
      </div>
      <div className="grid grid-cols-3 gap-x-4">
        <Row label="E-mail">{text('email')}</Row>
        <Row label="Téléphone">{text('phone')}</Row>
        <Row label="Personne à contacter">{text('contact')}</Row>
      </div>
      <Row label="Notes">
        <textarea className={field + ' h-20'} value={c.notes} onChange={(e) => set('notes', e.target.value)} />
      </Row>

      {problem && <div className="mb-2 rounded border border-red-500/50 p-2 text-sm text-red-500">{problem}</div>}
      {errors.map((e) => <div key={e} className="mb-2 text-sm text-red-500">{e}</div>)}
      {warnings.map((w) => <div key={w} className="mb-2 rounded-lg border border-[var(--border)] p-2 text-xs text-[var(--fg-muted)]">⚠ {w}</div>)}

      <div className="mt-4 flex items-center gap-2">
        <button className={primary} disabled={errors.length > 0} onClick={() => void done()}>Enregistrer</button>
        <button className={secondary} onClick={onClose}>Annuler</button>
        <div className="flex-1" />
        {!isNew && (
          <button
            className={secondary + ' text-red-500'}
            onClick={async () => {
              if (!(await askConfirm(`Supprimer le client « ${clientDisplayName(initial)} » ?`))) return
              void deleteClient(c.id).then((problem) => {
                if (problem) return setProblem(problem)
                onClose()
                useApp.getState().openClient(null)
              })
            }}
          >
            Supprimer
          </button>
        )}
      </div>
    </Modal>
  )
}

export function ClientsView() {
  const { clients, editing, setEditing, deleteClient, openClientId, openClient, quotes, quoteLines, invoices, invoiceLines, payments } = useApp()
  const [query, setQuery] = useState('')
  const today = todayISO()
  const summaries = useMemo(() => {
    const data = { quotes, quoteLines, invoices, invoiceLines, payments }
    return new Map(clients.map((c) => [c.id, clientSummary(c.id, data, today)]))
  }, [clients, quotes, quoteLines, invoices, invoiceLines, payments, today])
  const q = normalize(query).trim()
  const shown = clients
    .filter((c) => q === '' || normalize([c.name, c.company_name, c.email, c.city, c.siren, c.siret, c.contact].join(' ')).includes(q))
    .sort((a, b) => clientDisplayName(a).localeCompare(clientDisplayName(b), 'fr'))
  const edited = editing?.kind === 'client' ? (editing.id ? clients.find((c) => c.id === editing.id) : newClient()) : undefined
  const form = edited && <ClientForm key={edited.id} initial={edited} isNew={!editing?.id} onClose={() => setEditing(null)} />

  const opened = openClientId ? clients.find((c) => c.id === openClientId) : undefined
  if (opened) {
    return (
      <>
        <ClientPage client={opened} onBack={() => openClient(null)} onEdit={() => setEditing({ kind: 'client', id: opened.id })} />
        {form}
      </>
    )
  }

  return (
    <div className="mx-auto max-w-5xl px-12 py-10">
      <Toolbar title="Clients" query={query} setQuery={setQuery} newLabel="Nouveau client" onNew={() => setEditing({ kind: 'client', id: null })} />
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="border-b border-[var(--border)] text-left text-xs text-[var(--fg-muted)]">
            <th className="py-2 pr-3 font-semibold">Client</th>
            <th className="pr-3 font-semibold">Ville</th>
            <th className="pr-3 text-right font-semibold">Encaissé en {today.slice(0, 4)}</th>
            <th className="pr-3 text-right font-semibold">Te doit</th>
            <th className="pr-3 text-right font-semibold">Dernière activité</th>
            <RowMenuHead />
          </tr>
        </thead>
        <tbody>
          {shown.map((c) => {
            const sum = summaries.get(c.id)
            return (
              <tr key={c.id} onClick={() => openClient(c.id)} className="group cursor-pointer border-b border-[var(--border)] hover:bg-[var(--bg-hover)]">
                <td className="py-2 pr-3">
                  <span className="font-medium">{clientDisplayName(c)}</span>
                  {c.kind === 'particulier' && <span className="ml-2 text-xs text-[var(--fg-muted)]">Particulier</span>}
                </td>
                <td className="pr-3 text-[var(--fg-muted)]">{c.city}</td>
                <td className="pr-3 text-right tabular-nums">{sum && sum.collectedYearCents > 0 ? formatEuros(sum.collectedYearCents) : <span className="text-[var(--fg-muted)]">—</span>}</td>
                <td className={cn('pr-3 text-right tabular-nums', sum && sum.lateCents > 0 && 'font-medium text-red-500')}>
                  {sum && sum.dueCents > 0 ? formatEuros(sum.dueCents) : <span className="text-[var(--fg-muted)]">—</span>}
                </td>
                <td className="pr-3 text-right text-[var(--fg-muted)]">{sum?.lastActivity ? formatDateFr(sum.lastActivity) : '—'}</td>
                <RowMenu
                  label={clientDisplayName(c)}
                  actions={[
                    { label: 'Ouvrir', onClick: () => openClient(c.id) },
                    { label: 'Modifier les coordonnées', onClick: () => setEditing({ kind: 'client', id: c.id }) },
                    {
                      label: 'Supprimer', danger: true,
                      onClick: async () => {
                        if (!(await askConfirm(`Supprimer le client « ${clientDisplayName(c)} » ?`))) return
                        runRowAction(async () => { const problem = await deleteClient(c.id); rowToast(problem ?? 'Client supprimé.') })
                      },
                    },
                  ]}
                />
              </tr>
            )
          })}
        </tbody>
      </table>
      {shown.length === 0 && (clients.length === 0
        ? <EmptyState icon={<Users size={24} />} title="Aucun client pour le moment" hint="Ajoute tes clients pour les retrouver dans tes devis et tes factures." action={{ label: 'Nouveau client', onClick: () => setEditing({ kind: 'client', id: null }) }} />
        : <p className="py-4 text-sm text-[var(--fg-muted)]">Aucun client ne correspond.</p>)}
      {form}
    </div>
  )
}

// ───────────────────────── Prestations ─────────────────────────

function ServiceForm({ initial, isNew, onClose }: { initial: Service; isNew: boolean; onClose: () => void }) {
  const saveService = useApp((s) => s.saveService)
  const deleteService = useApp((s) => s.deleteService)
  const [s, setS] = useState<Service>(initial)
  const [price, setPrice] = useState(isNew ? '' : centsToInput(initial.unit_price_cents))
  const cents = parseEuros(price)
  const valid = s.label.trim() !== '' && cents !== null
  const done = async (patch: Partial<Service> = {}) => {
    await saveService({ ...s, unit_price_cents: cents ?? 0, ...patch })
    onClose()
  }

  return (
    <Modal title={isNew ? 'Nouveau tarif' : s.label || 'Tarif'} onClose={onClose}>
      <Row label="Libellé"><input className={field} value={s.label} onChange={(e) => setS({ ...s, label: e.target.value })} /></Row>
      <Row label="Description (reprise sur les devis)">
        <textarea className={field + ' h-24'} value={s.description} onChange={(e) => setS({ ...s, description: e.target.value })} />
      </Row>
      <div className="grid grid-cols-2 gap-x-4">
        <Row label="Prix unitaire HT (€)" hint={price !== '' && cents === null ? undefined : 'Pas de TVA : tu es en franchise.'}>
          <input className={field} value={price} placeholder="450,00" onChange={(e) => setPrice(e.target.value)} />
          {price !== '' && cents === null && <span className="mt-1 block text-xs text-red-500">Montant invalide (exemple : 450 ou 450,50).</span>}
        </Row>
        <Row label="Unité">
          <select className={field} value={s.unit} onChange={(e) => setS({ ...s, unit: e.target.value })}>
            {[...new Set([...UNITS, s.unit])].map((u) => <option key={u} value={u}>{u}</option>)}
          </select>
        </Row>
      </div>
      <div className="mt-4 flex items-center gap-2">
        <button className={primary} disabled={!valid} onClick={() => void done()}>Enregistrer</button>
        <button className={secondary} onClick={onClose}>Annuler</button>
        <div className="flex-1" />
        {!isNew && (
          <button
            className={secondary + ' text-red-500'}
            title="Les devis et factures déjà faits gardent leurs lignes."
            onClick={async () => {
              if (await askConfirm(`Supprimer le tarif « ${s.label || 'sans libellé'} » ? Les devis et factures déjà faits ne changent pas.`)) {
                void deleteService(s.id).then(onClose)
              }
            }}
          >
            Supprimer
          </button>
        )}
      </div>
    </Modal>
  )
}

/** La liste des tarifs. `embedded` : affichée dans les Réglages (« Mes tarifs »), sous le titre de la page. */
export function ServicesView({ embedded = false }: { embedded?: boolean }) {
  const { services, editing, setEditing, deleteService } = useApp()
  const [query, setQuery] = useState('')
  const q = normalize(query).trim()
  const shown = services
    .filter((s) => q === '' || normalize(`${s.label} ${s.description}`).includes(q))
    .sort((a, b) => a.label.localeCompare(b.label, 'fr'))
  const edited = editing?.kind === 'service' ? (editing.id ? services.find((s) => s.id === editing.id) : newService()) : undefined

  return (
    <div className={embedded ? '' : 'mx-auto max-w-5xl px-12 py-10'}>
      {embedded
        ? (
          <div className="mb-3 flex items-center gap-2">
            {services.length > 5 && <SearchField className="w-64 max-w-full" placeholder="Rechercher un tarif…" label="Rechercher dans mes tarifs" value={query} onChange={setQuery} />}
            <div className="flex-1" />
            <button className="btn btn-primary flex items-center gap-1 whitespace-nowrap" onClick={() => setEditing({ kind: 'service', id: null })}><Plus size={14} /> Nouveau tarif</button>
          </div>
        )
        : <Toolbar title="Mes tarifs" query={query} setQuery={setQuery} newLabel="Nouveau tarif" onNew={() => setEditing({ kind: 'service', id: null })} />}
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="border-b border-[var(--border)] text-left text-xs text-[var(--fg-muted)]">
            <th className="py-2 pr-3 font-semibold">Prestation</th>
            <th className="pr-3 font-semibold">Description</th>
            <th className="pr-3 text-right font-semibold">Prix HT</th>
            <th className="font-semibold">Unité</th>
            <RowMenuHead />
          </tr>
        </thead>
        <tbody>
          {shown.map((s) => (
            <tr key={s.id} onClick={() => setEditing({ kind: 'service', id: s.id })} className={cn('group cursor-pointer border-b border-[var(--border)] hover:bg-[var(--bg-hover)]', '')}>
              <td className="py-2 pr-3 font-medium">{s.label || 'Sans libellé'}</td>
              <td className="max-w-xs truncate pr-3 text-[var(--fg-muted)]">{s.description}</td>
              <td className="pr-3 text-right tabular-nums">{formatEuros(s.unit_price_cents)}</td>
              <td>{s.unit}</td>
              <RowMenu
                label={s.label || 'ce tarif'}
                actions={[
                  { label: 'Ouvrir', onClick: () => setEditing({ kind: 'service', id: s.id }) },
                  {
                    label: 'Supprimer', danger: true,
                    onClick: async () => {
                      if (await askConfirm(`Supprimer le tarif « ${s.label || 'sans libellé'} » ? Les devis et factures déjà faits ne changent pas.`)) runRowAction(() => deleteService(s.id), 'Tarif supprimé.')
                    },
                  },
                ]}
              />
            </tr>
          ))}
        </tbody>
      </table>
      {shown.length === 0 && (services.length === 0
        ? <EmptyState icon={<Briefcase size={24} />} title="Aucun tarif pour le moment" hint="Tes prestations et leurs prix, à reprendre en un clic dans tes devis." action={{ label: 'Nouveau tarif', onClick: () => setEditing({ kind: 'service', id: null }) }} />
        : <p className="py-4 text-sm text-[var(--fg-muted)]">Aucun tarif ne correspond.</p>)}
      {edited && <ServiceForm key={edited.id} initial={edited} isNew={!editing?.id} onClose={() => setEditing(null)} />}
    </div>
  )
}
