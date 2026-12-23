import { describe, expect, it } from 'vitest'
import { exercices, materiels, muscles } from '../src/data'
import { convertirV1 } from '../src/storage/pompes'
import { PALIER_OBJECTIF, PALIERS } from '../src/data/programmePompes'
import { estFaisable } from '../src/logic/filtres'
import { changementsDePoids, dureeSeance } from '../src/logic/generateur'
import {
  apresSeance, courbaturesGenantes, demarrer, marcheDuJour, paliersPossibles, prochaineSeance, seancePompes, type EtatPompes, type Ressenti,
} from '../src/logic/programmePompes'

const SANS = ['halteres', 'tapis']
const cat = { exercices, materiels, muscles }
const parId = new Map(exercices.map((e) => [e.id, e]))
const JOUR = 24 * 3600 * 1000
const T0 = Date.parse('2027-01-04T18:00:00Z')
const MATERIELS = [[], ['tapis'], ['halteres', 'tapis'], ['halteres', 'tapis', 'banc'], ['halteres', 'tapis', 'banc-inclinable']]

/** Fait des séances tous les 2 jours, avec ces réponses. */
function enchainer(e: EtatPompes, reponses: Ressenti[], mat: string[] = ['halteres', 'tapis'], debut = T0) {
  reponses.forEach((r, i) => {
    const t = debut + i * 2 * JOUR
    const { palier, marche } = marcheDuJour(e, t, mat, cat)
    e = apresSeance(e, r, { palier, marche }, t, mat, cat)
  })
  return e
}

