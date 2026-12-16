import { describe, expect, it } from 'vitest'
import { buildJobs, EMPTY_SAVER, onlySite } from './saver.ts'

const s = { ...EMPTY_SAVER, igUser: 'moi', igCookies: 'ig.txt', pinUrl: 'https://www.pinterest.com/moi/', pinCookies: 'pin.txt' }

describe('un bouton de téléchargement par site', () => {
  it('le bouton Pinterest ne touche jamais à Instagram', () => {
    expect(buildJobs(onlySite(s, 'pinterest')).jobs.map((j) => j.url)).toEqual(['https://www.pinterest.com/moi/'])
  })

  it('le bouton Instagram ne demande rien à Pinterest, même sans lien de profil', () => {
    const r = buildJobs(onlySite({ ...s, pinUrl: '' }, 'instagram'))
    expect(r.problem).toBeNull()
    expect(r.jobs.map((j) => j.cookies)).toEqual(['ig.txt'])
  })
})
