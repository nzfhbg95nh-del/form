import { useMemo, useState } from 'react'
import { ChevronDown, ChevronRight, Leaf } from 'lucide-react'
import { forageCalendar, forageNearby } from '@/lib/forage'
import { dishTitle } from '@/lib/vegTitle'
import type { ObjectRow } from '@/lib/types'
import { useApp } from '@/store/app'

const plural = (n: number, w: string) => `${n} ${w}${n > 1 ? 's' : ''}`

/**
 * Cueillette : prévient quand c'est le moment (ou bientôt le moment) de cueillir les plantes sauvages que les recettes utilisent
 * (fleurs de sureau, tilleul, lilas…), avec un conseil ; et le calendrier de l'année, replié.
 */
export function ForageBanner({ rows }: { rows: ObjectRow[] }) {
  const select = useApp((s) => s.select)
  const [open, setOpen] = useState(false)
  const recipes = useMemo(() => rows.map((r) => ({ id: r.id, title: dishTitle(r), text: r.content ?? '' })), [rows])
  const alerts = useMemo(() => forageNearby(recipes, new Date()), [recipes])
  const calendar = useMemo(() => forageCalendar(recipes), [recipes])

  const recipeLinks = (list: { id: string; title: string }[]) => list.map((r, i) => (
    <span key={r.id}>{i > 0 && ', '}<button className="hover:underline" onClick={() => select(r.id)}>{r.title}</button></span>
  ))

  return (
    <section className="mb-6" aria-label="Cueillette">
      {alerts.length === 0 && <p className="mb-2 text-sm text-[var(--fg-muted)]">Rien à cueillir en ce moment, ni dans le mois qui vient.</p>}
      {alerts.map((a) => (
        <div key={a.plant.id} className="mb-2 rounded-xl border p-3" style={{ borderColor: a.status === 'now' ? 'color-mix(in srgb, var(--green) 50%, transparent)' : 'var(--border)', background: a.status === 'now' ? 'color-mix(in srgb, var(--green) 8%, transparent)' : undefined }}>
          <div className="flex flex-wrap items-baseline gap-2">
            <Leaf size={15} className="self-center" style={{ color: 'var(--green)' }} />
            <span className="font-medium">
              {a.status === 'now' ? `C’est le moment de cueillir : ${a.plant.name.toLowerCase()}` : `Bientôt : ${a.plant.name.toLowerCase()}`}
            </span>
            <span className="text-xs text-[var(--fg-muted)]">
              {a.status === 'now' ? (a.days === 0 ? 'dernier jour' : `encore ${plural(a.days, 'jour')}`) : `dans ${plural(a.days, 'jour')}`} · {a.window}
            </span>
          </div>
          {a.plant.where && <div className="mt-1 text-sm text-[var(--fg-muted)]">Où : {a.plant.where}</div>}
          <div className="mt-0.5 text-sm text-[var(--fg-muted)]">{a.recipes.length > 0 ? <>Pour : {recipeLinks(a.recipes)}</> : 'Aucune de tes recettes ne l’utilise encore.'}</div>
          <div className="mt-1 text-xs text-[var(--fg-muted)]">{a.plant.tip}</div>
        </div>
      ))}
      {calendar.length > 0 && <button className="flex items-center gap-1 text-sm text-[var(--fg-muted)] hover:text-[var(--fg)]" onClick={() => setOpen((o) => !o)}>
        {open ? <ChevronDown size={14} /> : <ChevronRight size={14} />} <Leaf size={13} /> Calendrier de cueillette de tes recettes ({calendar.length})
      </button>}
      {open && (
        <div className="mt-2 rounded-xl border border-[var(--border)] p-3">
          <ul className="space-y-1.5 text-sm">
            {calendar.map((c) => (
              <li key={c.plant.id}>
                <span className="font-medium">{c.plant.name}</span> <span className="text-xs text-[var(--fg-muted)]">{c.window}</span>
                <div className="text-xs text-[var(--fg-muted)]">Pour : {recipeLinks(c.recipes)}</div>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[11px] text-[var(--fg-muted)]">Périodes indicatives (Belgique, nord de la France) : elles varient selon l’année. Cueille loin des routes et des champs traités, une petite partie de chaque plante, et seulement ce que tu reconnais avec certitude.</p>
        </div>
      )}
    </section>
  )
}
