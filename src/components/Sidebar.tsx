import { useEffect, useRef, useState } from 'react'
import { useBlockMove } from '@/store/blockMove'
import {
  Banknote, CheckSquare, ChefHat, ChevronDown, FileSignature, Images, LayoutDashboard, LayoutGrid, Map as MapIcon, FolderOpen, ChevronRight, Database, FileText, MoreHorizontal, Moon, Pin, Plus, Search, Settings, Sun, Trash2, Users, Home, RotateCw } from 'lucide-react'
import { LibraryStatus } from '@/biblio/components/LibraryStatus'
import { recentBoards } from '@/biblio/lib/moodboardList'
import { useGrid } from '@/biblio/store/grid'
import { useLibraryNav, type LibraryPageId } from '@/biblio/store/nav'
import { AppMenu } from '@/components/AppMenu'
import { PageMenu } from '@/components/PageMenu'
import { isSystemDatabase, parseSchema } from '@/lib/database'
import { pinnedPages } from '@/lib/pinned'
import { childrenOf, type DropZone } from '@/lib/tree'
import { PAGE_TEMPLATES } from '@/lib/templates'
import { cn } from '@/lib/utils'
import { useApp, type View } from '@/store/app'
import type { ObjectRow } from '@/lib/types'
import { Icon } from '@/components/Icon'

function Item({ active, onClick, onNewTab, reload, children }: { active?: boolean; onClick: () => void; onNewTab?: (x: number, y: number) => void; reload?: string; children: React.ReactNode }) {
  return (
    <button
      // Aller ailleurs depuis la barre latérale referme la vue détail d'une image (sinon elle resterait par-dessus, ex. Carte → Tout).
      onClick={() => {
        if (useGrid.getState().openId) useGrid.getState().open(null)
        onClick()
      }}
      onContextMenu={onNewTab ? (e) => { e.preventDefault(); onNewTab(e.clientX, e.clientY) } : undefined}
      className={cn(
        'group flex w-full select-none items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm hover:bg-[var(--bg-hover)]',
        active && 'bg-[var(--bg-hover)] font-semibold shadow-[var(--shadow-soft)]',
      )}
    >
      {children}
      {/* Sur la page déjà ouverte, une petite flèche apparaît au survol : un clic recharge la page (ex. nouvel ordre des images). */}
      {reload && active && <RotateCw size={13} aria-label={reload} className="ml-auto shrink-0 opacity-0 transition-opacity group-hover:opacity-60" />}
    </button>
  )
}

/** Contenu qui se replie en glissant (la hauteur s'anime de pleine à zéro) au lieu de disparaître d'un coup. */
function Collapse({ open, children }: { open: boolean; children: React.ReactNode }) {
  return (
    <div className="grid transition-[grid-template-rows,opacity] duration-200 ease-[var(--ease-out-soft)]" style={{ gridTemplateRows: open ? '1fr' : '0fr', opacity: open ? 1 : 0 }} inert={!open}>
      <div className="min-h-0 overflow-hidden">{children}</div>
    </div>
  )
}

/** Titre de section qu'on peut replier d'un clic (état gardé d'une fois sur l'autre). */
function CollapsibleLabel({ id, collapsed, toggle, children }: { id: string; collapsed: boolean; toggle: (id: string) => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-expanded={!collapsed}
      onClick={() => toggle(id)}
      className="group flex w-full items-center gap-1 px-2 pb-1 pt-4 text-left text-xs font-semibold text-[var(--fg-muted)] hover:text-[var(--fg)]"
    >
      {children}
      {/* La flèche suit le texte : toujours visible quand la section est repliée (on voit qu'il y a quelque chose à ouvrir), au survol sinon. */}
      <ChevronRight size={11} className={'shrink-0 transition-all ' + (collapsed ? 'opacity-100' : 'rotate-90 opacity-0 group-hover:opacity-100')} />
    </button>
  )
}

function PageIcon({ page }: { page: ObjectRow }) {
  if (page.icon) return <Icon value={page.icon} size={16} />
  if (page.type === 'moodboard') return <Images size={14} className="shrink-0 text-[var(--fg-muted)]" />
  return page.type === 'database'
    ? <Database size={14} className="shrink-0 text-[var(--fg-muted)]" />
    : <FileText size={14} className="shrink-0 text-[var(--fg-muted)]" />
}

