import { describe, expect, it } from 'vitest'
import { exercices, materiels, muscles } from '../src/data'
import { NIVEAUX } from '../src/data/types'
import { estFaisable } from '../src/logic/filtres'
import {
  DUREES, ENVIES, ZONES_SEANCE, dureeBloc, dureeSeance, generer, partageMuscle, remplacer, typeMouvement,
  type Parametres, type Seance,
} from '../src/logic/generateur'

const cat = { exercices, materiels, muscles }
const parId = new Map(exercices.map((e) => [e.id, e]))
const MATERIELS = [['halteres', 'tapis'], ['tapis'], ['halteres'], [], ['halteres', 'tapis', 'banc-inclinable'], ['banc']]

function* combinaisons(): Generator<Parametres> {
  for (const duree of DUREES)
    for (const envie of ENVIES)
      for (const zone of ZONES_SEANCE)
        for (const niveau of NIVEAUX)
          for (const monMateriel of MATERIELS) yield { duree, envie, zone, niveau, monMateriel }
}

const sequence = (s: Seance) => [...s.echauffement, ...s.corps, ...s.retourAuCalme].map((b) => parId.get(b.exerciceId)!)
const nom = (p: Parametres) => `${p.duree} min ${p.envie} ${p.zone} ${p.niveau} [${p.monMateriel.join(',')}]`

