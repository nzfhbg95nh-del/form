import { useCallback, useEffect, useRef, useState } from 'react'
import {
  BellRing, Briefcase, Building2, ChefHat, Download, FileInput, FolderOpen, Gauge, Monitor, Receipt, ScrollText, SearchX, ShieldCheck, SlidersHorizontal, Sparkles, Trash2, X,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { ServicesView } from '@/components/BusinessViews'
import { CompanySettings } from '@/components/CompanySettings'
import { InterfaceSettings } from '@/components/InterfaceSettings'
import { LibrarySettings } from '@/biblio/components/LibrarySettings'
import { NotionImport } from '@/components/NotionImport'
import { SearchField } from '@/components/SearchFilters'
import { GeneralSettings } from '@/components/SettingsView'
import { SettingsHeader, unsavedSettings } from '@/components/SettingsUi'
import { askConfirm } from '@/lib/confirm'
import { foldText, searchSettings, SETTINGS_GROUPS, settingsItem, type SettingsEntry } from '@/lib/settingsNav'
import { useApp, type SettingsPageId } from '@/store/app'
import { useLibrary } from '@/biblio/store/library.ts'
import { useTrash } from '@/biblio/store/trash.ts'

const ICONS: Record<SettingsPageId, LucideIcon> = {
  preferences: SlidersHorizontal,
  backup: ShieldCheck,
  computer: Monitor,
  identity: Building2,
  services: Briefcase,
  billing: Receipt,
  taxes: Gauge,
  reminders: BellRing,
  cgv: ScrollText,
  'library-folder': FolderOpen,
  'library-download': Download,
  'library-ai': Sparkles,
  'library-clean': Trash2,
  recipes: ChefHat,
  notion: FileInput,
}

/** Le contenu d'une entrée des Réglages. */
function PageBody({ page }: { page: SettingsPageId }) {
  switch (page) {
    case 'preferences': return <InterfaceSettings />
    case 'backup': return <GeneralSettings part="backup" />
    case 'computer': return <GeneralSettings part="computer" />
    case 'identity': case 'billing': case 'taxes': case 'reminders': case 'cgv': return <CompanySettings panel={page} />
    case 'library-folder': return <LibrarySettings part="folder" />
    case 'library-download': return <LibrarySettings part="download" />
    case 'library-ai': return <LibrarySettings part="ai" />
    case 'library-clean': return <LibrarySettings part="clean" />
    case 'recipes': return <LibrarySettings part="recipes" />
    case 'notion': return <NotionImport />
    case 'services': return <ServicesView embedded />
  }
}

/** Les parties de « Mon entreprise » (et celles de la bibliothèque) gardent le même composant d'une entrée à l'autre : une saisie pas encore enregistrée n'est pas perdue. */
const bodyKey = (page: SettingsPageId) =>
  ['identity', 'billing', 'taxes', 'reminders', 'cgv'].includes(page) ? 'company' : page.startsWith('library-') || page === 'recipes' ? 'library' : page

/** Fait défiler jusqu'au réglage trouvé et le fait clignoter (la page peut mettre un instant à se charger : on réessaie un peu). */
function revealSetting(container: HTMLElement | null, text: string, tries = 8) {
  if (!container) return
  const target = foldText(text)
  const candidates = container.querySelectorAll<HTMLElement>('[data-setting], h1, h2, h3, label > span')
  const found = Array.from(candidates).find((el) => foldText(el.dataset.setting ?? el.textContent ?? '').startsWith(target))
  if (!found) {
    if (tries > 0) window.setTimeout(() => revealSetting(container, text, tries - 1), 80)
    return
  }
  found.scrollIntoView({ block: 'center', behavior: 'smooth' })
  found.classList.remove('settings-flash')
  void found.offsetWidth // relance l'animation si on clique deux fois de suite
  found.classList.add('settings-flash')
}

/** Les Réglages, dans une grande fenêtre par-dessus l'appli, comme les paramètres de Notion. */
export function SettingsPage() {
  const target = useApp((s) => s.settingsTarget)
  const clearTarget = useApp((s) => s.clearSettingsTarget)
  const closeNow = useApp((s) => s.closeSettings)
  // Une saisie pas encore enregistrée dans Mon entreprise : on demande avant de la perdre.
  const close = useCallback(async () => {
    if (unsavedSettings.dirty && !(await askConfirm('Fermer les réglages sans enregistrer tes modifications ?'))) return
    closeNow()
  }, [closeNow])
  const [page, setPage] = useState<SettingsPageId>(target?.page ?? 'preferences')
  const [query, setQuery] = useState('')
  const content = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  // Petites pastilles dans la colonne : « ! » si le dossier de la bibliothèque est introuvable, le nombre d'images à la corbeille.
  const folderProblem = useLibrary((s) => s.root.trim() === '' || (!!s.layout && !s.layout.exists))
  const trashCount = useTrash((s) => s.count)
  useEffect(() => {
    void Promise.resolve(useLibrary.getState().init()).catch(() => undefined)
    void Promise.resolve(useTrash.getState().refresh()).catch(() => undefined)
  }, [])
  const badges: Partial<Record<SettingsPageId, { text: string; alert?: boolean }>> = {}
  if (folderProblem) badges['library-folder'] = { text: '!', alert: true }
  if (trashCount > 0) badges['library-clean'] = { text: new Intl.NumberFormat('fr-FR').format(trashCount) }

  // Un lien venu d'ailleurs (« Ouvrir les réglages » sur le tableau de bord…) ouvre la bonne entrée.
  useEffect(() => {
    if (!target) return
    setPage(target.page)
    setQuery('')
    clearTarget()
  }, [target, clearTarget])

  useEffect(() => { panel.current?.focus() }, [])

  // On remonte en haut quand on change de page.
  useEffect(() => { content.current?.scrollTo({ top: 0 }) }, [page])

  // Échap : efface la recherche, sinon ferme. Pas si une autre fenêtre (confirmation…) ou un menu est ouvert par-dessus.
  const onKey = useCallback((e: KeyboardEvent) => {
    if (e.key !== 'Escape') return
    if (document.querySelectorAll('.form-overlay').length > 1) return
    if (document.querySelector('[role="menu"], [role="listbox"]')) return
    if (query) setQuery('')
    else void close()
  }, [query, close])
  useEffect(() => {
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onKey])

  const go = async (id: SettingsPageId) => {
    // Quitter Mon entreprise efface une saisie pas encore enregistrée : on demande d'abord.
    if (bodyKey(id) !== bodyKey(page) && unsavedSettings.dirty && !(await askConfirm('Quitter cette page sans enregistrer tes modifications ?'))) return
    setPage(id)
    setQuery('')
  }
  const openResult = async (e: SettingsEntry) => {
    await go(e.page)
    const anchor = e.anchor ?? e.label
    if (anchor !== settingsItem(e.page).title) window.setTimeout(() => revealSetting(content.current, anchor), 60)
  }

  const results = query.trim() ? searchSettings(query) : null
  const item = settingsItem(page)

  return (
    <div className="form-overlay fixed inset-0 z-40 flex items-center justify-center p-4" onMouseDown={() => void close()}>
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label="Réglages"
        tabIndex={-1}
        className="form-dialog settings-window outline-none"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <nav aria-label="Réglages" className="settings-nav">
          <div className="px-3 pb-2 pt-3">
            <SearchField value={query} onChange={setQuery} placeholder="Chercher un réglage" className="w-full" />
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-4">
            {SETTINGS_GROUPS.map((g) => (
              <div key={g.title} className="mt-3 first:mt-1">
                <div className="px-2 pb-1 text-xs font-medium text-[var(--fg-muted)]">{g.title}</div>
                {g.items.map((it) => {
                  const Icon = ICONS[it.id]
                  return (
                    <button key={it.id} className="settings-nav-item" aria-current={!results && page === it.id ? 'page' : undefined} onClick={() => void go(it.id)}>
                      <Icon size={16} />
                      <span className="min-w-0 flex-1 truncate">{it.label}</span>
                      {badges[it.id] && (
                        <span
                          className="shrink-0 rounded-full px-1.5 text-[11px] font-medium leading-[18px]"
                          style={badges[it.id]!.alert ? { background: 'var(--red)', color: '#fff' } : { background: 'color-mix(in srgb, var(--fg) 9%, transparent)', color: 'var(--fg-muted)' }}
                          aria-label={badges[it.id]!.alert ? 'Dossier introuvable' : `${badges[it.id]!.text} à la corbeille`}
                        >
                          {badges[it.id]!.text}
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
            ))}
          </div>
        </nav>

        <div className="relative min-w-0 flex-1">
          <button
            className="absolute right-7 top-3 z-10 flex h-7 w-7 items-center justify-center rounded-lg text-[var(--fg-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--fg)]"
            onClick={() => void close()}
            aria-label="Fermer les réglages"
            title="Fermer (Échap)"
          >
            <X size={16} />
          </button>
          <div ref={content} className="h-full overflow-y-auto">
            <div className="mx-auto max-w-[760px] px-14 pb-16 pt-12">
              {results ? (
                <SearchResults query={query} results={results} onOpen={(e) => void openResult(e)} />
              ) : (
                <>
                  <SettingsHeader title={item.title} subtitle={item.subtitle} />
                  <PageBody key={bodyKey(page)} page={page} />
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

/** Ce que la recherche a trouvé, rangé par page. */
function SearchResults({ query, results, onOpen }: { query: string; results: SettingsEntry[]; onOpen: (e: SettingsEntry) => void }) {
  if (results.length === 0) {
    return (
      <div className="flex flex-col items-center pt-24 text-center">
        <SearchX size={28} className="text-[var(--fg-muted)]" />
        <p className="mt-3 text-sm font-medium">Aucun réglage pour « {query.trim()} »</p>
        <p className="mt-1 text-sm text-[var(--fg-muted)]">Essaie un autre mot, par exemple « thème », « IBAN » ou « sauvegarde ».</p>
      </div>
    )
  }
  return (
    <>
      <SettingsHeader title="Résultats" subtitle={`${results.length} réglage${results.length > 1 ? 's' : ''} pour « ${query.trim()} »`} />
      <ul className="-mx-2">
        {results.map((r) => {
          const it = settingsItem(r.page)
          const Icon = ICONS[r.page]
          const group = SETTINGS_GROUPS.find((g) => g.items.includes(it))?.title
          return (
            <li key={r.page + r.label}>
              <button className="flex w-full items-center gap-3 rounded-lg px-2 py-2.5 text-left hover:bg-[var(--bg-hover)]" onClick={() => onOpen(r)}>
                <Icon size={16} className="shrink-0 text-[var(--fg-muted)]" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm">{r.label}</span>
                  <span className="block truncate text-xs text-[var(--fg-muted)]">{group} › {it.label}</span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </>
  )
}
