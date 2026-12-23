import { describe, expect, it } from 'vitest'
import { exerciceParId, exercices } from '../src/data'
import { ANGLES_CRANS, cranBanc } from '../src/logic/banc'

const animations = import.meta.glob<{ banc?: { dossier?: number } }>('../src/data/animations/*.json', { eager: true, import: 'default' })

describe('réglage du banc', () => {
  it('chaque exercice sur banc a un cran, les autres non', () => {
    for (const ex of exercices) {
      const banc = ex.materiel.includes('banc') || ex.materiel.includes('banc-inclinable')
      expect(cranBanc(ex) !== null, ex.id).toBe(banc)
      expect(ex.dossier !== undefined, ex.id).toBe(ex.materiel.includes('banc-inclinable'))
    }
  })

  it("le dossier annoncé est celui de l'animation, et le cran choisi en est proche", () => {
    for (const ex of exercices) {
      const cran = cranBanc(ex)
      if (cran === null) continue
      expect(animations[`../src/data/animations/${ex.id}.json`].banc?.dossier, ex.id).toBe(ex.dossier)
      expect(Math.abs(ANGLES_CRANS[cran - 1] - (ex.dossier ?? 0)), ex.id).toBeLessThanOrEqual(6)
    }
  })

  it('les crans attendus', () => {
    const cran = (id: string) => cranBanc(exerciceParId.get(id)!)
    expect(cran('developpe-epaules-assis')).toBe(1)
    expect(cran('curl-incline')).toBe(3)
    for (const id of ['developpe-incline-halteres', 'rowing-poitrine-appuyee', 'oiseau-incline-banc']) expect(cran(id), id).toBe(5)
    for (const id of ['developpe-couche-halteres', 'hip-thrust-banc', 'pompes-declinees-banc']) expect(cran(id), id).toBe(9)
    expect(cran('pompes-classiques')).toBeNull()
  })
})
