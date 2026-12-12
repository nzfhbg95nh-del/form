import { describe, expect, it } from 'vitest'
import { cookView, isEmptyRecipe } from './cookView'

const t = (text: string) => [{ type: 'text', text }]
const h = (text: string, level = 2) => ({ type: 'heading', props: { level }, content: t(text) })
const li = (text: string) => ({ type: 'checkListItem', content: t(text) })
const num = (text: string) => ({ type: 'numberedListItem', content: t(text) })
const p = (text: string) => ({ type: 'paragraph', content: t(text) })

const recipe = [
  { type: 'portions', props: { servings: 4 } },
  h('Ingrédients'),
  li('600 g de poulet'),
  li('2 oignons'),
  h('Tzatziki', 3),
  li('1 concombre'),
  li('250 g de yaourt grec'),
  h('Étapes'),
  num('Faire revenir les oignons.'),
  num('Ajouter le poulet et cuire 20 min.'),
]
const withVeg = [
  ...recipe,
  h('Version sans viande : Curry de pois chiches'),
  p('Le poulet est remplacé par des pois chiches.'),
  h('Ingrédients de cette version', 3),
  li('2 boîtes de pois chiches'),
  li('2 oignons'),
  li('Le tzatziki de la recette, sans changement'),
  h('Ce qui change', 3),
  num('Ajouter les pois chiches égouttés, 10 min suffisent.'),
]

describe('vue en cuisinant', () => {
  it('la recette d’origine : ses groupes d’ingrédients et ses étapes', () => {
    const v = cookView(recipe, true)
    expect(v.hasVeg).toBe(false)
    expect(v.ingredients).toEqual([{ label: '', lines: ['600 g de poulet', '2 oignons'] }, { label: 'Tzatziki', lines: ['1 concombre', '250 g de yaourt grec'] }])
    expect(v.steps).toHaveLength(2)
    expect(v.changes).toEqual([])
  })
  it('la version végé : ses ingrédients, le groupe repris de la recette, et ce qui change', () => {
    const v = cookView(withVeg, true)
    expect(v.hasVeg).toBe(true)
    expect(v.ingredients).toEqual([{ label: '', lines: ['2 boîtes de pois chiches', '2 oignons'] }, { label: 'Tzatziki', lines: ['1 concombre', '250 g de yaourt grec'] }])
    expect(v.ingredients.flatMap((g) => g.lines).join(' ')).not.toContain('poulet')
    expect(v.intro).toBe('Le poulet est remplacé par des pois chiches.')
    expect(v.changes).toEqual(['Ajouter les pois chiches égouttés, 10 min suffisent.'])
    expect(v.steps).toEqual(['Faire revenir les oignons.', 'Ajouter le poulet et cuire 20 min.'])
  })
  it('on peut toujours revenir à l’originale', () => {
    const v = cookView(withVeg, false)
    expect(v.hasVeg).toBe(true)
    expect(v.ingredients[0].lines).toContain('600 g de poulet')
    expect(v.changes).toEqual([])
  })
  it('une version végé sans liste d’ingrédients garde ceux de la recette', () => {
    const v = cookView([...recipe, h('Version sans viande'), p('Le poulet est remplacé par du tofu.')], true)
    expect(v.ingredients[0].lines).toContain('600 g de poulet')
    expect(v.intro).toBe('Le poulet est remplacé par du tofu.')
  })
  it('une recette vide', () => {
    expect(isEmptyRecipe(cookView([h('Ingrédients'), li(''), h('Étapes'), num('')], true))).toBe(true)
    expect(isEmptyRecipe(cookView(recipe, true))).toBe(false)
  })
})
