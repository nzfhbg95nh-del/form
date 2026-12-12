import { useEffect, useMemo, useState } from 'react'
import { Leaf } from 'lucide-react'
import type { BlockNoteEditor } from '@blocknote/core'
import { CheckBox } from '@/components/CheckBox'
import { TabRail } from '@/components/TabRail'
import { parseContent } from '@/lib/content'
import { cookView } from '@/lib/cookView'
import type { ObjectRow } from '@/lib/types'

type Ed = BlockNoteEditor<never, never, never>

// Ce qui est coché reste coché tant que l'app est ouverte (on peut passer à « Modifier » et revenir).
const ticked = new Map<string, Set<string>>()
// Végé par défaut ; le choix « Originale » est gardé pour la recette pendant que l'app est ouverte.
const original = new Set<string>()

/**
 * La recette à lire en cuisinant : les ingrédients à gauche (la colonne reste visible en faisant défiler), à cocher au fur et à mesure,
 * et les étapes numérotées à droite (un clic barre une étape faite ; la suivante est mise en avant). Version végé ou d'origine.
 */
export function RecipeCookView({ page, editorRef }: { page: ObjectRow; editorRef: React.MutableRefObject<Ed | null> }) {
  // Le contenu vivant de l'éditeur (les quantités changent quand on change le nombre de personnes).
  const [blocks, setBlocks] = useState<unknown>(() => editorRef.current?.document ?? parseContent(page.content) ?? [])
  useEffect(() => {
    const editor = editorRef.current
    if (!editor) return
    setBlocks(editor.document)
    return editor.onChange(() => setBlocks(editor.document))
  }, [editorRef.current]) // eslint-disable-line react-hooks/exhaustive-deps
  const [veg, setVegState] = useState(() => !original.has(page.id))
  const setVeg = (v: boolean) => { if (v) original.delete(page.id); else original.add(page.id); setVegState(v) }
  const view = useMemo(() => cookView(blocks, veg), [blocks, veg])
  const [done, setDone] = useState<Set<string>>(() => ticked.get(page.id) ?? new Set())
  const toggle = (key: string) => setDone((d) => {
    const n = new Set(d)
    if (n.has(key)) n.delete(key); else n.add(key)
    ticked.set(page.id, n)
    return n
  })
  const prefix = veg && view.hasVeg ? 'v' : 'o'
  const currentStep = view.steps.findIndex((_, i) => !done.has(`${prefix}s${i}`))

  return (
    <div className="mt-5">
      {view.hasVeg && (
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <TabRail kind="radio" small label="Version" items={[{ id: 'veg', label: 'Végé' }, { id: 'orig', label: 'Originale' }]} value={veg ? 'veg' : 'orig'} onChange={(v) => setVeg(v === 'veg')} />
          {veg && view.intro && <span className="flex items-center gap-1.5 text-sm text-[var(--fg-soft)]"><Leaf size={14} style={{ color: 'var(--green)' }} /> {view.intro}</span>}
        </div>
      )}
      <div className="grid items-start gap-x-10 gap-y-6 md:grid-cols-[minmax(220px,2fr)_3fr]">
        <section aria-label="Ingrédients" className="md:sticky md:top-4">
          <h2 className="section-title">Ingrédients</h2>
          {view.ingredients.length === 0 && <p className="text-sm text-[var(--fg-soft)]">Pas encore d’ingrédients.</p>}
          {view.ingredients.map((g, gi) => (
            <div key={gi} className="mb-3">
              {g.label && <div className="mb-1 text-sm font-medium text-[var(--fg-soft)]">{g.label}</div>}
              <ul className="space-y-0.5">
                {g.lines.map((line) => {
                  const key = `${prefix}i${gi}:${line}`
                  const on = done.has(key)
                  return (
                    <li key={key} className="flex items-start gap-2.5 rounded-md px-1.5 py-1 hover:bg-[var(--bg-hover)]" onClick={(e) => { if (!(e.target as HTMLElement).closest('button')) toggle(key) }}>
                      <CheckBox className="mt-0.5" checked={on} label={line} onChange={() => toggle(key)} />
                      <span className={'text-[15px] leading-snug ' + (on ? 'text-[var(--fg-soft)] line-through' : '')}>{line}</span>
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </section>
        <section aria-label="Étapes">
          <h2 className="section-title">Étapes</h2>
          {veg && view.changes.length > 0 && (
            <div className="mb-4 rounded-lg px-3 py-2.5 text-sm" style={{ background: 'color-mix(in srgb, var(--green) 10%, transparent)', border: '1px solid color-mix(in srgb, var(--green) 28%, transparent)' }}>
              <div className="mb-1 flex items-center gap-1.5 font-medium"><Leaf size={14} style={{ color: 'var(--green)' }} /> Ce qui change pour la version végé</div>
              <ul className="list-disc space-y-0.5 pl-5">{view.changes.map((c, i) => <li key={i}>{c}</li>)}</ul>
            </div>
          )}
          {view.steps.length === 0 && <p className="text-sm text-[var(--fg-soft)]">Pas encore d’étapes.</p>}
          <ol className="space-y-1">
            {view.steps.map((s, i) => {
              const key = `${prefix}s${i}`
              const on = done.has(key)
              const now = i === currentStep
              return (
                <li key={key}>
                  <button
                    type="button"
                    aria-pressed={on}
                    title={on ? 'Remettre cette étape à faire' : 'Marquer cette étape comme faite'}
                    onClick={() => toggle(key)}
                    className={'flex w-full items-start gap-3 rounded-lg px-2 py-2 text-left transition-colors hover:bg-[var(--bg-hover)] ' + (now ? 'bg-[var(--bg-side)]' : '')}
                  >
                    <span className={'mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums ' + (on ? 'bg-[var(--bg-hover)] text-[var(--fg-soft)]' : now ? 'bg-[var(--accent)] text-white' : 'border border-[var(--border)]')}>{i + 1}</span>
                    <span className={'text-base leading-relaxed ' + (on ? 'text-[var(--fg-soft)] line-through' : '')}>{s}</span>
                  </button>
                </li>
              )
            })}
          </ol>
          {view.steps.length > 0 && currentStep === -1 && <p className="mt-3 text-sm text-[var(--fg-soft)]">Tout est fait. Bon appétit !</p>}
        </section>
      </div>
    </div>
  )
}
