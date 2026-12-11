import { describe, expect, it } from 'vitest'
import { addEntry, cookGroups, emptyPlan, planBatch } from './mealPlan'

describe('cookGroups (« À cuisiner »)', () => {
  const ids = () => { let n = 0; return () => `e${++n}` }
  it('un meal prep de 2 plats : 2 plats à cuisiner, chacun avec ses restes', () => {
    const { plan } = planBatch(emptyPlan(), ['a', 'b'], new Date(2026, 11, 14), 3, 1, ids())
    const g = cookGroups(plan, '2026-12-14')
    expect(g.map((x) => x.cooked.recipeId)).toEqual(['a', 'b'])
    expect(g.map((x) => x.leftovers.length)).toEqual([2, 2])
  })
  it('les restes d’un plat cuisiné la semaine d’avant ne sont pas à cuisiner', () => {
    const { plan } = planBatch(emptyPlan(), ['a'], new Date(2026, 11, 19), 3, 1, ids())
    expect(cookGroups(plan, '2026-12-21')).toEqual([])
    expect(cookGroups(plan, '2026-12-14')[0].leftovers).toHaveLength(3)
  })
  it('dans l’ordre de la semaine', () => {
    let p = addEntry(emptyPlan(), '2026-12-14', 3, 'soir', 'z', 1, 'x1')
    p = addEntry(p, '2026-12-14', 0, 'midi', 'y', 1, 'x2')
    expect(cookGroups(p, '2026-12-14').map((x) => x.cooked.recipeId)).toEqual(['y', 'z'])
  })
})
