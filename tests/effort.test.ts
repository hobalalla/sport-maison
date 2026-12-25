import { describe, expect, it } from 'vitest'
import { exerciceParId, exercices, materiels, muscles } from '../src/data'
import { TECHNIQUES } from '../src/data/types'
import {
  annonce, apresAvis, aSaPortee, blocDe, CRAN_MAX, CRAN_MIN, doser, INTENSITES, seNote, type Crans, type Suivi,
} from '../src/logic/effort'
import { dureeEffort, dureeSeance, ENVIES, generer, ZONES_SEANCE, type Parametres } from '../src/logic/generateur'
import { convertirNiveaux } from '../src/storage/conversion'

const cat = { exercices, materiels, muscles }
const nomDe = (id: string) => exerciceParId.get(id)?.nom
const base: Parametres = { duree: 30, envie: 'Muscu', zone: 'Corps entier', techniques: ['Simple', 'À apprendre'], monMateriel: ['halteres', 'tapis', 'banc-inclinable'], changements: 1 }

describe('dose personnelle', () => {
  it('un cran de plus change une seule chose : la quantité, ou alors le poids ou la vitesse', () => {
    for (const ex of exercices.filter(seNote)) {
      const dose = (c: number) => doser(blocDe(ex), ex, c)
      const quantite = (c: number) => dose(c).repetitions ?? dose(c).secondes!
      expect(dose(0), ex.id).toEqual(blocDe(ex))
      for (let c = CRAN_MIN; c < CRAN_MAX - 1; c++) {
        const [a, b] = [dose(c), dose(c + 1)]
        const etage = a.plusLourd !== b.plusLourd || a.tempo !== b.tempo
        if (etage) expect(quantite(c + 1), `${ex.id} ${c}`).toBeLessThanOrEqual(quantite(c))
        else expect(quantite(c + 1), `${ex.id} ${c}`).toBeGreaterThanOrEqual(quantite(c))
        expect([a.series, a.repos], ex.id).toEqual([b.series, b.repos])
        expect(annonce(ex, c, c + 1, nomDe).length).toBeGreaterThan(10)
      }
      expect(quantite(CRAN_MIN), ex.id).toBeLessThan(quantite(0))
      expect(quantite(3), ex.id).toBeLessThanOrEqual(Math.max(quantite(0) * 2, quantite(0) + 3))
    }
  })

  it('tranquille est plus léger que normale, intense est plus dur, et les étirements ne bougent pas', () => {
    for (const ex of exercices) {
      const [t, n, i] = INTENSITES.map((x) => doser(blocDe(ex), ex, 0, x))
      if (!seNote(ex)) {
        expect([t, i]).toEqual([n, n])
        continue
      }
      expect(dureeEffort(t), ex.id).toBeLessThan(dureeEffort(n))
      expect(dureeEffort(i), ex.id).toBeGreaterThan(dureeEffort(n))
      expect(t.repos).toBeGreaterThanOrEqual(n.repos)
      expect(i.repos).toBeLessThanOrEqual(n.repos)
    }
  })

  it('les réponses : facile monte, dur descend, deux fois bien monte, sans réponse rien ne bouge', () => {
    const suite = (...avis: ('facile' | 'bien' | 'dur')[]) =>
      avis.reduce<Suivi | undefined>((s, a, i) => apresAvis(s, a, 'Normale', `s${i}`), undefined)!.cran
    expect([suite('facile'), suite('dur'), suite('bien'), suite('bien', 'bien'), suite('bien', 'dur', 'bien')]).toEqual([1, -1, 0, 1, -1])
    expect(suite(...Array<'dur'>(9).fill('dur'))).toBe(CRAN_MIN)
    expect(suite(...Array<'facile'>(20).fill('facile'))).toBe(CRAN_MAX)
    // une séance tranquille est faite pour être facile, une intense pour être dure
    expect(apresAvis(undefined, 'facile', 'Tranquille', 'a').cran).toBe(0)
    expect(apresAvis(undefined, 'dur', 'Intense', 'a').cran).toBe(0)
  })

  it('changer d\'avis pendant la même séance ne compte qu\'une fois', () => {
    let s = apresAvis({ cran: 2, biens: 1 }, 'facile', 'Normale', 'a')
    expect(s.cran).toBe(3)
    s = apresAvis(s, 'dur', 'Normale', 'a')
    expect(s.cran).toBe(1)
    s = apresAvis(s, 'bien', 'Normale', 'a')
    expect(s.cran).toBe(3) // un « bien » la fois d'avant, un aujourd'hui
    expect(apresAvis(s, 'facile', 'Normale', 'b').cran).toBe(4)
  })
})

