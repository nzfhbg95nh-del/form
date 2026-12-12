import { useEffect, useMemo, useState } from 'react'
import { ArrowDown, ChevronDown, ChevronRight, Leaf } from 'lucide-react'
import { parseContent } from '@/lib/content'
import { MEAT } from '@/lib/mealPrep'
import { fold, readIngredients } from '@/lib/shoppingList'
import { dishTitle, variantSection } from '@/lib/vegTitle'
import { vegSwaps } from '@/lib/vegSwaps'
import type { ObjectRow } from '@/lib/types'

/** Signal pour ouvrir la section végé (envoyé par la pastille du haut de la page). */
export const OPEN_VEG_EVENT = 'form-open-veg'

/** Fait défiler la page jusqu'au titre « Version sans viande… » de l'éditeur. */
function scrollToHeading(heading: string) {
  const want = fold(heading)
  const el = [...document.querySelectorAll<HTMLElement>('.bn-editor [data-content-type="heading"]')].find((h) => fold(h.textContent ?? '').trim() === want)
  el?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

/**
 * En haut d'une recette qui contient de la viande ou du poisson : la version végé, tout de suite (végé par défaut).
 * - Si la recette a sa section « Version sans viande », on montre son nom, ce qui est remplacé et les ingrédients à utiliser, avec un lien vers la section.
 * - Sinon, on propose par quoi remplacer chaque viande (pistes simples).
 */
export function RecipeVegBanner({ page }: { page: ObjectRow }) {
  const data = useMemo(() => {
    const blocks = parseContent(page.content) ?? []
    const { main } = readIngredients(blocks)
    const lines = main.flatMap((g) => g.lines)
    // Une version végé écrite s'affiche toujours (même quand seule elle a ses ingrédients) ; sinon, seulement s'il y a de la viande.
    const info = variantSection(blocks)
    if (info) return { kind: 'written' as const, info, name: dishTitle(page) }
    if (!MEAT.test(fold(lines.join(' ')))) return null
    return { kind: 'swaps' as const, swaps: vegSwaps(lines) }
  }, [page])
  const [open, setOpen] = useState(false)
  // La pastille « Version végé » / « Pas encore végé » du haut de la page ouvre cette section.
  useEffect(() => {
    const show = () => setOpen(true)
    window.addEventListener(OPEN_VEG_EVENT, show)
    return () => window.removeEventListener(OPEN_VEG_EVENT, show)
  }, [])
  if (!data) return null
  if (data.kind === 'swaps' && data.swaps.length === 0) return null

  return (
    <section id="recipe-veg" data-ui className="mt-8 scroll-mt-4 rounded-xl border border-[var(--border)]" aria-label="Version végé">
      <button className="flex w-full items-center gap-2 px-4 py-3 text-left" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {open ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
        <Leaf size={15} style={{ color: data.kind === 'written' ? 'var(--green)' : 'var(--orange)' }} />
        <span className="text-base font-semibold">{data.kind === 'written' ? `Version végé : ${data.name}` : 'Version végé'}</span>
        {data.kind === 'swaps' && <span className="ml-auto text-xs text-[var(--fg-soft)]">pas encore écrite</span>}
      </button>
      {open && <div className="border-t border-[var(--border)] px-4 pb-3 pt-2">
      {data.kind === 'written' ? (
        <>
          {data.info.intro && <p className="mt-1.5 text-sm">{data.info.intro}</p>}
          {data.info.parts.map((part, i) => (
            <div key={i} className="mt-3">
              {part.title && <div className="text-[13px] font-semibold">{part.title}</div>}
              <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm">
                {part.lines.map((l, j) => <li key={j}>{l}</li>)}
              </ul>
            </div>
          ))}
          <button className="btn btn-sm mt-3" onClick={() => scrollToHeading(data.info.heading)}><ArrowDown size={14} /> Aller à la section dans la recette</button>
          <p className="mt-2 text-xs text-[var(--fg-soft)]">Les courses, la nutrition et le planning utilisent déjà cette version.</p>
        </>
      ) : (
        <>
        <p className="mt-1 text-[13px] text-[var(--fg-soft)]">Pas encore écrite dans cette recette. Pour la faire végé, remplace :</p>
        <ul className="mt-2 space-y-1.5 text-sm">
          {data.swaps.map((s) => (
            <li key={s.meat}><b className="font-medium">{s.meat[0].toUpperCase() + s.meat.slice(1)}</b> → {s.sub}. <span className="text-[var(--fg-soft)]">{s.tip}</span></li>
          ))}
        </ul>
        </>
      )}
      </div>}
    </section>
  )
}
