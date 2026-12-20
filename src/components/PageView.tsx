import { RecipeVegBanner } from '@/components/RecipeVegBanner'
import { RecipeNutritionPanel } from '@/components/RecipeNutritionPanel'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { BlockNoteEditor } from '@blocknote/core'
import { Database, Images, LayoutTemplate, ListChecks, Pin, Star, Trash2 } from 'lucide-react'
import { PAGE_TEMPLATES } from '@/lib/templates'
import { FindBar } from '@/components/FindBar'
import { addOption } from '@/components/DatabaseView'
import { PropertyEditor } from '@/components/PropertyEditor'
import { RecipeBar, RecipeEmptyHint, RecipeProps } from '@/components/RecipeHeader'
import { RecipeCookView } from '@/components/RecipeCookView'
import { cookView, isEmptyRecipe } from '@/lib/cookView'
import { parseContent } from '@/lib/content'
import { allColumns, cellValue, parseSchema } from '@/lib/database'
import { PageEditor } from '@/components/PageEditor'
import { Backlinks, PageOutline } from '@/components/PageOutline'
import { CoverPicker, coverStyle, IconPicker } from '@/components/PagePickers'
import { useApp } from '@/store/app'
import { Icon } from '@/components/Icon'
import { displayTitle, lastEditText } from '@/lib/lastEdit'
import { PageStyleMenu, pageFontFamily } from '@/components/PageStyleMenu'
import { parsePageStyle } from '@/lib/pageStyle'
import { firstImageUrl } from '@/lib/content'
import { useBlockSel } from '@/store/blockSel'
import { SELECTION_FILL, blockBox } from '@/lib/selectionBox'
import { useLibrary } from '@/biblio/store/library.ts'

type Patch = Parameters<ReturnType<typeof useApp.getState>['update']>[1]

/** Vrai pour une page sans contenu (aucun bloc, ou seulement des lignes vides). */
function isBlankContent(content: string | null): boolean {
  if (!content) return true
  try {
    const blocks = JSON.parse(content) as { type: string; content?: unknown[] }[]
    return blocks.every((b) => b.type === 'paragraph' && (!b.content || b.content.length === 0))
  } catch {
    return false
  }
}

/** L'icône que les recettes recevaient par défaut : elle n'est plus montrée. */
const OLD_RECIPE_ICON = '🍳'