interface DragState {
  dragId: string | null
  over: { id: string; zone: DropZone } | null
}

type OpenMenu = (id: string, x: number, y: number) => void

/** Clic sur une page : normal = ouvrir ; Ctrl+clic = nouvel onglet ; Alt+clic = aperçu latéral. */
function useOpenHandlers(id: string) {
  const { select, openPeek } = useApp()
  return {
    onClick: (e: React.MouseEvent) => {
      if (e.altKey) openPeek(id)
      else if (e.ctrlKey || e.metaKey) select(id, { newTab: true })
      else select(id)
    },
    onAuxClick: (e: React.MouseEvent) => {
      if (e.button === 1) { e.preventDefault(); select(id, { newTab: true }) }
    },
  }
}

function RenameInput({ page }: { page: ObjectRow }) {
  const { update, setRenaming } = useApp()
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => {
    ref.current?.focus()
    ref.current?.select()
  }, [])
  const done = (save: boolean) => {
    if (save && ref.current && ref.current.value !== page.title) void update(page.id, { title: ref.current.value })
    setRenaming(null)
  }
  return (
    <input
      ref={ref}
      defaultValue={page.title}
      placeholder="Nouvelle page"
      onBlur={() => done(true)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') done(true)
        else if (e.key === 'Escape') done(false)
      }}
      className="min-w-0 flex-1 rounded border border-[var(--accent)] bg-[var(--bg)] px-1 text-sm outline-none"
    />
  )
}

function TreeItem({
  page, depth, drag, setDrag, openMenu,
}: {
  page: ObjectRow
  depth: number
  drag: DragState
  setDrag: (d: DragState) => void
  openMenu: OpenMenu
}) {
  const { objects, selectedId, view, expanded, toggleExpanded, createPage, move, renamingId, pinned } = useApp()
  const handlers = useOpenHandlers(page.id)
  // Un bloc (une image…) glissé depuis une page : on peut le déposer sur une autre page de la liste, il y est déplacé (Alt : copié).
  const blockDrag = useBlockMove((s) => s.dragging)
  const [blockOver, setBlockOver] = useState(false)
  const canTakeBlock = !!blockDrag && page.type === 'page' && page.id !== blockDrag.from
  // Les moodboards ne se rangent pas dans « Pages » : ils vivent dans Bibliothèque > Moodboards.
  const kids = childrenOf(objects, page.id).filter((o) => o.type !== 'moodboard')
  const open = !!expanded[page.id]
  const active = view === 'page' && selectedId === page.id
  const over = drag.over?.id === page.id ? drag.over.zone : null

  const zoneAt = (e: React.DragEvent<HTMLDivElement>): DropZone => {
    const r = e.currentTarget.getBoundingClientRect()
    const y = (e.clientY - r.top) / r.height
    return y < 0.25 ? 'before' : y > 0.75 ? 'after' : 'into'
  }

  return (
    <div>
      <div
        draggable={renamingId !== page.id}
        onContextMenu={(e) => { e.preventDefault(); openMenu(page.id, e.clientX, e.clientY) }}
        onDragStart={(e) => {
          e.dataTransfer.effectAllowed = 'move'
          e.dataTransfer.setData('text/plain', page.id)
          setDrag({ dragId: page.id, over: null })
        }}
        onDragEnd={() => setDrag({ dragId: null, over: null })}
        onDragOver={(e) => {
          if (canTakeBlock) {
            e.preventDefault()
            setBlockOver(true)
            return
          }
          if (!drag.dragId || drag.dragId === page.id) return
          e.preventDefault()
          const zone = zoneAt(e)
          if (drag.over?.id !== page.id || drag.over.zone !== zone) setDrag({ ...drag, over: { id: page.id, zone } })
        }}
        onDragLeave={() => setBlockOver(false)}
        onDrop={(e) => {
          e.preventDefault()
          setBlockOver(false)
          if (canTakeBlock) {
            void blockDrag.drop(page.id)
            return
          }
          if (drag.dragId) void move(drag.dragId, page.id, zoneAt(e))
          setDrag({ dragId: null, over: null })
        }}
        className={cn(
          'group relative flex items-center gap-1 rounded py-1 pr-1 text-sm hover:bg-[var(--bg-hover)]',
          active && 'bg-[var(--bg-hover)] font-medium',
          (over === 'into' || (blockOver && canTakeBlock)) && 'outline outline-2 outline-[var(--accent)]',
        )}
        style={{ paddingLeft: 4 + depth * 14 }}
      >
        {over === 'before' && <div className="absolute inset-x-0 top-0 h-0.5 bg-[var(--accent)]" />}
        {over === 'after' && <div className="absolute inset-x-0 bottom-0 h-0.5 bg-[var(--accent)]" />}
        {pinned.includes(page.id) && <Pin size={11} aria-label="Épinglée" className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rotate-45 text-[var(--fg-muted)] transition-opacity group-hover:opacity-0" />}
        <button
          aria-label={open ? 'Replier' : 'Déplier'}
          onClick={() => toggleExpanded(page.id)}
          className={cn('rounded p-0.5 hover:bg-[var(--border)]', kids.length === 0 && 'invisible')}
        >
          <ChevronRight size={14} className={cn('transition-transform', open && 'rotate-90')} />
        </button>
        {renamingId === page.id ? (
          <>
            <PageIcon page={page} />
            <RenameInput page={page} />
          </>
        ) : (
          <button {...handlers} className="flex min-w-0 flex-1 items-center gap-2 text-left">
            <PageIcon page={page} />
            <span className="truncate">{page.title || 'Nouvelle page'}</span>
          </button>
        )}
        {page.type === 'page' && (
          <button
            title="Ajouter une sous-page"
            onClick={() => void createPage(page.id)}
            className="rounded p-0.5 opacity-0 hover:bg-[var(--border)] group-hover:opacity-100"
          >
            <Plus size={14} />
          </button>
        )}
        <button
          title="Plus d'actions"
          onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); openMenu(page.id, r.left, r.bottom + 4) }}
          className="rounded p-0.5 opacity-0 hover:bg-[var(--border)] group-hover:opacity-100"
        >
          <MoreHorizontal size={14} />
        </button>
      </div>
      {open && kids.map((k) => <TreeItem key={k.id} page={k} depth={depth + 1} drag={drag} setDrag={setDrag} openMenu={openMenu} />)}
    </div>
  )
}

