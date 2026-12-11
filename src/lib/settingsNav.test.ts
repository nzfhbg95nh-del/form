import { describe, expect, it } from 'vitest'
import { searchSettings, SETTINGS_INDEX, SETTINGS_ITEMS } from './settingsNav'

describe('recherche dans les Réglages', () => {
  it('trouve un réglage sans tenir compte des accents ni des majuscules', () => {
    expect(searchSettings('theme').map((e) => e.label)).toContain('Thème')
    expect(searchSettings('SIRET')[0].page).toBe('identity')
  })
  it('trouve par des mots en plus', () => {
    expect(searchSettings('belgique').some((e) => e.page === 'billing')).toBe(true)
    expect(searchSettings('usb').some((e) => e.page === 'backup')).toBe(true)
  })
  it('trouve les pages elles-mêmes', () => {
    expect(searchSettings('relances').some((e) => e.page === 'reminders')).toBe(true)
  })
  it('ne renvoie rien pour une recherche vide ou inconnue', () => {
    expect(searchSettings('  ')).toEqual([])
    expect(searchSettings('zzzz')).toEqual([])
  })
  it('chaque réglage pointe vers une entrée qui existe', () => {
    const ids = new Set(SETTINGS_ITEMS.map((it) => it.id))
    for (const e of SETTINGS_INDEX) expect(ids.has(e.page)).toBe(true)
  })
})