export function PageView({ pageId }: { pageId?: string }) {
  const { objects, selectedId, update, trash, createPage, select, setCell, saveSchema, pinned, togglePin } = useApp()
  const page = objects.find((o) => o.id === (pageId ?? selectedId) && !o.deleted_at)
  const [title, setTitle] = useState('')
  const timer = useRef<number | undefined>(undefined)
  const editorRef = useRef<BlockNoteEditor<never, never, never> | null>(null)
  const titleRef = useRef<HTMLTextAreaElement>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null)
  const [templatesOpen, setTemplatesOpen] = useState(false)
  const [findOpen, setFindOpen] = useState(false)
  const [marquee, setMarquee] = useState<{ x1: number; y1: number; x2: number; y2: number } | null>(null)
  const [lit, setLit] = useState<{ left: number; top: number; width: number; height: number }[]>([])
  const pending = useRef<{ id: string; patch: Patch } | null>(null)
  // Les photos rangées dans la bibliothèque n'ont d'adresse qu'une fois son dossier connu : la page se met à jour à ce moment-là.
  useLibrary((s) => s.root + s.ready)

  // On ne recharge le titre que lorsqu'on change de page, pas à chaque frappe.
  useEffect(() => {
    // Si on quitte une page pendant les 400 ms d'attente, on enregistre tout de suite.
    const p = pending.current
    if (p && p.id !== page?.id) {
      window.clearTimeout(timer.current)
      pending.current = null
      void update(p.id, p.patch)
    }
    setTitle(page?.title ?? '')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page?.id])

  // Comme dans Notion : une page toute neuve s'ouvre avec le curseur dans le titre, prête à être nommée.
  useEffect(() => {
    if (page && page.type !== 'row' && !page.title && isBlankContent(page.content)) requestAnimationFrame(() => titleRef.current?.focus())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page?.id])

  // Ctrl+F : chercher dans la page (la barre de recherche s'ouvre ; Ctrl+F de nouveau la remet sur le champ).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'f') {
        e.preventDefault()
        setFindOpen(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Le champ du titre prend la hauteur de son texte (retour à la ligne automatique), y compris quand la largeur de la page change.
  useLayoutEffect(() => {
    const el = titleRef.current
    if (!el) return
    const fit = () => {
      el.style.height = 'auto'
      el.style.height = `${el.scrollHeight}px`
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(el)
    return () => observer.disconnect()
  }, [title, page?.id])

  // La base « Recettes » de cette page (si c'est une recette).
  function recipeDbOf(p: typeof page) {
    const db = p && p.type === 'row' ? objects.find((o) => o.id === p.parent_id) : undefined
    return db && parseSchema(db.properties).kind === 'recipes' ? db : null
  }

  // Une recette sans couverture prend sa photo comme couverture (une fois, à l'ouverture) : elle se change ensuite dans « Image de couverture ».
  const needsCover = !!page && !page.cover && recipeDbOf(page) !== null
  useEffect(() => {
    if (!page || !needsCover) return
    const url = firstImageUrl(page.content, `${page.id}:${page.updated_at}`)
    if (url) void update(page.id, { cover: url })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page?.id, needsCover])

  // Le mode « En cuisine » des recettes (avant tout retour anticipé : c'est un état React).
  const [cooking, setCookingState] = useState(() => localStorage.getItem('form-recipe-cooking') === '1')

  if (!page) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 text-[var(--fg-muted)]">
        <p>Aucune page sélectionnée.</p>
        <button onClick={() => void createPage()} className="rounded bg-[var(--accent)] px-3 py-1.5 text-sm text-white">
          Créer une page
        </button>
      </div>
    )
  }

  // Enregistrement automatique 400 ms après la dernière frappe.
  const saveLater = (patch: Patch) => {
    // On cumule titre + contenu pour qu'une frappe n'annule jamais l'enregistrement de l'autre.
    pending.current = { id: page.id, patch: { ...(pending.current?.id === page.id ? pending.current.patch : {}), ...patch } }
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      const p = pending.current
      pending.current = null
      if (p) void update(p.id, p.patch)
    }, 400)
  }

  const ui = page.type === 'row' ? parsePageStyle(null) : parsePageStyle(page.properties)

  // Recette : sa photo est sa couverture (bandeau tout en haut) ; la photo qui ouvrait le corps de la page est alors masquée (elle reste dans le contenu).
  // L'icône de poêle à frire, mise par défaut, n'est plus montrée.
  const isRecipe = recipeDbOf(page) !== null
  // « En cuisine » : la recette à lire (ingrédients à gauche, étapes à droite). Choix gardé d'une recette à l'autre ; une recette vide s'ouvre pour l'écrire.
  const setCooking = (on: boolean) => { try { localStorage.setItem('form-recipe-cooking', on ? '1' : '0') } catch { /* sans importance */ } setCookingState(on) }
  const emptyRecipe = isRecipe && isEmptyRecipe(cookView(parseContent(page.content) ?? [], true))
  const showCook = isRecipe && cooking && !emptyRecipe
  const photoInBody = isRecipe && !!page.cover && page.cover === firstImageUrl(page.content, `${page.id}:${page.updated_at}`)
  const shownIcon = isRecipe && page.icon === OLD_RECIPE_ICON ? null : page.icon

  // Chemin de la page : Parent › Sous-parent
  const trail: string[] = []
  const seen = new Set<string>()
  for (let p = objects.find((o) => o.id === page.parent_id); p && !seen.has(p.id); p = objects.find((o) => o.id === p!.parent_id)) {
    seen.add(p.id)
    trail.unshift(p.id)
  }

  // Sélection par rectangle, comme dans Notion : on part d'une zone vide (marge, entre deux blocs) et on glisse.
  // Les blocs touchés sont surlignés, puis sélectionnés dans l'éditeur (Suppr, copier, déplacer… fonctionnent ensuite).
  const blocksIn = (r: { x1: number; y1: number; x2: number; y2: number }) => {
    const left = Math.min(r.x1, r.x2), right = Math.max(r.x1, r.x2), top = Math.min(r.y1, r.y2), bottom = Math.max(r.y1, r.y2)
    const hit: HTMLElement[] = []
    scroller.current?.querySelectorAll<HTMLElement>('.bn-block-outer').forEach((outer) => {
      const content = outer.querySelector<HTMLElement>(':scope > .bn-block > .bn-block-content')
      if (!content) return
      const b = content.getBoundingClientRect()
      if (b.left < right && b.right > left && b.top < bottom && b.bottom > top) hit.push(outer)
    })
    return hit
  }
  // Le surlignage est dessiné par-dessus (l'éditeur réécrit lui-même ses éléments, on ne peut pas y poser de marque).
  const mark = (hit: HTMLElement[]) => {
    setLit(hit.map((el) => {
      return blockBox((el.querySelector(':scope > .bn-block > .bn-block-content') ?? el) as HTMLElement)
    }))
  }
  // Comme dans Notion : un clic dans le vide sous le dernier bloc met le curseur à la fin de la page ; si ce bloc n'est pas du texte
  // (image, moodboard, tableau…), une ligne vide est ajoutée dessous pour pouvoir continuer à écrire.
  const focusEndOfPage = (clientY: number) => {
    const editor = editorRef.current
    if (!editor || ui.locked) return
    const blocks = editor.document as unknown as { id: string; type: string; content?: unknown }[]
    const last = blocks[blocks.length - 1]
    if (!last) return
    const lastEl = scroller.current?.querySelector<HTMLElement>(`.bn-block-outer[data-id="${last.id}"]`)
    if (!lastEl || clientY < lastEl.getBoundingClientRect().bottom) return
    editor.focus()
    if (Array.isArray(last.content)) {
      editor.setTextCursorPosition(last.id as never, 'end')
      return
    }
    editor.insertBlocks([{ type: 'paragraph' }] as never, last.id as never, 'after')
    const created = editor.document[editor.document.length - 1] as unknown as { id: string }
    editor.setTextCursorPosition(created.id as never, 'start')
  }

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const t = e.target as HTMLElement
    if (e.button !== 0 || t.closest('button, input, textarea, select, a, img, [data-ui], .bn-side-menu, .bn-formatting-toolbar, [role="menu"], [role="dialog"], .fixed, .bn-block-content, .bn-inline-content')) return
    useBlockSel.getState().clear()
    drag.current = { x: e.clientX, y: e.clientY, moved: false }
    e.currentTarget.setPointerCapture(e.pointerId)
    e.preventDefault()
  }
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d) return
    if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5) return
    d.moved = true
    const r = { x1: d.x, y1: d.y, x2: e.clientX, y2: e.clientY }
    setMarquee(r)
    mark(blocksIn(r))
  }
  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    // Le clic n'a pas commencé dans une zone vide de la page (un champ, un bouton, un panneau) : rien à faire ici.
    if (!d) return
    drag.current = null
    try { e.currentTarget.releasePointerCapture(e.pointerId) } catch { /* déjà relâché */ }
    if (!d.moved) {
      focusEndOfPage(e.clientY)
      return
    }
    const hit = blocksIn({ x1: d.x, y1: d.y, x2: e.clientX, y2: e.clientY })
    mark([])
    setMarquee(null)
    const editor = editorRef.current
    if (!editor || hit.length === 0) return
    const ids = hit.map((el) => el.getAttribute('data-id')).filter((id): id is string => !!id)
    // Les blocs touchés deviennent la sélection de blocs de la page (Suppr, Ctrl+D, ↑/↓, copier… comme après Échap).
    try {
      editor.focus()
      useBlockSel.getState().set(page.id, ids[0], ids[ids.length - 1])
    } catch { /* sélection impossible : le surlignage disparaît simplement */ }
  }

  // « Premiers pas… » : sur une page toute vide, des raccourcis pour démarrer (comme sur une nouvelle page de Notion). Ils disparaissent dès qu'on écrit.
  const showFirstSteps = page.type === 'page' && !ui.locked && isBlankContent(page.content)
  const fill = (blocks: unknown[]) => {
    const ed = editorRef.current
    if (!ed) return
    ed.replaceBlocks(ed.document as never, blocks as never)
    setTemplatesOpen(false)
    ed.focus()
  }
  const fillWithChild = (kind: 'database' | 'moodboard') => {
    void useApp.getState().createEmbeddedChild(page.id, kind).then((id) => {
      if (id) fill([kind === 'database' ? { type: 'database', props: { dbId: id } } : { type: 'moodboard', props: { boardId: id } }, { type: 'paragraph' }])
    })
  }
  const applyTemplate = (templateId: string) => {
    const tpl = PAGE_TEMPLATES.find((t) => t.id === templateId)
    if (!tpl) return
    if (templateId === 'recette') {
      setTemplatesOpen(false)
      void useApp.getState().createFromTemplate(templateId)
      return
    }
    const next = tpl.title()
    setTitle(next)
    void update(page.id, { title: next, icon: tpl.icon })
    fill(tpl.content)
  }

  return (
    <div className="relative h-full">
    <div
      ref={scroller}
      className="h-full overflow-y-auto"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      {lit.map((b, i) => (
        <div key={i} className="pointer-events-none fixed z-20 rounded-md" style={{ ...b, background: SELECTION_FILL }} />
      ))}
      {marquee && (
        <div
          className="pointer-events-none fixed z-30 border border-[#4da3ff] bg-[#4da3ff]/15"
          style={{ left: Math.min(marquee.x1, marquee.x2), top: Math.min(marquee.y1, marquee.y2), width: Math.abs(marquee.x2 - marquee.x1), height: Math.abs(marquee.y2 - marquee.y1) }}
        />
      )}
      <div className="sticky top-0 z-10 flex items-center gap-2 bg-[var(--bg)]/90 px-4 py-1.5 text-sm backdrop-blur">
        <div className="flex min-w-0 flex-1 items-center gap-1 truncate text-[var(--fg-muted)]">
          {trail.map((id) => {
            const p = objects.find((o) => o.id === id)!
            return (
              <span key={id} className="flex shrink-0 items-center gap-1">
                <button className="flex items-center gap-1 hover:text-[var(--fg)] hover:underline" onClick={() => select(id)}><Icon value={p.icon} size={14} />{displayTitle(p.title)}</button>
                <span>/</span>
              </span>
            )
          })}
          <span className="flex min-w-0 items-center gap-1 text-[var(--fg)]"><Icon value={shownIcon} size={14} /><span className="truncate">{displayTitle(page.title)}</span></span>
          {ui.locked && <span className="ml-2 shrink-0 text-xs">🔒 Verrouillée</span>}
        </div>
        <span className="hidden shrink-0 text-xs text-[var(--fg-muted)] sm:inline">Dernière modification : {lastEditText(page.updated_at)}</span>
        <div className="flex shrink-0 gap-0.5">
          {page.type !== 'row' && <PageStyleMenu page={page} editorRef={editorRef} />}
          <button title={pinned.includes(page.id) ? 'Désépingler de la barre latérale' : 'Épingler en haut de la barre latérale'} aria-pressed={pinned.includes(page.id)} onClick={() => togglePin(page.id)} className="rounded p-1.5 hover:bg-[var(--bg-hover)]">
            <Pin size={16} className={pinned.includes(page.id) ? 'fill-current text-[var(--fg)]' : 'text-[var(--fg-muted)]'} />
          </button>
          <button title="Favori" onClick={() => void update(page.id, { is_favorite: page.is_favorite ? 0 : 1 })} className="rounded p-1.5 hover:bg-[var(--bg-hover)]">
            <Star size={16} className={page.is_favorite ? 'fill-yellow-400 text-yellow-400' : 'text-[var(--fg-muted)]'} />
          </button>
          <button title="Mettre à la corbeille" onClick={() => void trash(page.id)} className="rounded p-1.5 hover:bg-[var(--bg-hover)]">
            <Trash2 size={16} className="text-[var(--fg-muted)]" />
          </button>
        </div>
      </div>
      {page.cover && <div className={(isRecipe ? 'h-44' : 'h-48') + ' w-full'} style={coverStyle(page.cover)} />}
      <div
        className={'page-body mx-auto px-[var(--page-pad)] py-8 ' + (ui.wide ? 'max-w-none' : 'max-w-[900px]') + (ui.small ? ' page-small' : '') + (photoInBody ? ' recipe-cover-on' : '')}
        style={{ '--bn-font-family': pageFontFamily(ui.font), fontFamily: pageFontFamily(ui.font) } as React.CSSProperties}
      >
        <div className="group">
          <div className="mb-2 flex gap-1 text-[var(--fg-muted)] opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100">
            {!ui.locked && <IconPicker value={page.icon} onChange={(icon) => void update(page.id, { icon })} />}
            {!ui.locked && <CoverPicker value={page.cover} onChange={(cover) => void update(page.id, { cover })} />}
          </div>
          {shownIcon && <div className="mb-2"><Icon value={shownIcon} size={64} /></div>}
        {/* Le titre passe à la ligne (un long titre n'est plus coupé) et le champ grandit avec ; pas de vrai retour à la ligne dans un titre. */}
        <textarea
          ref={titleRef}
          rows={1}
          value={title}
          readOnly={ui.locked}
          placeholder="Nouvelle page"
          aria-label="Titre de la page"
          onChange={(e) => {
            const next = e.target.value.replace(/\s*\r?\n\s*/g, ' ')
            setTitle(next)
            saveLater({ title: next })
          }}
          onKeyDown={(e) => {
            // Comme dans Notion : Entrée (ou ↓ en fin de titre) envoie le curseur au début du texte de la page ; jamais de retour à la ligne dans un titre.
            const atEnd = e.currentTarget.selectionStart === e.currentTarget.value.length && e.currentTarget.selectionEnd === e.currentTarget.value.length
            if (e.key === 'Enter' || (e.key === 'ArrowDown' && atEnd && !e.shiftKey)) {
              e.preventDefault()
              if (e.nativeEvent.isComposing) return
              const editor = editorRef.current
              const first = editor?.document[0] as { id: string } | undefined
              if (editor && first) {
                editor.focus()
                editor.setTextCursorPosition(first.id as never, 'start')
              }
            }
          }}
          className="block w-full resize-none overflow-hidden bg-transparent pb-0.5 pt-1 text-4xl font-bold leading-[1.3] outline-none placeholder:text-[var(--fg-muted)]"
        />
        </div>
        {page.type === 'row' && (() => {
          const db = objects.find((o) => o.id === page.parent_id)
          if (!db) return null
          const schema = parseSchema(db.properties)
          // Une recette : une ligne de pastilles sous le titre, puis la barre « Pour N personnes » et « Ajouter à ma semaine ».
          if (isRecipe) return <><RecipeProps page={page} db={db} schema={schema} /><RecipeBar key={page.id} page={page} editorRef={editorRef} cooking={showCook} onCooking={setCooking} canCook={!emptyRecipe} /></>
          return (
            <div className="mt-4 border-b border-[var(--border)] pb-3">
              {allColumns(schema).filter((c) => c.id !== 'title').map((c) => (
                <div key={c.id} className="flex items-start gap-2">
                  <div className="w-40 shrink-0 px-1.5 py-1 text-sm text-[var(--fg-muted)]">{c.name}</div>
                  <div className="min-w-0 flex-1">
                    <PropertyEditor
                      col={c}
                      value={cellValue(page, c)}
                      onChange={(v) => {
                        void setCell(page.id, c.id, v)
                        // « Portions de base » : on déclare pour combien de personnes les quantités écrites sont prévues.
                        const n = Number(v)
                        const editor = editorRef.current
                        if (c.id === 'servings' && editor && Number.isFinite(n) && n > 0) {
                          const block = (editor.document as unknown as { id: string; type: string }[]).find((b) => b.type === 'portions')
                          if (block) editor.updateBlock(block.id as never, { props: { servings: Math.round(n) } } as never)
                        }
                      }}
                      onCreateOption={(label) => {
                        const r = addOption(schema, c.id, label)
                        void saveSchema(db.id, r.schema)
                        return r.optionId
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )
        })()}
        {isRecipe && emptyRecipe && <RecipeEmptyHint page={page} editorRef={editorRef} />}
        {showCook && <RecipeCookView key={`cuisine-${page.id}`} page={page} editorRef={editorRef} />}
        {/* En cuisine, l'éditeur reste là mais caché : il garde le nombre de personnes et les quantités. */}
        <div className={'-mx-[var(--page-pad)]' + (isRecipe ? ' recipe-page' : '') + (showCook ? ' hidden' : '')}>
          <PageEditor key={page.id} editable={!ui.locked} pageId={page.id} initial={page.content} editorRef={editorRef} onChange={(json) => saveLater({ content: json })} />
        </div>
        {isRecipe && <RecipeVegBanner key={`vege-${page.id}`} page={page} />}
        {isRecipe && <RecipeNutritionPanel page={page} />}
        <Backlinks pageId={page.id} />
        <PageOutline content={page.content} />
      </div>
    </div>
    {findOpen && <FindBar onClose={() => setFindOpen(false)} />}
    {showFirstSteps && (
      <div className="first-steps-wrap pointer-events-none absolute inset-x-0 bottom-6 z-10 px-[var(--page-pad)]">
        <div className="pointer-events-auto mx-auto max-w-[900px]">
          <div className="mb-2 text-xs text-[var(--fg-muted)]">Premiers pas…</div>
          <div className="relative flex flex-wrap gap-2">
            <button type="button" className="first-step" onClick={() => fill([{ type: 'checkListItem' }])}><ListChecks size={15} /> Liste de tâches</button>
            <button type="button" className="first-step" onClick={() => fillWithChild('database')}><Database size={15} /> Base de données</button>
            <button type="button" className="first-step" onClick={() => fillWithChild('moodboard')}><Images size={15} /> Moodboard</button>
            <button type="button" className="first-step" aria-expanded={templatesOpen} onClick={() => setTemplatesOpen((o) => !o)}><LayoutTemplate size={15} /> Modèles</button>
            {templatesOpen && (
              <div className="absolute bottom-full left-0 mb-2 w-52 rounded-lg border border-[var(--border)] bg-[var(--bg)] p-1 text-sm shadow-lg">
                {PAGE_TEMPLATES.map((t) => (
                  <button key={t.id} type="button" className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left hover:bg-[var(--bg-hover)]" onClick={() => applyTemplate(t.id)}>
                    <span>{t.icon}</span> {t.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    )}
    </div>
  )
}
