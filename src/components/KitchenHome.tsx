import { useEffect, useMemo, useState } from 'react'
import { CalendarPlus, Check, ChevronRight, ChefHat, Clock, Lightbulb, Sprout } from 'lucide-react'
import { TabRail } from '@/components/TabRail'
import { AddToWeekDialog } from '@/components/AddToWeek'
import { ForageBanner } from '@/components/ForageBanner'
import { recipePhotoStyle } from '@/components/RecipeCard'
import { Icon } from '@/components/Icon'
import { useLibrary } from '@/biblio/store/library.ts'
import { parseContent } from '@/lib/content'
import { newId, parseValues } from '@/lib/database'
import { todayIdeas } from '@/lib/kitchenIdeas'
import { dishTitle } from '@/lib/vegTitle'
import { entriesAt, planBatch, MEAL_PLAN_SETTING, parsePlan, serializePlan, weekKey, type Meal, type MealPlan } from '@/lib/mealPlan'
import { MEAL_PREPS_SETTING, parseSavedPreps, readSteps, type SavedPrep, suggestIdeas, type CandidateRecipe } from '@/lib/mealPrep'
import { RECIPE } from '@/lib/recipes'
import { inSeasonNames, monthName } from '@/lib/seasons'
import { shoppingLines } from '@/lib/shoppingList'
import type { ObjectRow } from '@/lib/types'
import { useApp } from '@/store/app'

const dayIndex = (d: Date) => (d.getDay() + 6) % 7
const shortTitle = (t: string) => t.replace(/\s*\(.*\)\s*$/, '')
const num = (v: unknown) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : 0 }
const dayLabel = (d: Date) => d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric' })

/**
 * L'accueil de la cuisine : la date du jour (elle décide de ce qui est de saison et à cueillir), les fruits et légumes du mois,
 * la cueillette autour de Tournai, des idées de plats pour aujourd'hui et des idées de meal prep (3 jours ou la semaine).
 */
