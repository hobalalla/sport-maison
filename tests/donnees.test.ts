import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { exercices, materielParId, muscleParId, exerciceParId } from '../src/data'
import { CATEGORIES, CHARGES, NIVEAUX } from '../src/data/types'

const dossier = path.resolve(__dirname, '../src/data/exercices')

describe('fichiers d\'exercices', () => {
  it('contient les 49 exercices de la V1, les 20 sur banc, les 7 du programme pompes et les 54 ajoutés ensuite', () => {
    expect(exercices).toHaveLength(130)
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
      // un poids conseillé si, et seulement si, l'exercice exige des haltères
      expect(ex.charge !== undefined).toBe(ex.materiel.includes('halteres'))
      if (ex.charge) expect(CHARGES).toContain(ex.charge)
      expect(['repetitions', 'duree']).toContain(ex.mode)
      expect(typeof ex.impact).toBe('boolean')
      expect(['à valider', 'validée']).toContain(ex.statutAnimation)
      for (const v of [ex.plusFacile, ex.plusDur]) {
        if (v && 'id' in v) {
          expect(exerciceParId.has(v.id), v.id).toBe(true)
          expect(v.id).not.toBe(ex.id)
        }
        if (v && 'texte' in v) expect(v.texte.length).toBeGreaterThan(10)
      }
      expect(ex.plusDur).not.toBeNull()
      expect(ex.depart.length).toBeGreaterThan(20)
      expect(ex.execution.length).toBeGreaterThanOrEqual(3)
      expect(ex.respiration.length).toBeGreaterThan(10)
      expect(ex.erreurs.length).toBeGreaterThanOrEqual(3)
      const d = ex.dosageDebutant
      expect(d.series).toBeGreaterThan(0)
      expect(d.repos).toBeGreaterThan(0)
      if (ex.mode === 'repetitions') expect(d.repetitions, 'répétitions').toBeGreaterThan(0)
      else expect(d.secondes, 'secondes').toBeGreaterThan(0)
      expect(['à valider', 'validée']).toContain(ex.statutTextes)
    })
  }
})
