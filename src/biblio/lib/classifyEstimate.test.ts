import { describe, expect, it } from 'vitest'
import { thresholdEstimate } from './classifyEstimate.ts'

describe('estimation sous le curseur de confiance', () => {
  it('donne la part rangée et la part juste, arrondie au pas de 5 %', () => {
    expect(thresholdEstimate(0.4)).toEqual({ ranged: 81, right: 86 })
    expect(thresholdEstimate(0.42)).toEqual({ ranged: 81, right: 86 })
    expect(thresholdEstimate(0.1)).toEqual({ ranged: 99, right: 79 })
  })
})