function ShortcutItem({ page, nested = false, openMenu }: { page: ObjectRow; nested?: boolean; openMenu: OpenMenu }) {
  const { selectedId, view, renamingId } = useApp()
  const handlers = useOpenHandlers(page.id)
  const cls = cn(
    'flex w-full items-center gap-2 rounded px-2 py-1 text-left text-sm hover:bg-[var(--bg-hover)]',
    nested && 'pl-8 text-[13px] text-[var(--fg-soft)]',
    view === 'page' && selectedId === page.id && 'bg-[var(--bg-hover)] font-medium text-[var(--fg)]',
  )
  // Les moodboards ne sont pas dans l'arbre des pages : on les renomme ici même.
  if (nested && renamingId === page.id) {
    return (
      <div className={cls}>
        <PageIcon page={page} />
        <RenameInput page={page} />
      </div>
    )
  }
  return (
    <button {...handlers} onContextMenu={(e) => { e.preventDefault(); openMenu(page.id, e.clientX, e.clientY) }} className={cls}>
      <PageIcon page={page} />
      <span className="truncate">{page.title || 'Nouvelle page'}</span>
    </button>
  )
}

const SIDEBAR_KEY = 'form-sidebar-width'
const SIDEBAR_MIN = 200
const SIDEBAR_MAX = 520
const SIDEBAR_DEFAULT = 256

