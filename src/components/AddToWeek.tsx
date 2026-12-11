import { useEffect, useMemo, useState } from 'react'
import { CalendarPlus, Repeat } from 'lucide-react'
import { Dialog } from '@/components/Dialog'
import { TabRail } from '@/components/TabRail'
import { newId } from '@/lib/database'
import { addWithLeftovers, entriesAt, MEAL_PLAN_SETTING, parsePlan, previewLeftovers, serializePlan, weekDays, weekKey, type Meal, type MealPlan } from '@/lib/mealPlan'
import { dishTitle } from '@/lib/vegTitle'
import type { ObjectRow } from '@/lib/types'
import { useApp } from '@/store/app'

const COUNTS = ['1', '2', '3', '4'] as const
const dayOf = (d: Date) => (d.getDay() + 6) % 7
const shortDate = (d: Date) => d.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric' })
const slotDate = (week: string, day: number) => weekDays(week)[day]

/** Libellé lisible d'une case : « mardi midi », « lundi 21 soir » si c'est une autre semaine. */
export function slotText(week: string, day: number, meal: Meal, current?: string): string {
  const d = slotDate(week, day)
  const name = d.toLocaleDateString('fr-FR', { weekday: 'long' })
  return `${week === current ? name : `${name} ${d.getDate()}`} ${meal}`
}

/**
 * « Je cuisine pour N repas » et, juste dessous, les repas qui recevront les restes.
 * Le même réglage partout (grille, idées du jour, page recette) ; il repart de 1 à chaque ouverture.
 */
export function MealCount({ plan, week, day, meal, count, onChange }: { plan: MealPlan; week: string; day: number; meal: Meal; count: number; onChange: (n: number) => void }) {
  const leftovers = useMemo(() => previewLeftovers(plan, week, day, meal, count), [plan, week, day, meal, count])
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-[var(--fg-soft)]">Je cuisine pour</span>
        <TabRail kind="radio" small label="Nombre de repas" items={COUNTS.map((n) => ({ id: n, label: `${n} repas` }))} value={String(count) as (typeof COUNTS)[number]} onChange={(n) => onChange(Number(n))} />
      </div>
      <p className="flex min-h-[18px] items-center gap-1 text-xs" style={{ color: leftovers.length > 0 ? 'var(--green)' : 'var(--fg-soft)' }}>
        {leftovers.length > 0
          ? <><Repeat size={12} /> Restes : {leftovers.map((l) => slotText(l.week, l.day, l.meal, week)).join(', ')}</>
          : count > 1 ? 'Pas de repas libre pour les restes dans les 7 jours qui suivent.' : 'Un seul repas, pas de restes.'}
      </p>
    </div>
  )
}

/**
 * Ajouter une recette précise à ma semaine (idées du jour, page recette) : le jour (les 7 prochains), midi ou soir,
 * pour combien de repas, puis « Ajouter ». `onSave` reçoit le planning complet à enregistrer.
 */
export function AddToWeekDialog({ row, plan, onSave, onClose, initialDay = 0, initialMeal }: {
  row: ObjectRow
  plan: MealPlan
  onSave: (next: MealPlan, message: string) => void
  onClose: () => void
  /** 0 = aujourd'hui, 1 = demain… */
  initialDay?: number
  initialMeal?: Meal
}) {
  const today = useMemo(() => new Date(), [])
  const dates = useMemo(() => Array.from({ length: 7 }, (_, i) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + i)), [today])
  const [dayIdx, setDayIdx] = useState(initialDay)
  const [meal, setMeal] = useState<Meal>(initialMeal ?? (today.getHours() >= 15 ? 'soir' : 'midi'))
  const [count, setCount] = useState(1)
  const date = dates[dayIdx]
  const week = weekKey(date)
  const day = dayOf(date)
  const already = entriesAt(plan, week, day, meal)
  const label = (d: Date, i: number) => (i === 0 ? 'Aujourd’hui' : i === 1 ? 'Demain' : shortDate(d))

  const add = () => {
    const next = addWithLeftovers(plan, week, day, meal, row.id, 1, count, newId)
    const placed = Object.values(next.weeks).flat().length - Object.values(plan.weeks).flat().length
    onSave(next, `${dishTitle(row)} ajouté ${label(date, dayIdx).toLowerCase()} ${meal}${placed > 1 ? `, et ${placed - 1} repas en restes` : ''}.`)
    onClose()
  }

  return (
    <Dialog
      title={<span className="flex items-center gap-2"><CalendarPlus size={18} /> Ajouter à ma semaine</span>}
      onClose={onClose}
      width={520}
      footer={<><button className="btn" onClick={onClose}>Annuler</button><button className="btn btn-primary" onClick={add}>Ajouter</button></>}
    >
      <div className="flex flex-col gap-4">
        <div className="text-sm font-medium">{dishTitle(row)}</div>
        <div>
          <div className="mb-1.5 text-sm text-[var(--fg-soft)]">Quel jour ?</div>
          <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Jour">
            {dates.map((d, i) => (
              <button key={i} type="button" role="radio" aria-checked={i === dayIdx} onClick={() => setDayIdx(i)} className="btn btn-sm" aria-pressed={i === dayIdx}>{label(d, i)}</button>
            ))}
          </div>
        </div>
        <div>
          <div className="mb-1.5 text-sm text-[var(--fg-soft)]">Quel repas ?</div>
          <TabRail kind="radio" small label="Repas" items={[{ id: 'midi', label: 'Midi' }, { id: 'soir', label: 'Soir' }]} value={meal} onChange={setMeal} />
          {already.length > 0 && <p className="mt-1.5 text-xs text-[var(--fg-soft)]">Déjà prévu ce repas-là : le plat s’ajoute à côté.</p>}
        </div>
        <MealCount plan={plan} week={week} day={day} meal={meal} count={count} onChange={setCount} />
      </div>
    </Dialog>
  )
}

/** Sur la page d'une recette : « Ajouter à ma semaine » (le planning est lu et enregistré ici). */
export function PlanRecipeButton({ row }: { row: ObjectRow }) {
  const repo = useApp((s) => s.repo)
  const [plan, setPlan] = useState<MealPlan | null>(null)
  const [open, setOpen] = useState(false)
  useEffect(() => {
    if (!open || !repo) return
    let stop = false
    void repo.getSetting(MEAL_PLAN_SETTING).then((raw) => { if (!stop) setPlan(parsePlan(raw)) })
    return () => { stop = true }
  }, [open, repo])
  const save = (next: MealPlan, message: string) => {
    void repo?.setSetting(MEAL_PLAN_SETTING, serializePlan(next))
    useApp.setState({ toast: message })
    window.setTimeout(() => useApp.setState({ toast: null }), 3500)
  }
  return (
    <>
      <button className="btn btn-sm" onClick={() => setOpen(true)}><CalendarPlus size={14} /> Ajouter à ma semaine</button>
      {open && plan && <AddToWeekDialog row={row} plan={plan} onSave={save} onClose={() => { setOpen(false); setPlan(null) }} />}
    </>
  )
}
