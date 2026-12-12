import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Copy, Minus, Plus, Repeat, Trash2, X } from 'lucide-react'
import { recipePhotoStyle } from '@/components/RecipeCard'
import { ShoppingList } from '@/components/ShoppingList'
import { MealPrepView } from '@/components/MealPrepView'
import { NutritionView } from '@/components/NutritionView'
import { readSteps, type CandidateRecipe } from '@/lib/mealPrep'
import { mealSuggestions } from '@/lib/kitchenIdeas'
import { DishPicker } from '@/components/DishPicker'
import { RECIPE } from '@/lib/recipes'
import { MyMealPreps } from '@/components/MyMealPreps'
import { CookList } from '@/components/CookList'
import { MealCount } from '@/components/AddToWeek'
import { useLibrary } from '@/biblio/store/library.ts'
import { askConfirm } from '@/lib/confirm'
import { newId, parseValues } from '@/lib/database'
import { dishTitle } from '@/lib/vegTitle'
import {
  addEntry, addWithLeftovers, cookGroups, planBatch, clearWeek, copyEntry, copyWeek, duplicateToNext, DAY_NAMES, dropMissingRecipes, emptyPlan, entriesAt, MEAL_PLAN_SETTING, MEALS, moveEntry, parsePlan, removeEntry, serializePlan, setServings, shiftWeek,
  weekDays, weekKey, weekLabel, weekStats, type Meal, type MealPlan, type PlanEntry,
} from '@/lib/mealPlan'
import { parseContent } from '@/lib/content'
import { shoppingLines } from '@/lib/shoppingList'
import type { ObjectRow } from '@/lib/types'
import { useApp } from '@/store/app'

const RECIPE_MIME = 'application/x-form-recipe'
const ENTRY_MIME = 'application/x-form-plan-entry'

/** Victor cuisine pour lui seul : un repas ajouté compte 1 personne (réglable repas par repas). */
const DEFAULT_PEOPLE = 1

export type PlannerTab = 'plan'

