import { describe, expect, it } from 'vitest'
import { vegSwaps } from './vegSwaps'

describe('par quoi remplacer la viande', () => {
  it('propose une piste pour chaque viande, dans l’ordre de la recette', () => {
    const s = vegSwaps(['500 g d’escalope de poulet, coupée en cubes', '100 g de lardons', '2 oignons'])
    expect(s.map((x) => x.meat)).toEqual(['poulet', 'lardons, jambon'])
    expect(s[0].sub).toContain('tofu')
  })
  it('viande hachée : lentilles ou soja, pas aussi « bœuf »', () => {
    expect(vegSwaps(['400 g de bœuf haché']).map((x) => x.meat)).toEqual(['viande hachée'])
  })
  it('bouillon et sauce de poisson ont leur propre remplacement ; « ail haché » n’est pas de la viande', () => {
    expect(vegSwaps(['500 ml de bouillon d’os de poulet', '2 gousses d’ail haché']).map((x) => x.sub)).toEqual(['bouillon de légumes'])
    expect(vegSwaps(['1 c. à soupe de sauce de poisson']).map((x) => x.meat)).toEqual(['sauce de poisson'])
  })
  it('rien à remplacer dans une recette sans viande', () => {
    expect(vegSwaps(['200 g de pois chiches', '1 courgette'])).toEqual([])
  })
})