describe('programme pompes', () => {
  it('à chaque marche : une séance faisable, de 12 à 26 minutes, sans changement de poids', () => {
    for (const mat of MATERIELS)
      for (const p of paliersPossibles(mat, cat))
        p.marches.forEach((_, marche) => {
          const s = seancePompes({ palier: p.index, marche }, mat, cat)
          const tous = [...s.echauffement, ...s.corps, ...s.retourAuCalme]
          const nom = `palier ${p.numero} marche ${marche + 1} [${mat}]`
          expect(dureeSeance(s) / 60, nom).toBeGreaterThanOrEqual(12)
          expect(dureeSeance(s) / 60, nom).toBeLessThanOrEqual(26)
          expect(changementsDePoids(s), nom).toEqual([])
          for (const b of tous) {
            const e = parId.get(b.exerciceId)!
            expect(e, b.exerciceId).toBeDefined()
            // le tapis est un confort : le programme marche aussi sur un sol nu
            expect(estFaisable(e, [...mat, 'tapis'], materiels), `${nom} : ${e.id}`).toBe(true)
            expect(b.repetitions ?? b.secondes, e.id).toBeGreaterThan(0)
          }
          for (let i = 1; i < tous.length; i++) expect(tous[i].exerciceId, nom).not.toBe(tous[i - 1].exerciceId)
          expect(tous[s.numeroPrincipal - 1].exerciceId).toBe(p.exercice)
        })
  })

  it('dans un palier, chaque marche demande plus de travail que la précédente', () => {
    for (const p of PALIERS) for (let i = 1; i < p.marches.length; i++) {
      const [a, b] = [p.marches[i - 1], p.marches[i]]
      expect(b[0] * b[1], p.titre).toBeGreaterThan(a[0] * a[1])
    }
  })

  it('facile : on monte ; dur : on refait une fois puis on monte', () => {
    expect(enchainer(demarrer(0), ['facile'])).toMatchObject({ palier: 0, marche: 1 })
    expect(enchainer(demarrer(0), ['dur'])).toMatchObject({ palier: 0, marche: 0, durs: 1 })
    expect(enchainer(demarrer(0), ['dur', 'dur'])).toMatchObject({ palier: 0, marche: 1, durs: 0 })
    expect(enchainer(demarrer(0), ['facile', 'facile', 'facile', 'facile'])).toMatchObject({ palier: 1, marche: 0 })
  })

  it('pas réussi : on refait, puis on redescend, sans jamais passer sous la première marche', () => {
    expect(enchainer(demarrer(3), ['facile', 'rate'])).toMatchObject({ palier: 3, marche: 1, rates: 1 })
    expect(enchainer(demarrer(3), ['facile', 'rate', 'rate'])).toMatchObject({ palier: 3, marche: 0, rates: 0 })
    expect(enchainer(demarrer(3), ['rate', 'dur', 'rate'])).toMatchObject({ palier: 3, marche: 0, rates: 1 })
    expect(enchainer(demarrer(3), ['rate', 'rate'])).toMatchObject({ palier: 1, marche: 2 })
    expect(enchainer(demarrer(0), ['rate', 'rate', 'rate', 'rate'])).toMatchObject({ palier: 0, marche: 0 })
  })

  it('on atteint 10 pompes d\'affilée, puis le sommet dépend du matériel', () => {
    expect(PALIERS[PALIER_OBJECTIF]).toMatchObject({ exercice: 'pompes-classiques' })
    expect(PALIERS[PALIER_OBJECTIF].marches.at(-1)![1]).toBe(10)
    const tout = Array<Ressenti>(60).fill('facile')
    expect(enchainer(demarrer(0), tout)).toMatchObject({ palier: 7, marche: 3 })
    expect(enchainer(demarrer(0), tout, ['halteres', 'banc-inclinable'])).toMatchObject({ palier: 8, marche: 3 })
  })

  it('conseille un jour de repos, et repart plus bas après une longue pause', () => {
    const e = enchainer(demarrer(3), ['facile', 'facile'])
    const fin = T0 + 2 * JOUR
    expect(prochaineSeance(demarrer(0), T0)).toBeUndefined()
    expect(prochaineSeance(e, fin + JOUR)).toBeDefined()
    expect(prochaineSeance(e, fin + 2 * JOUR)).toBeUndefined()
    expect(marcheDuJour(e, fin + 13 * JOUR, SANS, cat)).toEqual({ palier: 3, marche: 2, pause: 0 })
    expect(marcheDuJour(e, fin + 15 * JOUR, SANS, cat)).toEqual({ palier: 3, marche: 1, pause: 15 })
    expect(marcheDuJour(e, fin + 45 * JOUR, SANS, cat)).toEqual({ palier: 1, marche: 2, pause: 45 })
    // la séance de reprise compte à partir de la marche vraiment faite
    const { palier, marche } = marcheDuJour(e, fin + 15 * JOUR, SANS, cat)
    expect(apresSeance(e, 'facile', { palier, marche }, fin + 15 * JOUR, [], cat)).toMatchObject({ palier: 3, marche: 2 })
  })

  it('prévient si les muscles des pompes sont courbaturés', () => {
    expect(courbaturesGenantes(3, { triceps: 'legere', mollets: 'forte' }, cat)).toEqual(['triceps'])
    expect(courbaturesGenantes(3, { mollets: 'forte' }, cat)).toEqual([])
  })

  it('le palier banc vient entre la table et les genoux, seulement si on a un banc', () => {
    const titres = (mat: string[]) => paliersPossibles(mat, cat).slice(0, 4).map((p) => `${p.numero} ${p.exercice}`)
    expect(titres(['banc-inclinable'])).toEqual(['1 pompes-mur', '2 pompes-table', '3 pompes-inclinees-banc', '4 pompes-genoux'])
    expect(titres(SANS)).toEqual(['1 pompes-mur', '2 pompes-table', '3 pompes-genoux', '4 pompes-descente-lente'])
    expect(paliersPossibles(SANS, cat)[2].repere).toContain('table')
    const tout = Array<Ressenti>(4).fill('facile')
    expect(enchainer(demarrer(1), tout, ['banc'])).toMatchObject({ palier: 2, marche: 0 })
    expect(enchainer(demarrer(1), tout)).toMatchObject({ palier: 3, marche: 0 })
    expect(enchainer(demarrer(3), ['rate', 'rate'], ['banc'])).toMatchObject({ palier: 2, marche: 2 })
    // banc décoché en cours de route : palier possible juste en dessous
    expect(marcheDuJour({ ...demarrer(2), marche: 1 }, T0, SANS, cat)).toEqual({ palier: 1, marche: 1, pause: 0 })
  })

  it("l'avancement enregistré avant le palier banc reste sur le même exercice", () => {
    const j = (palier: number) => ({ palier, marche: 0, date: new Date(T0).toISOString(), ressenti: 'facile' as const })
    const e = convertirV1({ palier: 2, marche: 3, durs: 1, rates: 0, journal: [j(1), j(2)] })
    expect(e).toMatchObject({ palier: 3, marche: 3, durs: 1 })
    expect(PALIERS[e.palier].exercice).toBe('pompes-genoux')
    expect(e.journal.map((x) => PALIERS[x.palier].exercice)).toEqual(['pompes-table', 'pompes-genoux'])
  })
})