/** Une section repliable en bas de « Ma semaine » ; ouverte ou fermée, elle le reste d'une visite à l'autre. */
function Fold({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  const key = `form-week-fold-${id}`
  const [open, setOpen] = useState(() => localStorage.getItem(key) === '1')
  const toggle = () => setOpen((v) => { try { localStorage.setItem(key, v ? '0' : '1') } catch { /* sans importance */ } return !v })
  return (
    <section className="mb-2" aria-label={title}>
      <button className="section-title w-full text-left" aria-expanded={open} onClick={toggle}>
        <ChevronRight size={16} className="transition-transform" style={{ transform: open ? 'rotate(90deg)' : undefined }} /> {title}
      </button>
      {open && <div className="pb-4">{children}</div>}
    </section>
  )
}

/**
 * Le planning des repas de la semaine : 7 jours × midi / soir. On y glisse les recettes de la colonne de gauche (ou « + » dans une case),
 * on règle le nombre de personnes de chaque repas, on déplace un repas d'une case à l'autre en le glissant.
 */
export function WeekPlanner({ rows, tab, onTab }: { rows: ObjectRow[]; tab: PlannerTab; onTab: (t: PlannerTab) => void }) {
  const repo = useApp((s) => s.repo)
  const select = useApp((s) => s.select)
  useLibrary((s) => s.root + s.ready) // les photos rangées dans la bibliothèque s'affichent une fois son dossier connu
  const [plan, setPlan] = useState<MealPlan>(emptyPlan)
  const [loaded, setLoaded] = useState(false)
  const [week, setWeek] = useState(() => weekKey(new Date()))
  const [picker, setPicker] = useState<{ day: number; meal: Meal; x: number; y: number } | null>(null)
  const [over, setOver] = useState<string | null>(null)
  void onTab
  void tab
  // La séance de cuisine et « Mes meal preps » se déplient à la demande.
  const [showSession, setShowSession] = useState(false)
  const byId = useMemo(() => new Map(rows.map((r) => [r.id, r])), [rows])

  // Lecture une fois ; les repas dont la recette a été supprimée sont retirés.
  useEffect(() => {
    let stop = false
    void (repo?.getSetting(MEAL_PLAN_SETTING) ?? Promise.resolve(null)).then((raw) => {
      if (stop) return
      setPlan(parsePlan(raw))
      setLoaded(true)
    })
    return () => { stop = true }
  }, [repo])
  useEffect(() => {
    if (loaded && rows.length > 0) setPlan((p) => dropMissingRecipes(p, (id) => byId.has(id)))
  }, [loaded, rows.length, byId])

  // Enregistrement peu après chaque changement.
  const saved = useRef<string | null>(null)
  useEffect(() => {
    if (!loaded || !repo) return
    const text = serializePlan(plan)
    if (saved.current === null) { saved.current = text; return }
    if (text === saved.current) return
    const t = window.setTimeout(() => { saved.current = text; void repo.setSetting(MEAL_PLAN_SETTING, text) }, 300)
    return () => window.clearTimeout(t)
  }, [plan, loaded, repo])

  const days = weekDays(week)
  const today = new Date()
  const isToday = (d: Date) => d.toDateString() === today.toDateString()
  const stats = weekStats(plan, week)
  const groups = useMemo(() => cookGroups(plan, week), [plan, week])
  const candidates = useMemo((): CandidateRecipe[] => rows.map((row) => {
    const blocks = parseContent(row.content) ?? []
    const t = parseValues(row.properties)[RECIPE.type]
    return { id: row.id, title: dishTitle(row), lines: shoppingLines(blocks).lines, steps: readSteps(blocks).steps, type: typeof t === 'string' ? t : null }
  }), [rows])
  // « Je cuisine pour N repas » dans la fenêtre de choix (les restes vont dans les repas libres suivants).
  const [repeat, setRepeat] = useState(1)

  const add = (day: number, meal: Meal, recipeId: string) => setPlan((p) => addEntry(p, week, day, meal, recipeId, DEFAULT_PEOPLE, newId()))

  const onDrop = (e: React.DragEvent, day: number, meal: Meal, beforeId: string | null = null) => {
    e.preventDefault()
    e.stopPropagation()
    setOver(null)
    const entryId = e.dataTransfer.getData(ENTRY_MIME)
    const recipeId = e.dataTransfer.getData(RECIPE_MIME)
    // Ctrl (ou Alt) en lâchant : le repas est recopié au lieu d'être déplacé.
    if (entryId && (e.ctrlKey || e.altKey)) setPlan((p) => copyEntry(p, week, entryId, week, day, meal, newId()))
    else if (entryId) setPlan((p) => moveEntry(p, week, entryId, day, meal, beforeId))
    else if (recipeId) add(day, meal, recipeId)
  }
  const accepts = (e: React.DragEvent) => e.dataTransfer.types.includes(RECIPE_MIME) || e.dataTransfer.types.includes(ENTRY_MIME)

  const copyPrevious = async () => {
    const prev = shiftWeek(week, -1)
    if ((plan.weeks[prev] ?? []).length === 0) return
    if (stats.meals > 0 && !(await askConfirm('Remplacer les repas de cette semaine par ceux de la semaine précédente ?'))) return
    setPlan((p) => copyWeek(p, prev, week, newId))
  }
  // Un meal prep (idée ou meal prep enregistré) : placé à partir de demain, ou du lundi de la semaine affichée si elle est à venir,
  // sur 3 jours (2 plats) ou 5 jours (3 plats et plus). Chaque plat est cuisiné une fois, le reste en restes ; rien n'est écrasé.
  const applyIdea = (ids: string[], people: number) => {
    const now = new Date()
    const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
    const monday = weekDays(week)[0]
    const start = monday > tomorrow ? monday : tomorrow
    const r = planBatch(plan, ids, start, ids.length >= 3 ? 5 : 3, people, newId)
    setPlan(r.plan)
    useApp.setState({ toast: r.placed === 0 ? 'Tous ces repas sont déjà prévus : rien n’a été changé.' : `${r.placed} repas placés${r.skipped > 0 ? ' (les repas déjà prévus sont gardés)' : ''}.` })
    window.setTimeout(() => useApp.setState({ toast: null }), 3500)
    setShowSession(true)
  }
  const clear = async () => {
    if (stats.meals === 0 || !(await askConfirm('Retirer tous les repas de cette semaine ? Les recettes ne sont pas supprimées.'))) return
    setPlan((p) => clearWeek(p, week))
  }

  const chip = (e: PlanEntry) => {
    const row = byId.get(e.recipeId)
    return (
      <div
        key={e.id}
        draggable
        onDragStart={(ev) => { ev.dataTransfer.setData(ENTRY_MIME, e.id); ev.dataTransfer.effectAllowed = 'copyMove' }}
        onDragOver={(ev) => { if (accepts(ev)) { ev.preventDefault(); ev.dataTransfer.dropEffect = ev.ctrlKey || ev.altKey ? 'copy' : 'move' } }}
        onDrop={(ev) => onDrop(ev, e.day, e.meal, e.id)}
        className="group relative cursor-grab overflow-hidden rounded-md border border-[var(--border)] bg-[var(--bg)] text-xs shadow-[var(--shadow-soft)] active:cursor-grabbing"
        data-plan-entry={e.id}
      >
        {/* Comme une petite carte : la photo en bandeau, le titre sur toute la largeur (deux lignes au plus), puis le nombre de personnes. */}
        {row && recipePhotoStyle(row) && <div className="h-10 w-full" style={recipePhotoStyle(row)} />}
        {/* Un texte cliquable plutôt qu'un bouton : le navigateur ne laisse pas glisser une carte prise par un bouton. */}
        <span
          role="button"
          tabIndex={0}
          className="line-clamp-2 w-full cursor-pointer px-1.5 pt-1 text-left font-medium leading-tight hover:underline"
          title={(row ? dishTitle(row) : "")}
          onClick={() => row && select(row.id)}
          onKeyDown={(ev) => { if ((ev.key === 'Enter' || ev.key === ' ') && row) { ev.preventDefault(); select(row.id) } }}
        >
          {(row ? dishTitle(row) : "")}
        </span>
        {e.leftoverOf && <div className="flex items-center gap-0.5 px-1.5 text-xs font-medium" style={{ color: 'var(--green)' }} title="Restes : rien à cuisiner, le plat a été préparé pour un repas d'avant"><Repeat size={10} /> restes</div>}
        <div className="flex items-center gap-0.5 px-1 pb-1 pt-0.5 text-xs text-[var(--fg-soft)]" title="Nombre de personnes">
          <button type="button" aria-label="Une personne de moins" className="flex h-5 w-5 items-center justify-center rounded hover:bg-[var(--bg-hover)] hover:text-[var(--fg)]" onClick={() => setPlan((p) => setServings(p, week, e.id, e.servings - 1))}><Minus size={12} /></button>
          <span className="tabular-nums" aria-label={`${e.servings} personnes`}>{e.servings} pers.</span>
          <button type="button" aria-label="Une personne de plus" className="flex h-5 w-5 items-center justify-center rounded hover:bg-[var(--bg-hover)] hover:text-[var(--fg)]" onClick={() => setPlan((p) => setServings(p, week, e.id, e.servings + 1))}><Plus size={12} /></button>
        </div>
        <div className="absolute right-1 top-1 flex gap-0.5 rounded-md bg-[var(--bg)] p-0.5 opacity-0 shadow-sm transition-opacity group-hover:opacity-100 focus-within:opacity-100">
          <button type="button" aria-label="Dupliquer au repas suivant (restes)" title="Remanger au prochain repas libre (restes)" className="flex h-[22px] w-[22px] items-center justify-center rounded text-[var(--fg-soft)] hover:bg-[var(--bg-hover)] hover:text-[var(--fg)]" onClick={() => setPlan((p) => duplicateToNext(p, week, e.id, newId()))}><Copy size={12} /></button>
          <button type="button" aria-label="Retirer ce repas" title="Retirer ce repas" className="flex h-[22px] w-[22px] items-center justify-center rounded text-[var(--fg-soft)] hover:bg-[var(--bg-hover)] hover:text-[var(--fg)]" onClick={() => setPlan((p) => removeEntry(p, week, e.id))}><X size={14} /></button>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col px-6 pb-6 pt-4">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <h1 className="mr-auto py-1 text-3xl font-bold leading-[1.3]">{weekLabel(week)}</h1>
        <button className="btn" aria-label="Semaine précédente" onClick={() => setWeek((w) => shiftWeek(w, -1))}><ChevronLeft size={16} /></button>
        <button className="btn" onClick={() => setWeek(weekKey(new Date()))} disabled={week === weekKey(new Date())}>Cette semaine</button>
        <button className="btn" aria-label="Semaine suivante" onClick={() => setWeek((w) => shiftWeek(w, 1))}><ChevronRight size={16} /></button>
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-2 text-sm text-[var(--fg-soft)]">
        <span className="mr-auto">
          {stats.meals === 0 ? 'Aucun repas prévu : clique sur « Ajouter » dans une case.' : `${stats.meals} repas · ${stats.recipes} recette${stats.recipes > 1 ? 's' : ''} · ${stats.servings} portions`}
        </span>
        <button className="btn" onClick={() => void copyPrevious()} disabled={(plan.weeks[shiftWeek(week, -1)] ?? []).length === 0} title="Reprendre les repas de la semaine précédente" aria-label="Copier la semaine précédente"><Copy size={14} /></button>
        <button className="btn" onClick={() => void clear()} disabled={stats.meals === 0} aria-label="Vider" title="Vider"><Trash2 size={14} /></button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {/* La grille : 7 jours × midi / soir. */}
        <div className="overflow-x-auto pb-1">
          <div className="grid min-w-[840px] gap-2" style={{ gridTemplateColumns: '3.5rem repeat(7, minmax(0, 1fr))' }}>
            <div />
            {days.map((d, i) => (
              <div key={i} className={'rounded-md px-2 py-1 text-center text-sm ' + (isToday(d) ? 'bg-[color-mix(in_srgb,var(--accent)_12%,transparent)] font-semibold' : 'text-[var(--fg-soft)]')}>
                <div className="font-medium">{DAY_NAMES[i]}</div>
                <div className="text-xs">{d.getDate()}/{d.getMonth() + 1}</div>
              </div>
            ))}
            {MEALS.map((m) => (
              <div key={m.id} className="contents">
                <div className="pt-2 text-right text-xs font-semibold uppercase tracking-wide text-[var(--fg-soft)]">{m.label}</div>
                {days.map((_, day) => {
                  const cell = `${day}-${m.id}`
                  const list = entriesAt(plan, week, day, m.id)
                  return (
                    <div
                      key={cell}
                      data-plan-cell={cell}
                      onDragOver={(e) => { if (accepts(e)) { e.preventDefault(); setOver(cell) } }}
                      onDragLeave={(e) => { if (!(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node)) setOver((o) => (o === cell ? null : o)) }}
                      onDrop={(e) => onDrop(e, day, m.id)}
                      className={'group/cell flex min-h-[7rem] flex-col gap-1 rounded-lg border p-1 transition-colors ' + (over === cell ? 'border-[var(--accent)] bg-[color-mix(in_srgb,var(--accent)_8%,transparent)]' : 'border-[var(--border)] bg-[var(--bg-side)]')}
                    >
                      {list.map(chip)}
                      <button
                        type="button"
                        aria-label={`Ajouter une recette ${DAY_NAMES[day].toLowerCase()} ${m.label.toLowerCase()}`}
                        className={'mt-auto flex items-center justify-center gap-1 rounded-md py-1 text-xs text-[var(--fg-soft)] hover:bg-[var(--bg-hover)] hover:text-[var(--fg)] ' + (list.length > 0 ? 'opacity-0 group-hover/cell:opacity-100' : '')}
                        onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); setRepeat(1); setPicker({ day, meal: m.id, x: r.left, y: r.bottom + 4 }) }}
                      >
                        <Plus size={13} /> {list.length === 0 ? 'Ajouter' : ''}
                      </button>
                    </div>
                  )
                })}
              </div>
            ))}
          </div>
        </div>

        {/* Sous la grille : ce qu'il faut cuisiner, et les courses de la même semaine. */}
        <div className="mt-8 flex flex-wrap items-start gap-10">
          <section className="min-w-[320px] flex-1" aria-label="À cuisiner">
            <div className="section-title">
              <h2 className="mr-auto">À cuisiner <span className="font-normal text-[var(--fg-soft)]">{groups.length > 0 ? groups.length : ''}</span></h2>
              {groups.length > 0 && <button className="btn btn-sm" aria-expanded={showSession} onClick={() => setShowSession((v) => !v)}>{showSession ? 'Masquer la séance' : 'Séance de cuisine'}</button>}
            </div>
            <CookList groups={groups} byId={byId} onOpen={select} />
            {showSession && groups.length > 0 && (
              <div className="mt-5 rounded-xl bg-[var(--bg-side)] p-4">
                <MealPrepView plan={plan} week={week} byId={byId} rows={rows} onUseIdea={(ids, people) => applyIdea(ids, people)} showIdeas={false} />
              </div>
            )}
          </section>
          <section className="w-full max-w-[380px] shrink-0" aria-label="Courses">
            <h2 className="section-title">Courses</h2>
            <ShoppingList plan={plan} week={week} byId={byId} />
          </section>
        </div>

        {/* Repliés en bas : on les ouvre quand on en a besoin (Form se souvient de ce qui est ouvert). */}
        <div className="mt-6">
          <Fold id="nutrition" title="Bilan nutrition de la semaine">
            <NutritionView plan={plan} week={week} byId={byId} rows={rows} only="bilan" />
          </Fold>
          <Fold id="journal" title="Ce que j’ai mangé">
            <NutritionView plan={plan} week={week} byId={byId} rows={rows} only="suivi" />
          </Fold>
          <Fold id="preps" title="Mes meal preps">
            <MyMealPreps rows={rows} byId={byId} onUse={(ids, people) => applyIdea(ids, people)} />
          </Fold>
        </div>
      </div>

      {picker && (() => {
        // Les plats proposés pour ce repas : de saison, une autre protéine que le reste de la journée, des ingrédients déjà achetés.
        const weekIds = [...new Set((plan.weeks[week] ?? []).map((e) => e.recipeId))]
        const sameDay = (plan.weeks[week] ?? []).filter((e) => e.day === picker.day).map((e) => e.recipeId)
        return (
          <DishPicker
            rows={rows}
            title={`Ajouter un plat : ${DAY_NAMES[picker.day].toLowerCase()} ${picker.meal}`}
            subtitle={days[picker.day].toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}
            suggestions={mealSuggestions(candidates, days[picker.day], weekIds, sameDay)}
            again={weekIds}
            header={<MealCount plan={plan} week={week} day={picker.day} meal={picker.meal} count={repeat} onChange={setRepeat} />}
            onClose={() => setPicker(null)}
            onPick={(id) => setPlan((p) => addWithLeftovers(p, week, picker.day, picker.meal, id, DEFAULT_PEOPLE, repeat, newId))}
          />
        )
      })()}
    </div>
  )
}
