import { useEffect, useMemo, useState } from 'react'
import { openUrl } from '@tauri-apps/plugin-opener'
import { Check, Clock, ExternalLink, Globe, Leaf, Link2, Minus, Plus, Tag, Users } from 'lucide-react'
import type { BlockNoteEditor } from '@blocknote/core'
import { PropertyEditor } from '@/components/PropertyEditor'
import { PlanRecipeButton } from '@/components/AddToWeek'
import { TabRail } from '@/components/TabRail'
import { Icon } from '@/components/Icon'
import { addOption } from '@/components/DatabaseView'
import { changePortions, currentPortions } from '@/components/RecipeBlocks'
import { OPEN_VEG_EVENT } from '@/components/RecipeVegBanner'
import { allColumns, cellValue, parseValues, type Column, type Schema } from '@/lib/database'
import { parseContent } from '@/lib/content'
import { MEAT } from '@/lib/mealPrep'
import { RECIPE } from '@/lib/recipes'
import { fold, readIngredients } from '@/lib/shoppingList'
import { variantSection } from '@/lib/vegTitle'
import type { ObjectRow } from '@/lib/types'
import { useApp } from '@/store/app'

type Ed = BlockNoteEditor<never, never, never>

/** Propriétés qui ne s'affichent plus sur la fiche (gardées dans la base) : la note, la difficulté, et les portions (dans la barre). */
const HIDDEN = new Set<string>(['title', RECIPE.rating, RECIPE.difficulty, RECIPE.servings])
const ICONS: Record<string, typeof Tag> = { [RECIPE.type]: Tag, [RECIPE.prep]: Clock, [RECIPE.cuisine]: Globe, [RECIPE.source]: Link2 }
const SHORT: Record<string, string> = { [RECIPE.type]: 'Catégorie', [RECIPE.prep]: 'Temps', [RECIPE.cuisine]: 'Cuisine', [RECIPE.source]: 'Source' }

/** « instagram.com/p/… » → « Instagram » ; un autre site → son nom de domaine. */
export function siteName(url: string): string {
  try {
    const host = new URL(url.startsWith('http') ? url : `https://${url}`).hostname.replace(/^www\./, '')
    const known: Record<string, string> = { 'instagram.com': 'Instagram', 'youtube.com': 'YouTube', 'youtu.be': 'YouTube', 'tiktok.com': 'TikTok', 'marmiton.org': 'Marmiton', 'pinterest.com': 'Pinterest', 'pinterest.fr': 'Pinterest' }
    return known[host] ?? host
  } catch {
    return url
  }
}

const fmtMinutes = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? String(m % 60).padStart(2, '0') : ''}`)

/** Le texte d'une pastille : la valeur, ou null quand la propriété est vide. */
function chipText(col: Column, value: unknown): { text: string; emoji?: string } | null {
  if (value === null || value === undefined || value === '' || (Array.isArray(value) && value.length === 0)) return null
  if (col.type === 'select' || col.type === 'multiselect') {
    const ids = Array.isArray(value) ? (value as string[]) : [String(value)]
    const opts = ids.map((id) => col.options?.find((o) => o.id === id)).filter(Boolean)
    if (opts.length === 0) return null
    return { text: opts.map((o) => o!.label).join(', '), emoji: opts.length === 1 ? opts[0]!.emoji : undefined }
  }
  if (col.id === RECIPE.prep && Number(value) > 0) return { text: fmtMinutes(Math.round(Number(value))) }
  if (col.type === 'url') return { text: siteName(String(value)) }
  if (col.type === 'checkbox') return value === true ? { text: col.name } : null
  return { text: String(value) }
}

const chip = 'inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-sm hover:bg-[var(--bg-hover)]'

/** Les choix d'une propriété à choix unique, avec une ligne pour en créer un. */
function OptionList({ col, value, onPick, onCreateOption }: { col: Column; value: unknown; onPick: (v: string | null) => void; onCreateOption: (label: string) => string }) {
  const [text, setText] = useState('')
  const options = col.options ?? []
  const create = () => {
    const label = text.trim()
    if (!label) return
    const existing = options.find((o) => o.label.toLowerCase() === label.toLowerCase())
    onPick(existing ? existing.id : onCreateOption(label))
  }
  return (
    <div>
      <div className="max-h-64 overflow-y-auto">
        {options.map((o) => (
          <button key={o.id} type="button" className="flex w-full items-center gap-2 rounded px-1.5 py-1 text-left text-sm hover:bg-[var(--bg-hover)]" onClick={() => onPick(value === o.id ? null : o.id)}>
            {o.emoji ? <Icon value={o.emoji} size={14} /> : <span className="h-2.5 w-2.5 rounded-full" style={{ background: o.color }} />}
            <span className="flex-1 truncate">{o.label}</span>
            {value === o.id && <Check size={14} className="text-[var(--accent)]" />}
          </button>
        ))}
      </div>
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.stopPropagation(); create() } }}
        placeholder="Nouveau choix, puis Entrée"
        aria-label={`Nouveau choix pour ${col.name}`}
        className="mt-1 w-full rounded border border-[var(--border)] bg-transparent px-2 py-1 text-sm outline-none placeholder:text-[var(--fg-soft)]"
      />
    </div>
  )
}

/** Une pastille de propriété : un clic ouvre une petite fenêtre pour la modifier. */
function PropChip({ col, value, onChange, onCreateOption }: { col: Column; value: unknown; onChange: (v: unknown) => void; onCreateOption: (label: string) => string }) {
  const [open, setOpen] = useState(false)
  const shown = chipText(col, value)
  const IconCmp = ICONS[col.id]
  const name = SHORT[col.id] ?? col.name
  const isList = col.type === 'select' || col.type === 'multiselect'
  return (
    <div className="relative">
      <div className="flex items-center">
        <button
          type="button"
          title={name}
          aria-label={shown ? `${name} : ${shown.text}` : `Ajouter : ${name}`}
          className={chip + (shown ? '' : ' text-[var(--fg-soft)]')}
          onClick={() => setOpen(true)}
        >
          {shown?.emoji ? <Icon value={shown.emoji} size={14} /> : IconCmp ? <IconCmp size={14} className="text-[var(--fg-soft)]" /> : null}
          {shown ? shown.text : `+ ${name}`}
        </button>
        {shown && col.type === 'url' && (
          <button type="button" className="panel-icon" title="Ouvrir la source" aria-label="Ouvrir la source" onClick={() => void openUrl(String(value).startsWith('http') ? String(value) : `https://${value}`)}><ExternalLink size={13} /></button>
        )}
      </div>
      {open && (
        <>
          <div className="fixed inset-0 z-30" onMouseDown={() => setOpen(false)} />
          <div
            className="form-menu absolute left-0 top-full z-40 mt-1 w-72 p-2"
            onKeyDown={(e) => { if (e.key === 'Escape' || (e.key === 'Enter' && !isList)) setOpen(false) }}
          >
            <div className="mb-1 px-1.5 text-xs text-[var(--fg-soft)]">{col.name}</div>
            {col.type === 'select'
              ? <OptionList col={col} value={value} onPick={(v) => { onChange(v); setOpen(false) }} onCreateOption={onCreateOption} />
              : <PropertyEditor col={col} value={value} autoOpen onChange={onChange} onCreateOption={onCreateOption} />}
          </div>
        </>
      )}
    </div>
  )
}