/** La largeur de la barre latérale, qu'on règle en tirant son bord droit (retenue d'une fois sur l'autre ; double-clic = largeur de départ). */
function useSidebarWidth() {
  const [width, setWidth] = useState(() => {
    try {
      const n = Number(localStorage.getItem(SIDEBAR_KEY))
      if (n >= SIDEBAR_MIN && n <= SIDEBAR_MAX) return n
    } catch { /* largeur par défaut */ }
    return SIDEBAR_DEFAULT
  })
  const save = (n: number) => { try { localStorage.setItem(SIDEBAR_KEY, String(n)) } catch { /* sans importance */ } }
  const startDrag = (e: React.PointerEvent<HTMLElement>) => {
    e.preventDefault()
    const left = (e.currentTarget.parentElement as HTMLElement).getBoundingClientRect().left
    let last = width
    const move = (ev: PointerEvent) => { last = Math.round(Math.min(SIDEBAR_MAX, Math.max(SIDEBAR_MIN, ev.clientX - left))); setWidth(last) }
    const up = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
      save(last)
    }
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }
  const reset = () => { setWidth(SIDEBAR_DEFAULT); save(SIDEBAR_DEFAULT) }
  return { width, startDrag, reset }
}

export function Sidebar() {
  const { width, startDrag, reset } = useSidebarWidth()
  const {
    objects, view, show, createPage, createDatabase, createTasks, createMoodboard, createFromTemplate, openViewTab, setSearch, openRecipes, selectedId, theme, toggleTheme, pinned, settingsOpen, openSettings,
  } = useApp()
  // Bibliothèque : la page ouverte, et si un tableau est ouvert (il compte alors comme « Collections »).
  const libPage = useLibraryNav((s) => s.page)
  const goLibrary = useLibraryNav((s) => s.go)
  const openedCollection = useGrid((s) => !!s.filters.collection)
  const setLibFilters = useGrid((s) => s.setFilters)
  const reshuffleLibrary = useGrid((s) => s.reshuffle)
  const [newMenu, setNewMenu] = useState(false)
  const [menu, setMenu] = useState<{ id: string; x: number; y: number } | null>(null)
  // Clic droit sur un écran de la barre latérale : « Ouvrir dans un nouvel onglet ».
  const [tabMenu, setTabMenu] = useState<{ x: number; y: number; view: View; lib?: LibraryPageId } | null>(null)
  const newTabMenu = (view: View, lib?: LibraryPageId) => (x: number, y: number) => setTabMenu({ x, y, view, lib })
  const [drag, setDrag] = useState<DragState>({ dragId: null, over: null })
  const live = objects.filter((o) => !o.deleted_at && (o.type === 'page' || o.type === 'database' || o.type === 'moodboard') && !isSystemDatabase(o))
  const roots = childrenOf(objects, null).filter((o) => o.type !== 'moodboard')
  const recipesDb = objects.find((o) => o.type === 'database' && !o.deleted_at && parseSchema(o.properties).kind === 'recipes')
  const favorites = live.filter((o) => o.is_favorite)
  const pinnedList = pinnedPages(pinned, live)
  const boards = recentBoards(objects, 5)
  const recents = live.filter((o) => o.type !== 'moodboard').sort((a, b) => b.updated_at.localeCompare(a.updated_at)).slice(0, 5)
  const openMenu: OpenMenu = (id, x, y) => setMenu({ id, x, y })
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>(() => {
    try { return JSON.parse(localStorage.getItem('form-sidebar-collapsed') ?? '{}') } catch { return {} }
  })
  const toggleSection = (id: string) => {
    const next = { ...collapsed, [id]: !collapsed[id] }
    setCollapsed(next)
    try { localStorage.setItem('form-sidebar-collapsed', JSON.stringify(next)) } catch { /* sans importance */ }
  }

  return (
    <aside className="relative flex h-full shrink-0 flex-col border-r border-[var(--border)] bg-[var(--bg-side)] p-2" style={{ width }}>
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Largeur de la barre latérale"
        title="Tire pour agrandir ou rétrécir (double-clic : taille de départ)"
        className="group absolute -right-1 top-0 z-30 flex h-full w-2 cursor-col-resize justify-center"
        onPointerDown={startDrag}
        onDoubleClick={reset}
      >
        {/* Zone de saisie de 8 px, mais seul un trait très fin et pâle apparaît au survol. */}
        <span className="h-full w-px bg-transparent transition-colors group-hover:bg-[var(--accent)]/45 group-active:bg-[var(--accent)]/70" />
      </div>
      <AppMenu />
      {tabMenu && (
        <div className="fixed inset-0 z-50" onMouseDown={() => setTabMenu(null)} onContextMenu={(e) => { e.preventDefault(); setTabMenu(null) }}>
          <div
            role="menu"
            className="absolute min-w-48 rounded-md border border-[var(--border)] bg-[var(--bg)] p-1 text-sm shadow-lg"
            style={{ left: tabMenu.x, top: tabMenu.y }}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <button
              role="menuitem"
              autoFocus
              className="flex w-full items-center rounded px-2 py-1.5 text-left hover:bg-[var(--bg-hover)]"
              onClick={() => { openViewTab(tabMenu.view, tabMenu.lib); setTabMenu(null) }}
            >
              Ouvrir dans un nouvel onglet
            </button>
          </div>
        </div>
      )}
      <Item active={view === 'home'} onClick={() => show('home')} onNewTab={newTabMenu('home')}>
        <Home size={14} /> Accueil
      </Item>
      <Item onClick={() => setSearch(true)}>
        <Search size={14} /> Rechercher
        <span className="ml-auto text-xs text-[var(--fg-muted)]">Ctrl+K</span>
      </Item>
      <Item active={view === 'page' && !!recipesDb && selectedId === recipesDb.id} onClick={() => void openRecipes()}>
        <ChefHat size={14} /> Recettes
      </Item>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <CollapsibleLabel id="company" collapsed={!!collapsed.company} toggle={toggleSection}>Mon entreprise</CollapsibleLabel>
        <Collapse open={!collapsed.company}>
        <Item active={view === 'dashboard'} onClick={() => show('dashboard')} onNewTab={newTabMenu('dashboard')}>
          <LayoutDashboard size={14} /> Vue d'ensemble
        </Item>
        <Item active={view === 'clients'} onClick={() => show('clients')} onNewTab={newTabMenu('clients')}>
          <Users size={14} /> Clients
        </Item>
        <Item active={view === 'documents' || view === 'quotes' || view === 'invoices'} onClick={() => show('documents')} onNewTab={newTabMenu('documents')}>
          <FileSignature size={14} /> Devis et factures
        </Item>
        <Item active={view === 'payments'} onClick={() => show('payments')} onNewTab={newTabMenu('payments')}>
          <Banknote size={14} /> Encaissements
        </Item>
          </Collapse>

        <CollapsibleLabel id="library" collapsed={!!collapsed.library} toggle={toggleSection}>Bibliothèque</CollapsibleLabel>
        <Collapse open={!collapsed.library}>
            <Item reload="Mélanger et recharger" active={view === 'library' && libPage === 'all' && !openedCollection} onClick={() => { if (openedCollection) setLibFilters({ collection: null }); reshuffleLibrary(); goLibrary('all'); show('library') }} onNewTab={newTabMenu('library', 'all')}>
              <LayoutGrid size={14} /> Tout
            </Item>
            <Item active={view === 'library' && (libPage === 'collections' || (libPage === 'all' && openedCollection))} onClick={() => { if (openedCollection) setLibFilters({ collection: null }); goLibrary('collections'); show('library') }} onNewTab={newTabMenu('library', 'collections')}>
              <FolderOpen size={14} /> Collections
            </Item>
            {/* Moodboards, puis les 5 derniers changés (la petite flèche les replie) */}
            <div className="group/boards relative">
              <Item active={view === 'library' && libPage === 'moodboards'} onClick={() => { goLibrary('moodboards'); show('library') }} onNewTab={newTabMenu('library', 'moodboards')}>
                <Images size={14} /> Moodboards
              </Item>
              {boards.length > 0 && (
                <button
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-[var(--fg-muted)] opacity-0 hover:bg-[var(--bg-hover)] hover:text-[var(--fg)] focus:opacity-100 group-hover/boards:opacity-100"
                  title={collapsed.boards ? 'Montrer les derniers moodboards' : 'Cacher les derniers moodboards'}
                  aria-label={collapsed.boards ? 'Montrer les derniers moodboards' : 'Cacher les derniers moodboards'}
                  aria-expanded={!collapsed.boards}
                  onClick={() => toggleSection('boards')}
                >
                  <ChevronRight size={13} className={cn('transition-transform', !collapsed.boards && 'rotate-90')} />
                </button>
              )}
            </div>
            {!collapsed.boards && boards.map((b) => <ShortcutItem key={b.id} page={b} nested openMenu={openMenu} />)}
            <Item active={view === 'library' && libPage === 'map'} onClick={() => { goLibrary('map'); show('library') }} onNewTab={newTabMenu('library', 'map')}>
              <MapIcon size={14} /> Carte
            </Item>
            <LibraryStatus />
          </Collapse>

        {favorites.length > 0 && (
          <>
            <CollapsibleLabel id="favorites" collapsed={!!collapsed.favorites} toggle={toggleSection}>Favoris</CollapsibleLabel>
            {!collapsed.favorites && favorites.map((p) => <ShortcutItem key={p.id} page={p} openMenu={openMenu} />)}
          </>
        )}

        {recents.length > 0 && (
          <>
            <CollapsibleLabel id="recents" collapsed={!!collapsed.recents} toggle={toggleSection}>Récentes</CollapsibleLabel>
            {!collapsed.recents && recents.map((p) => <ShortcutItem key={p.id} page={p} openMenu={openMenu} />)}
          </>
        )}

        <CollapsibleLabel id="pages" collapsed={!!collapsed.pages} toggle={toggleSection}>Pages</CollapsibleLabel>
        {/* Les pages épinglées restent tout en haut de la liste, avec une petite punaise. */}
        <div hidden={!!collapsed.pages} onDragLeave={(e) => { if (e.currentTarget === e.target) setDrag({ ...drag, over: null }) }}>
          {pinnedList.map((p) => <TreeItem key={'pin-' + p.id} page={p} depth={0} drag={drag} setDrag={setDrag} openMenu={openMenu} />)}
          {roots.filter((p) => !pinned.includes(p.id)).map((p) => <TreeItem key={p.id} page={p} depth={0} drag={drag} setDrag={setDrag} openMenu={openMenu} />)}
          {roots.length === 0 && pinnedList.length === 0 && <div className="px-2 text-sm text-[var(--fg-muted)]">Aucune page</div>}
        </div>
      </div>

      <div className="relative">
        <div className="flex items-center gap-0.5">
          <div className="min-w-0 flex-1">
            <Item onClick={() => void createPage()}>
              <Plus size={14} /> Nouvelle page
            </Item>
          </div>
          <button
            title="Autres types : base de données, moodboard, modèles…"
            aria-label="Autres types de pages"
            onClick={() => setNewMenu(!newMenu)}
            className="rounded p-1.5 text-[var(--fg-muted)] hover:bg-[var(--bg-hover)]"
          >
            <ChevronDown size={14} />
          </button>
        </div>
        {newMenu && (
          <>
            <div className="fixed inset-0 z-10" onClick={() => setNewMenu(false)} />
            <div className="absolute bottom-full left-0 z-20 mb-1 w-60 rounded-md border border-[var(--border)] bg-[var(--bg)] p-1 shadow-lg">
              <Item onClick={() => { setNewMenu(false); void createMoodboard() }}><Images size={14} /> Moodboard</Item>
              <Item onClick={() => { setNewMenu(false); void createDatabase() }}><Database size={14} /> Base de données</Item>
              <Item onClick={() => { setNewMenu(false); void createTasks() }}><CheckSquare size={14} /> Base de tâches</Item>
              <div className="my-1 border-t border-[var(--border)]" />
              <div className="px-2 pb-0.5 pt-1 text-[11px] font-semibold uppercase text-[var(--fg-muted)]">Modèles (facultatif)</div>
              {PAGE_TEMPLATES.map((t) => (
                <Item key={t.id} onClick={() => { setNewMenu(false); void createFromTemplate(t.id) }}>
                  <Icon value={t.icon} size={14} /> {t.label}
                </Item>
              ))}
            </div>
          </>
        )}
      </div>

      <div className="mt-2 border-t border-[var(--border)] pt-2">
        <Item active={view === 'trash'} onClick={() => show('trash')}>
          <Trash2 size={14} /> Corbeille
        </Item>
        <Item active={settingsOpen} onClick={() => openSettings()}>
          <Settings size={14} /> Réglages
        </Item>
        <Item onClick={toggleTheme}>
          {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
          {theme === 'dark' ? 'Thème clair' : 'Thème sombre'}
        </Item>
      </div>

      {menu && <PageMenu id={menu.id} x={menu.x} y={menu.y} onClose={() => setMenu(null)} />}
    </aside>
  )
}
