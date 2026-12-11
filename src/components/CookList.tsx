import { Repeat } from 'lucide-react'
import { recipePhotoStyle } from '@/components/RecipeCard'
import { Icon } from '@/components/Icon'
import { DAY_NAMES, type CookGroup, type Meal } from '@/lib/mealPlan'
import { dishTitle } from '@/lib/vegTitle'
import type { ObjectRow } from '@/lib/types'

const slotLabel = (day: number, meal: Meal) => `${DAY_NAMES[day].toLowerCase()} ${meal}`

/** « À cuisiner » : un plat par ligne, quand le cuisiner, et les repas qui en reprennent les restes. */
export function CookList({ groups, byId, onOpen }: { groups: CookGroup[]; byId: Map<string, ObjectRow>; onOpen: (id: string) => void }) {
  if (groups.length === 0) return <p className="text-sm text-[var(--fg-soft)]">Rien à cuisiner cette semaine : ajoute des plats dans la grille.</p>
  return (
    <ul className="space-y-1">
      {groups.map(({ cooked, leftovers }) => {
        const row = byId.get(cooked.recipeId)
        const style = row ? recipePhotoStyle(row) : undefined
        return (
          <li key={cooked.id} className="flex items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-[var(--bg-hover)]">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-md bg-[var(--bg-side)]" style={style}>
              {!style && <Icon value={row?.icon && row.icon !== '🍳' ? row.icon : '🍽️'} size={20} />}
            </span>
            <div className="min-w-0 flex-1">
              <button type="button" className="block max-w-full truncate text-left text-sm font-medium hover:underline" onClick={() => row && onOpen(row.id)}>{row ? dishTitle(row) : 'Recette supprimée'}</button>
              <div className="flex flex-wrap items-center gap-x-1.5 text-xs text-[var(--fg-soft)]">
                <span>À cuisiner {slotLabel(cooked.day, cooked.meal)}</span>
                {leftovers.length > 0 && (
                  <span className="inline-flex items-center gap-1" style={{ color: 'var(--green)' }} title={`Restes : ${leftovers.map((l) => slotLabel(l.day, l.meal)).join(', ')}`}>
                    <Repeat size={11} /> puis {leftovers.length} repas en restes
                  </span>
                )}
              </div>
            </div>
            <span className="shrink-0 text-xs tabular-nums text-[var(--fg-soft)]">{1 + leftovers.length} repas</span>
          </li>
        )
      })}
    </ul>
  )
}
