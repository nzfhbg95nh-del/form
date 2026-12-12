// La recette à lire en cuisinant : les ingrédients (en groupes) et les étapes, dans sa version d'origine ou végé.
// La version végé reprend sa liste d'ingrédients si elle en a une, et ajoute « Ce qui change » au-dessus des étapes.
// Logique pure, testée automatiquement.

import { readSteps } from './mealPrep'
import { readIngredients, variantGroups, type IngredientGroup } from './shoppingList'
import { variantSection } from './vegTitle'

export interface CookView {
  ingredients: IngredientGroup[]
  steps: string[]
  /** Ce qui change dans les étapes pour la version végé (vide pour l'originale). */
  changes: string[]
  /** La phrase de remplacement (« Le poulet est remplacé par des pois chiches »), pour la version végé. */
  intro: string | null
  /** La recette a une version sans viande écrite. */
  hasVeg: boolean
  /** Nom de la section végé (« Version sans viande : Curry de pois chiches »). */
  vegHeading: string | null
}

export function cookView(blocks: unknown, veg: boolean): CookView {
  const { main, variant } = readIngredients(blocks)
  const { steps, variantSteps } = readSteps(blocks)
  const section = variantSection(blocks)
  const hasVeg = section !== null
  const clean = (groups: IngredientGroup[]) => groups.filter((g) => g.lines.length > 0 || g.label)
  if (!veg || !hasVeg) return { ingredients: clean(main), steps, changes: [], intro: null, hasVeg, vegHeading: section?.heading ?? null }
  const ingredients = variant && variant.length > 0 ? variantGroups(main, variant) : main
  return { ingredients: clean(ingredients), steps, changes: variantSteps, intro: section.intro || null, hasVeg, vegHeading: section.heading }
}

/** Une recette encore vide : ni ingrédient ni étape. */
export const isEmptyRecipe = (v: CookView) => v.ingredients.every((g) => g.lines.length === 0) && v.steps.length === 0