export function KitchenHome({ rows, onGo }: { rows: ObjectRow[]; onGo: (tab: 'plan' | 'prep') => void }) {
  const repo = useApp((s) => s.repo)
  const select = useApp((s) => s.select)
  useLibrary((s) => s.root + s.ready) // les photos rangées dans la bibliothèque s'affichent une fois son dossier connu
  const today = useMemo(() => new Date(), [])
  const month = today.getMonth() + 1
  const season = inSeasonNames(month)
  const byId = useMemo(() => new Map(rows.map((r) => [r.id, r])), [rows])

  const [plan, setPlan] = useState<MealPlan | null>(null)
  useEffect(() => { void (repo?.getSetting(MEAL_PLAN_SETTING) ?? Promise.resolve(null)).then((raw) => setPlan(parsePlan(raw))) }, [repo])
  const savePlan = (next: MealPlan) => { setPlan(next); void repo?.setSetting(MEAL_PLAN_SETTING, serializePlan(next)) }

  const candidates = useMemo((): CandidateRecipe[] => rows.map((row) => {
    const blocks = parseContent(row.content) ?? []
    const t = parseValues(row.properties)[RECIPE.type]
    return { id: row.id, title: dishTitle(row), lines: shoppingLines(blocks).lines, steps: readSteps(blocks).steps, type: typeof t === 'string' ? t : null }
  }), [rows])

  // Les recettes déjà prévues cette semaine ne sont pas reproposées.
  const week = weekKey(today)
  // Calculées une fois le planning lu : une idée ajoutée reste affichée (« Ajouté ce soir ») au lieu de disparaître.
  const loaded = plan !== null
  const ideas = useMemo(() => (plan ? todayIdeas(candidates, today, new Set((plan.weeks[week] ?? []).map((e) => e.recipeId))) : []), [candidates, today, loaded, week]) // eslint-disable-line react-hooks/exhaustive-deps
  // « Ajouter » sur une idée : la fenêtre commune (jour, midi ou soir, pour combien de repas).
  const [added, setAdded] = useState<Record<string, true>>({})
  const [adding, setAdding] = useState<string | null>(null)
  const todayMeals = plan ? (['midi', 'soir'] as Meal[]).map((m) => ({ meal: m, entries: entriesAt(plan, week, dayIndex(today), m) })) : []

  const [prepDays, setPrepDays] = useState<3 | 5>(3)
  const [allSeason, setAllSeason] = useState(false)
  const [forage, setForage] = useState(() => localStorage.getItem('form-kitchen-forage') === '1')
  useEffect(() => { try { localStorage.setItem('form-kitchen-forage', forage ? '1' : '0') } catch { /* sans importance */ } }, [forage])
  // Les meal preps enregistrés (composés dans Ma semaine) : à remettre en un clic, à partir de demain.
  const [savedPreps, setSavedPreps] = useState<SavedPrep[]>([])
  useEffect(() => { void (repo?.getSetting(MEAL_PREPS_SETTING) ?? Promise.resolve(null)).then((raw) => setSavedPreps(parseSavedPreps(raw))) }, [repo])
  const prepIdeas = useMemo(() => suggestIdeas(candidates, 3, month, prepDays === 3 ? 2 : 3), [candidates, month, prepDays])
  const [placed, setPlaced] = useState<string | null>(null)
  const startPrep = (ids: string[], days: number = prepDays) => {
    if (!plan) return
    const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1)
    // Chaque plat est cuisiné une fois, ses repas suivants sont des restes ; un repas déjà prévu n'est pas écrasé.
    const { plan: next, placed: n } = planBatch(plan, ids, start, days, 1, newId)
    savePlan(next)
    const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + days - 1)
    setPlaced(n === 0 ? `Du ${dayLabel(start)} au ${dayLabel(end)}, tous les repas sont déjà prévus : rien n’a été changé.` : `${n} repas placés du ${dayLabel(start)} au ${dayLabel(end)}${n < days * 2 ? ' (les repas déjà prévus sont gardés)' : ''}.`)
  }

  const minutes = (id: string) => { const v = parseValues(byId.get(id)?.properties ?? '{}'); return num(v[RECIPE.prep]) + num(v[RECIPE.cook]) }
  const thumb = (id: string, h = 96) => {
    const row = byId.get(id)
    const style = row ? recipePhotoStyle(row) : undefined
    return <div className="flex w-full items-center justify-center bg-[var(--bg-side)]" style={{ height: h, ...style }}>{!style && <Icon value={row?.icon && row.icon !== '🍳' ? row.icon : '🍽️'} size={28} />}</div>
  }

  return (
    <div>
      {/* La saison en une ligne (le reste se déplie), puis la cueillette repliée. */}
      <section className="mb-8" aria-label="De saison">
        <div className="flex flex-wrap items-center gap-1.5 text-sm">
          <span className="mr-1 flex items-center gap-1.5 font-medium"><Sprout size={15} style={{ color: 'var(--green)' }} /> De saison en {monthName(month)}</span>
          {season.length === 0 && <span className="text-[var(--fg-soft)]">rien de noté pour ce mois</span>}
          {(allSeason ? season : season.slice(0, 10)).map((n) => <span key={n} className="rounded-full px-2.5 py-0.5" style={{ background: 'color-mix(in srgb, var(--green) 12%, transparent)' }}>{n}</span>)}
          {season.length > 10 && <button className="rounded-full px-2 py-0.5 text-[var(--fg-soft)] hover:bg-[var(--bg-hover)] hover:text-[var(--fg)]" onClick={() => setAllSeason((v) => !v)}>{allSeason ? 'moins' : `+ ${season.length - 10} autres`}</button>}
        </div>
        <button className="mt-2 flex items-center gap-1.5 text-sm text-[var(--fg-soft)] hover:text-[var(--fg)]" aria-expanded={forage} onClick={() => setForage((v) => !v)}>
          <ChevronRight size={15} className="transition-transform" style={{ transform: forage ? 'rotate(90deg)' : undefined }} /> À cueillir autour de Tournai
        </button>
        {forage && <div className="mt-2"><ForageBanner rows={rows} /></div>}
      </section>

      <section className="mb-8" aria-label="Idées pour aujourd'hui">
        <h2 className="section-title"><Lightbulb size={16} /> Idées pour aujourd’hui</h2>
        <p className="mb-3 text-sm text-[var(--fg-soft)]">
          {todayMeals.map(({ meal, entries }) => `${meal === 'midi' ? 'Midi' : 'Soir'} : ${entries.length ? entries.map((e) => shortTitle((byId.get(e.recipeId) ? dishTitle(byId.get(e.recipeId)!) : ""))).join(', ') : 'rien de prévu'}`).join(' · ')}
          {' · '}<button className="underline hover:text-[var(--fg)]" onClick={() => onGo('plan')}>ouvrir Ma semaine</button>
        </p>
        {!loaded ? <p className="text-sm text-[var(--fg-soft)]">Chargement des idées…</p> : ideas.length === 0 && <p className="text-sm text-[var(--fg-soft)]">Pas d’idée pour aujourd’hui : ajoute des recettes avec leurs ingrédients, ou tout est déjà prévu cette semaine.</p>}
        <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))' }}>
          {ideas.map((i) => (
            <div key={i.id} className="flex flex-col overflow-hidden rounded-xl border border-[var(--border)]">
              <button onClick={() => select(i.id)} aria-label={`Ouvrir ${i.title}`}>{thumb(i.id)}</button>
              <div className="flex flex-1 flex-col p-2.5">
                <button className="mb-0.5 text-left text-sm font-medium leading-snug hover:underline" onClick={() => select(i.id)}>{shortTitle(i.title)}</button>
                <div className="mb-2 text-xs text-[var(--fg-soft)]">
                  {minutes(i.id) > 0 && <span className="mr-1.5 inline-flex items-center gap-0.5"><Clock size={11} /> {minutes(i.id)} min</span>}
                  {i.inSeason.length > 0 && <span className="mr-1.5 rounded px-1 py-px" style={{ background: 'color-mix(in srgb, var(--green) 15%, transparent)', color: 'var(--green)' }}>de saison</span>}
                  {i.reasons.filter((r) => !r.startsWith('de saison')).join(' · ')}
                </div>
                <div className="mt-auto flex gap-1.5">
                  {added[i.id] ? <span className="flex items-center gap-1 text-xs" style={{ color: 'var(--green)' }}><Check size={13} /> Ajouté à ma semaine</span> : (
                    <button className="btn btn-sm" onClick={() => setAdding(i.id)}><CalendarPlus size={13} /> Ajouter</button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="mb-8" aria-label="Idées de meal prep">
        <div className="section-title flex-wrap !gap-3">
          <h2 className="flex items-center gap-2"><ChefHat size={16} /> Idées de meal prep</h2>
          <TabRail kind="radio" small label="Durée du meal prep" items={[{ id: '3', label: '3 jours' }, { id: '5', label: 'La semaine (5 jours)' }]} value={String(prepDays) as '3' | '5'} onChange={(d) => { setPrepDays(d === '3' ? 3 : 5); setPlaced(null) }} />
        </div>
        <p className="mb-3 text-sm text-[var(--fg-soft)]">{prepDays === 3 ? 'Deux plats' : 'Trois plats'} cuisinés en une fois, pour midi et soir à partir de demain.</p>
        {placed && <p className="mb-3 text-sm" style={{ color: 'var(--green)' }}>{placed} <button className="underline" onClick={() => onGo('prep')}>Voir Ma semaine</button></p>}
        {prepIdeas.length === 0 && <p className="text-sm text-[var(--fg-soft)]">Pas encore assez de recettes pour composer un meal prep : il en faut au moins {prepDays === 3 ? 'deux' : 'trois'}, avec leurs ingrédients.</p>}
        <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))' }}>
          {prepIdeas.map((idea) => (
            <div key={idea.ids.join()} className="flex flex-col overflow-hidden rounded-xl border border-[var(--border)]">
              <div className="flex">{idea.ids.map((id) => <button key={id} className="min-w-0 flex-1" onClick={() => select(id)} aria-label={`Ouvrir ${byId.get(id)?.title ?? ''}`}>{thumb(id, 72)}</button>)}</div>
              <div className="flex flex-1 flex-col p-2.5">
                <div className="mb-1 text-sm font-medium leading-snug">{idea.titles.map(shortTitle).join(' + ')}</div>
                <div className="mb-2 text-xs text-[var(--fg-soft)]">{idea.reasons.join(' · ')}</div>
                <button className="btn btn-primary btn-sm mt-auto self-start" onClick={() => startPrep(idea.ids)}>Prévoir à partir de demain</button>
              </div>
            </div>
          ))}
        </div>
        {savedPreps.length > 0 && (
          <div className="mt-4">
            <div className="mb-2 text-sm font-medium">Mes meal preps</div>
            <div className="flex flex-wrap gap-2">
              {savedPreps.map((sp) => {
                const ids = sp.recipeIds.filter((id) => byId.has(id))
                return (
                  <div key={sp.id} className="flex items-center gap-3 rounded-lg border border-[var(--border)] py-1.5 pl-3 pr-1.5">
                    <div className="min-w-0">
                      <div className="text-sm font-medium">{sp.name}</div>
                      <div className="max-w-[18rem] truncate text-xs text-[var(--fg-soft)]">{ids.map((id) => shortTitle(dishTitle(byId.get(id)!))).join(' + ')}</div>
                    </div>
                    <button className="btn btn-sm" disabled={ids.length === 0} onClick={() => startPrep(ids, ids.length >= 3 ? 5 : 3)}>Prévoir</button>
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </section>
      {adding && plan && byId.get(adding) && (
        <AddToWeekDialog row={byId.get(adding)!} plan={plan} onClose={() => setAdding(null)}
          onSave={(next, message) => { savePlan(next); setAdded((a) => ({ ...a, [adding]: true })); useApp.setState({ toast: message }); window.setTimeout(() => useApp.setState({ toast: null }), 3500) }} />
      )}
    </div>
  )
}
