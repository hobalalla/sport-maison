import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { exercices, materielParId, muscleParId, exerciceParId } from '../src/data'
import { CATEGORIES, NIVEAUX } from '../src/data/types'

const dossier = path.resolve(__dirname, '../src/data/exercices')

describe('fichiers d\'exercices', () => {
  it('contient les 49 exercices de la V1', () => {
    expect(exercices).toHaveLength(49)
  })

  it('chaque fichier porte le nom de son id, et les ids sont uniques', () => {
    const fichiers = fs.readdirSync(dossier).map((f) => f.replace(/\.json$/, ''))
    expect(new Set(fichiers).size).toBe(fichiers.length)
    for (const f of fichiers) {
      const ex = JSON.parse(fs.readFileSync(path.join(dossier, f + '.json'), 'utf8'))
      expect(ex.id, f).toBe(f)
      expect(ex.id).toMatch(/^[a-z0-9-]+$/)
    }
  })

  for (const ex of exercices) {
    it(`${ex.id} est valide`, () => {
      expect(ex.nom.length).toBeGreaterThan(2)
      expect(CATEGORIES).toContain(ex.categorie)
      expect(NIVEAUX).toContain(ex.niveau)
      expect(ex.musclesPrincipaux.length).toBeGreaterThan(0)
      for (const m of [...ex.musclesPrincipaux, ...ex.musclesSecondaires]) expect(muscleParId.has(m), m).toBe(true)
      for (const m of ex.musclesSecondaires) expect(ex.musclesPrincipaux).not.toContain(m)
      for (const m of [...ex.materiel, ...ex.materielOptionnel]) expect(materielParId.has(m), m).toBe(true)
      expect(['repetitions', 'duree']).toContain(ex.mode)
      expect(typeof ex.impact).toBe('boolean')
      expect(['à valider', 'validée']).toContain(ex.statutAnimation)
      if (ex.plusFacile && 'id' in ex.plusFacile) {
        expect(exerciceParId.has(ex.plusFacile.id), ex.plusFacile.id).toBe(true)
        expect(ex.plusFacile.id).not.toBe(ex.id)
      }
    })
  }
})