/** La version végé, en pastille : écrite (on y va d'un clic), ou à faire quand la recette contient de la viande. */
function VegChip({ page }: { page: ObjectRow }) {
  const state = useMemo(() => {
    const blocks = parseContent(page.content) ?? []
    const info = variantSection(blocks)
    if (info) return { written: true, heading: info.heading }
    const lines = readIngredients(blocks).main.flatMap((g) => g.lines)
    return MEAT.test(fold(lines.join(' '))) ? { written: false, heading: '' } : null
  }, [page.content])
  if (!state) return null
  const go = () => {
    // La section écrite dans la page si on la voit (en « Modifier »), sinon l'encadré végé du bas de la page, ouvert.
    const heading = state.written ? [...document.querySelectorAll<HTMLElement>('.bn-editor [data-content-type="heading"]')].find((h) => fold(h.textContent ?? '').trim() === fold(state.heading) && h.offsetParent !== null) : undefined
    if (heading) { heading.scrollIntoView({ behavior: 'smooth', block: 'start' }); return }
    window.dispatchEvent(new Event(OPEN_VEG_EVENT))
    requestAnimationFrame(() => document.getElementById('recipe-veg')?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }
  const tone = state.written ? 'var(--green)' : 'var(--orange)'
  return (
    <button type="button" className={chip} style={{ background: `color-mix(in srgb, ${tone} 12%, transparent)` }} onClick={go} title={state.written ? 'Aller à la version végé' : 'Voir par quoi remplacer la viande'}>
      <Leaf size={14} style={{ color: tone }} /> {state.written ? 'Version végé' : 'Pas encore végé'}
    </button>
  )
}

/** Sous le titre d'une recette : une ligne de pastilles (catégorie, temps, cuisine, source, végé), chacune modifiable d'un clic. */
export function RecipeProps({ page, db, schema }: { page: ObjectRow; db: ObjectRow; schema: Schema }) {
  const { setCell, saveSchema } = useApp()
  const cols = allColumns(schema).filter((c) => !HIDDEN.has(c.id))
  return (
    <div className="-ml-2 mt-3 flex flex-wrap items-center gap-1" aria-label="Propriétés de la recette">
      {cols.map((c) => (
        <PropChip
          key={c.id}
          col={c}
          value={cellValue(page, c)}
          onChange={(v) => void setCell(page.id, c.id, v)}
          onCreateOption={(label) => { const r = addOption(schema, c.id, label); void saveSchema(db.id, r.schema); return r.optionId }}
        />
      ))}
      <VegChip page={page} />
    </div>
  )
}

/** La barre d'une recette : pour combien de personnes (les quantités suivent), et « Ajouter à ma semaine ». */
export function RecipeBar({ page, editorRef, cooking, onCooking, canCook = true }: { page: ObjectRow; editorRef: React.MutableRefObject<Ed | null>; cooking: boolean; onCooking: (on: boolean) => void; /** Faux pour une recette vide : rien à lire en cuisine. */ canCook?: boolean }) {
  const setCell = useApp((s) => s.setCell)
  const raw = Number(parseValues(page.properties)[RECIPE.servings])
  const base = Number.isFinite(raw) && raw > 0 ? Math.round(raw) : null
  const read = () => (editorRef.current ? currentPortions(editorRef.current) : null) ?? base ?? 4
  const [people, setPeople] = useState(read)
  useEffect(() => {
    const editor = editorRef.current
    if (!editor) return
    setPeople(read())
    return editor.onChange(() => setPeople(read()))
  }, [editorRef.current]) // eslint-disable-line react-hooks/exhaustive-deps
  const change = (n: number) => { if (editorRef.current) changePortions(editorRef.current, n, base ?? 4) }
  const step = 'flex h-7 w-7 items-center justify-center rounded-md hover:bg-[var(--bg-hover)] disabled:opacity-40'
  return (
    <div className="mt-4 flex flex-wrap items-center gap-2 border-y border-[var(--border)] py-2">
      <div className="flex items-center gap-1 text-sm" title="Les quantités de la liste « Ingrédients » s’adaptent toutes seules (Ctrl+Z pour revenir en arrière).">
        <Users size={15} className="mr-1 text-[var(--fg-soft)]" />
        <span>Pour</span>
        <button type="button" className={step} aria-label="Une personne de moins" disabled={people <= 1} onClick={() => change(people - 1)}><Minus size={14} /></button>
        <span className="w-6 text-center font-semibold tabular-nums" aria-live="polite">{people}</span>
        <button type="button" className={step} aria-label="Une personne de plus" onClick={() => change(people + 1)}><Plus size={14} /></button>
        <span>personne{people > 1 ? 's' : ''}</span>
      </div>
      {base !== null && people !== base && <button type="button" className="btn btn-sm" onClick={() => change(base)}>Revenir à {base}</button>}
      {base === null && (
        <button type="button" className="btn btn-sm text-[var(--fg-soft)]" title={`Indiquer que les quantités écrites sont prévues pour ${people} personne${people > 1 ? 's' : ''}`} onClick={() => void setCell(page.id, RECIPE.servings, people)}>
          Recette écrite pour {people}
        </button>
      )}
      <div className="ml-auto flex items-center gap-2">
        {canCook && <TabRail kind="radio" small label="Affichage de la recette" items={[{ id: 'cook', label: 'En cuisine' }, { id: 'edit', label: 'Modifier' }]} value={cooking ? 'cook' : 'edit'} onChange={(v) => onCooking(v === 'cook')} />}
        <PlanRecipeButton row={page} />
      </div>
    </div>
  )
}

/** Une recette encore vide (importée d'Instagram, par exemple) : où trouver la recette et où l'écrire. */
export function RecipeEmptyHint({ page, editorRef }: { page: ObjectRow; editorRef: React.MutableRefObject<Ed | null> }) {
  const source = String(parseValues(page.properties)[RECIPE.source] ?? '').trim()
  // Le curseur se place sur la première ligne vide sous « Ingrédients » (ou en haut de la page).
  const write = () => {
    const editor = editorRef.current
    if (!editor) return
    const doc = editor.document as unknown as { id: string; type: string; content?: unknown }[]
    const i = doc.findIndex((b) => b.type === 'heading' && fold(Array.isArray(b.content) ? (b.content as { text?: string }[]).map((c) => c.text ?? '').join('') : '').startsWith('ingredient'))
    const target = (i >= 0 ? doc[i + 1] : undefined) ?? doc.find((b) => b.type !== 'portions') ?? doc[0]
    editor.focus()
    if (target) editor.setTextCursorPosition(target.id as never, 'end')
  }
  return (
    <div className="mt-5 rounded-xl border border-dashed border-[var(--border)] px-4 py-3">
      <div className="text-sm font-medium">Cette recette est encore vide</div>
      <p className="mt-1 text-sm text-[var(--fg-soft)]">
        {source ? `Ouvre la source, copie la liste des ingrédients et colle-la sous « Ingrédients », une ligne par ingrédient. Fais de même pour les étapes.` : 'Écris la liste des ingrédients sous « Ingrédients », une ligne par ingrédient avec sa quantité, puis les étapes.'}
        {' '}Form calcule ensuite les courses, la nutrition et le temps.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {source && <button type="button" className="btn btn-sm" onClick={() => void openUrl(source.startsWith('http') ? source : `https://${source}`)}><ExternalLink size={14} /> Ouvrir {siteName(source)}</button>}
        <button type="button" className="btn btn-sm btn-primary" onClick={write}>Écrire les ingrédients</button>
      </div>
    </div>
  )
}