describe('générateur de séance', () => {
  const graines = [1, 2, 3]

  it('respecte la durée demandée (à 10 % ou 1 min 30 près)', () => {
    for (const p of combinaisons())
      for (const g of graines) {
        const s = generer(p, cat, g)
        const ecart = Math.abs(dureeSeance(s) - p.duree * 60)
        expect(ecart, nom(p)).toBeLessThanOrEqual(Math.max(90, p.duree * 6))
      }
  })

  it('échauffement de 3 à 5 min, retour au calme avec étirement des ischios', () => {
    for (const p of combinaisons()) {
      const s = generer(p, cat, 7)
      const ech = s.echauffement.reduce((t, b) => t + dureeBloc(b, 'echauffement'), 0)
      expect(ech, nom(p)).toBeGreaterThanOrEqual(150)
      expect(ech, nom(p)).toBeLessThanOrEqual(330)
      expect(s.retourAuCalme.map((b) => b.exerciceId), nom(p)).toContain('etirement-ischios-debout')
      for (const b of s.echauffement) expect(parId.get(b.exerciceId)!.impact).toBe(false)
    }
  })

  it('jamais deux exercices avec sauts à la suite, ni deux fois le même exercice à la suite', () => {
    for (const p of combinaisons())
      for (const g of graines) {
        const seq = sequence(generer(p, cat, g))
        for (let i = 1; i < seq.length; i++) {
          expect(seq[i].impact && seq[i - 1].impact, `${nom(p)} : ${seq[i - 1].id} puis ${seq[i].id}`).toBe(false)
          expect(seq[i].id).not.toBe(seq[i - 1].id)
        }
      }
  })

  it('le premier cardio du corps de séance est sans saut', () => {
    for (const p of combinaisons())
      for (const g of graines) {
        const premier = generer(p, cat, g).corps.map((b) => parId.get(b.exerciceId)!).find((e) => e.categorie === 'Cardio')
        if (premier) expect(premier.impact, nom(p)).toBe(false)
      }
  })

  it('alterne les groupes musculaires quand le catalogue le permet (séances muscu avec haltères et tapis)', () => {
    for (const duree of DUREES)
      for (const zone of ZONES_SEANCE)
        for (const g of [1, 2, 3, 4, 5]) {
          const p: Parametres = { duree, envie: 'Muscu', zone, niveau: 'Intermédiaire', monMateriel: ['halteres', 'tapis'] }
          const corps = generer(p, cat, g).corps.map((b) => parId.get(b.exerciceId)!)
          for (let i = 1; i < corps.length; i++)
            expect(partageMuscle(corps[i], corps[i - 1]), `${nom(p)} : ${corps[i - 1].id} puis ${corps[i].id}`).toBe(false)
        }
  })

  it('pousse et tire dans une séance haut du corps avec haltères', () => {
    for (const g of [1, 2, 3, 4, 5]) {
      const p: Parametres = { duree: 30, envie: 'Muscu', zone: 'Haut du corps', niveau: 'Débutant', monMateriel: ['halteres', 'tapis'] }
      const types = generer(p, cat, g).corps.map((b) => typeMouvement(parId.get(b.exerciceId)!))
      expect(types).toContain('pousser')
      expect(types).toContain('tirer')
    }
  })

  it('ne propose que des exercices faisables avec le matériel coché et au bon niveau', () => {
    const rang = (n: string) => NIVEAUX.indexOf(n as (typeof NIVEAUX)[number])
    for (const p of combinaisons()) {
      for (const e of sequence(generer(p, cat, 3))) {
        expect(estFaisable(e, p.monMateriel, materiels), `${nom(p)} : ${e.id}`).toBe(true)
        expect(rang(e.niveau)).toBeLessThanOrEqual(rang(p.niveau))
      }
    }
  })

  it('suit l\'envie choisie', () => {
    const base = { duree: 30, zone: 'Corps entier', niveau: 'Avancé', monMateriel: ['halteres', 'tapis'] } as const
    const cats = (envie: Parametres['envie']) => generer({ ...base, envie }, cat, 1).corps.map((b) => parId.get(b.exerciceId)!.categorie)
    expect(cats('Cardio').every((c) => c === 'Cardio' || c === 'Corps entier')).toBe(true)
    expect(cats('Mobilité').every((c) => c === 'Mobilité' || c === 'Gainage')).toBe(true)
    expect(cats('Mixte')).toContain('Cardio')
    expect(cats('Mixte')).toContain('Muscu')
  })

  it('une séance mixte contient toujours du cardio et de la muscu', () => {
    for (const p of combinaisons()) {
      if (p.envie !== 'Mixte' || p.duree < 20) continue
      for (const g of graines) {
        const cats = generer(p, cat, g).corps.map((b) => parId.get(b.exerciceId)!.categorie)
        expect(cats, nom(p)).toContain('Cardio')
        expect(cats.some((c) => c === 'Muscu' || c === 'Corps entier'), nom(p)).toBe(true)
      }
    }
  })

  it('une séance corps entier fait travailler le haut et le bas du corps', () => {
    const zoneDe = new Map(muscles.map((m) => [m.id, m.zone]))
    for (const duree of [20, 30, 45] as const)
      for (const g of [1, 2, 3, 4, 5]) {
        const p: Parametres = { duree, envie: 'Muscu', zone: 'Corps entier', niveau: 'Débutant', monMateriel: ['halteres', 'tapis'] }
        const zones = new Set(generer(p, cat, g).corps.flatMap((b) => parId.get(b.exerciceId)!.musclesPrincipaux.map((m) => zoneDe.get(m))))
        expect(zones.has('haut') && zones.has('bas'), nom(p)).toBe(true)
      }
  })

  it('le même tirage donne la même séance, un autre tirage peut changer', () => {
    const p: Parametres = { duree: 20, envie: 'Mixte', zone: 'Corps entier', niveau: 'Débutant', monMateriel: ['halteres', 'tapis'] }
    expect(generer(p, cat, 42)).toEqual(generer(p, cat, 42))
    const differentes = new Set([1, 2, 3, 4, 5].map((g) => JSON.stringify(generer(p, cat, g).corps)))
    expect(differentes.size).toBeGreaterThan(1)
  })

  it('remplacer un exercice garde les règles et change bien l\'exercice', () => {
    for (const p of combinaisons()) {
      let s = generer(p, cat, 11)
      for (let i = 0; i < s.corps.length; i++) {
        const avant = s.corps[i].exerciceId
        s = remplacer(s, 'corps', i, cat, i + 1)
        const seq = sequence(s)
        for (let k = 1; k < seq.length; k++) expect(seq[k].impact && seq[k - 1].impact, nom(p)).toBe(false)
        if (s.corps[i].exerciceId === avant) continue // aucun équivalent disponible : on garde
        expect(s.corps.filter((b) => b.exerciceId === s.corps[i].exerciceId)).toHaveLength(1)
      }
    }
  })
})