describe('exercices proposés selon les progrès', () => {
  const exigeants = exercices.filter((e) => e.exigeant)

  it('un exercice exigeant n\'arrive jamais tout seul au début, à aucune intensité', () => {
    for (const intensite of INTENSITES)
      for (const envie of ENVIES)
        for (const zone of ZONES_SEANCE)
          for (const g of [1, 2, 3, 4]) {
            const s = generer({ ...base, envie, zone, intensite, techniques: [...TECHNIQUES] }, cat, g)
            for (const b of [...s.echauffement, ...s.corps]) expect(exerciceParId.get(b.exerciceId)!.exigeant, b.exerciceId).toBeFalsy()
          }
  })

  it('chaque exercice exigeant s\'ouvre quand on a progressé sur une version plus facile', () => {
    for (const e of exigeants) {
      const crans: Crans = Object.fromEntries(exercices.filter((x) => x.id !== e.id).map((x) => [x.id, 4]))
      expect(aSaPortee(e, { crans }, cat), e.id).toBe(true)
      expect(aSaPortee(e, { crans: {} }, cat), e.id).toBe(false)
      expect(aSaPortee(e, { crans: { [e.id]: 0 } }, cat), `${e.id} : « je sais le faire »`).toBe(true)
    }
  })

  it('un exercice trop dur trois fois de suite n\'est plus proposé, un exercice acquis laisse la place au plus dur', () => {
    const compte = (crans: Crans, id: string) => {
      let n = 0
      for (let g = 0; g < 40; g++) if (generer({ ...base, zone: 'Haut du corps', crans }, cat, g).corps.some((b) => b.exerciceId === id)) n++
      return n
    }
    expect(compte({ 'pompes-inclinees-banc': CRAN_MIN }, 'pompes-inclinees-banc')).toBe(0)
    expect(compte({ 'pompes-genoux': CRAN_MAX, 'pompes-inclinees-banc': CRAN_MAX, 'pompes-descente-lente': CRAN_MAX, 'pompes-serrees-banc': CRAN_MAX }, 'pompes-classiques')).toBeGreaterThan(0)
    expect(compte({}, 'pompes-classiques')).toBe(0)
  })

  it('garde la durée demandée quelle que soit la dose', () => {
    for (const intensite of INTENSITES)
      for (const envie of ENVIES)
        for (const duree of [10, 20, 30, 45] as const)
          for (const cran of [-2, 0, 3, 6]) {
            const crans = Object.fromEntries(exercices.map((e) => [e.id, cran]))
            const s = generer({ ...base, envie, duree, intensite, crans }, cat, 5)
            expect(Math.abs(dureeSeance(s) - duree * 60), `${envie} ${duree} ${intensite} ${cran}`).toBeLessThanOrEqual(Math.max(90, duree * 6))
          }
  })
})

it('les anciens réglages (niveau, niveaux) deviennent des techniques', () => {
  expect(convertirNiveaux({ niveaux: ['Débutant', 'Intermédiaire'], duree: 20 })).toEqual({ techniques: ['Simple', 'À apprendre'], duree: 20 })
  expect(convertirNiveaux({ niveau: 'Avancé' })).toEqual({ techniques: ['Technique'] })
  expect(convertirNiveaux({ niveau: null, techniques: ['Simple'] })).toEqual({ techniques: ['Simple'] })
})
