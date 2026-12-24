import { describe, expect, it } from 'vitest'
import { exercices, materiels, muscles } from '../src/data'
import { NIVEAUX, type Niveau } from '../src/data/types'
import { estFaisable } from '../src/logic/filtres'
import {
  DUREES, ENVIES, ZONES_SEANCE, dureeBloc, dureeSeance, generer, partageMuscle, alternatives, remplacerPar, typeMouvement,
  type Parametres, type Seance,
} from '../src/logic/generateur'
import { CHOIX_NIVEAUX, remplacer } from './outils'

const cat = { exercices, materiels, muscles }
const parId = new Map(exercices.map((e) => [e.id, e]))
const MATERIELS = [['halteres', 'tapis'], ['tapis'], ['halteres'], [], ['halteres', 'tapis', 'banc-inclinable'], ['banc']]

function* combinaisons(): Generator<Parametres> {
  for (const duree of DUREES)
    for (const envie of ENVIES)
      for (const zone of ZONES_SEANCE)
        for (const niveaux of CHOIX_NIVEAUX)
          for (const monMateriel of MATERIELS) yield { duree, envie, zone, niveaux, monMateriel }
}

const sequence = (s: Seance) => [...s.echauffement, ...s.corps].map((b) => parId.get(b.exerciceId)!)
const nom = (p: Parametres) => `${p.duree} min ${p.envie} ${p.zone} ${p.niveaux.join('+')} [${p.monMateriel.join(',')}]`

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

  it('échauffement de 3 à 5 min sans saut, et aucun étirement en fin de séance', () => {
    for (const p of combinaisons()) {
      const s = generer(p, cat, 7)
      const ech = s.echauffement.reduce((t, b) => t + dureeBloc(b, 'echauffement'), 0)
      expect(ech, nom(p)).toBeGreaterThanOrEqual(150)
      expect(ech, nom(p)).toBeLessThanOrEqual(330)
      for (const b of s.echauffement) expect(parId.get(b.exerciceId)!.impact).toBe(false)
      if (p.envie !== 'Mobilité')
        for (const b of s.corps) expect(parId.get(b.exerciceId)!.categorie, nom(p)).not.toBe('Mobilité')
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
          const p: Parametres = { duree, envie: 'Muscu', zone, niveaux: ['Débutant', 'Intermédiaire'], monMateriel: ['halteres', 'tapis'] }
          const corps = generer(p, cat, g).corps.map((b) => parId.get(b.exerciceId)!)
          for (let i = 1; i < corps.length; i++)
            expect(partageMuscle(corps[i], corps[i - 1]), `${nom(p)} : ${corps[i - 1].id} puis ${corps[i].id}`).toBe(false)
        }
  })

  it('pousse et tire dans une séance haut du corps avec haltères', () => {
    for (const g of [1, 2, 3, 4, 5]) {
      const p: Parametres = { duree: 30, envie: 'Muscu', zone: 'Haut du corps', niveaux: ['Débutant'], monMateriel: ['halteres', 'tapis'] }
      const types = generer(p, cat, g).corps.map((b) => typeMouvement(parId.get(b.exerciceId)!))
      expect(types).toContain('pousser')
      expect(types).toContain('tirer')
    }
  })

  it('ne propose que des exercices faisables avec le matériel coché et jamais plus durs que les niveaux choisis', () => {
    const rang = (n: string) => NIVEAUX.indexOf(n as (typeof NIVEAUX)[number])
    for (const p of combinaisons()) {
      for (const e of sequence(generer(p, cat, 3))) {
        expect(estFaisable(e, p.monMateriel, materiels), `${nom(p)} : ${e.id}`).toBe(true)
        expect(rang(e.niveau)).toBeLessThanOrEqual(Math.max(...p.niveaux.map(rang)))
      }
    }
  })

  it('suit l\'envie choisie', () => {
    const base = { duree: 30, zone: 'Corps entier', niveaux: ['Débutant', 'Intermédiaire', 'Avancé'] as Niveau[], monMateriel: ['halteres', 'tapis'] } satisfies Partial<Parametres>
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
        const p: Parametres = { duree, envie: 'Muscu', zone: 'Corps entier', niveaux: ['Débutant'], monMateriel: ['halteres', 'tapis'] }
        const zones = new Set(generer(p, cat, g).corps.flatMap((b) => parId.get(b.exerciceId)!.musclesPrincipaux.map((m) => zoneDe.get(m))))
        expect(zones.has('haut') && zones.has('bas'), nom(p)).toBe(true)
      }
  })

  it('le même tirage donne la même séance, un autre tirage peut changer', () => {
    const p: Parametres = { duree: 20, envie: 'Mixte', zone: 'Corps entier', niveaux: ['Débutant'], monMateriel: ['halteres', 'tapis'] }
    expect(generer(p, cat, 42)).toEqual(generer(p, cat, 42))
    const differentes = new Set([1, 2, 3, 4, 5].map((g) => JSON.stringify(generer(p, cat, g).corps)))
    expect(differentes.size).toBeGreaterThan(1)
  })

  it('remplacer un exercice garde les règles et change bien l\'exercice', () => {
    for (const p of combinaisons()) {
      let s = generer(p, cat, 11)
      for (let i = 0; i < s.corps.length; i++) {
        const avant = s.corps[i].exerciceId
        s = remplacer(s, 'corps', i, cat, i)
        const seq = sequence(s)
        for (let k = 1; k < seq.length; k++) expect(seq[k].impact && seq[k - 1].impact, nom(p)).toBe(false)
        if (s.corps[i].exerciceId === avant) continue // aucun équivalent disponible : on garde
        expect(s.corps.filter((b) => b.exerciceId === s.corps[i].exerciceId)).toHaveLength(1)
      }
    }
  })

  it('avec tout le matériel, on n\'a que les niveaux choisis (même « Débutant et Avancé » sans intermédiaire)', () => {
    for (const niveaux of [['Débutant'], ['Intermédiaire'], ['Débutant', 'Intermédiaire'], ['Débutant', 'Avancé']] as Niveau[][])
      for (const zone of ZONES_SEANCE.filter((z) => niveaux.includes('Débutant') || z !== 'Bas du corps'))
        for (const g of [1, 2, 3, 4]) {
          const p: Parametres = { duree: 30, envie: 'Muscu', zone, niveaux, monMateriel: ['halteres', 'tapis', 'banc-inclinable'] }
          for (const b of generer(p, cat, g).corps) expect(niveaux, `${nom(p)} : ${b.exerciceId}`).toContain(parId.get(b.exerciceId)!.niveau)
        }
  })

  it('deux niveaux choisis : on trouve bien des exercices des deux', () => {
    const vus: Record<string, number> = {}
    for (let g = 0; g < 20; g++)
      for (const b of generer({ duree: 30, envie: 'Muscu', zone: 'Corps entier', niveaux: ['Débutant', 'Intermédiaire'], monMateriel: ['halteres', 'tapis'] }, cat, g).corps) {
        const n = parId.get(b.exerciceId)!.niveau
        vus[n] = (vus[n] ?? 0) + 1
      }
    expect(Math.min(vus['Débutant'], vus['Intermédiaire'])).toBeGreaterThan(0.25 * (vus['Débutant'] + vus['Intermédiaire']))
  })

  it('les remplaçants proposés d\'abord font travailler un même muscle, et on garde le nombre de séries', () => {
    for (const p of combinaisons()) {
      if (p.monMateriel.length < 2) continue
      const s = generer(p, cat, 5)
      s.corps.forEach((b, i) => {
        const avant = parId.get(b.exerciceId)!
        const { proches, autres } = alternatives(s, 'corps', i, cat)
        for (const e of proches) expect(partageMuscle(e, avant) || (e.categorie === 'Cardio' && avant.categorie === 'Cardio'), `${avant.id} → ${e.id}`).toBe(true)
        const ids = [...proches, ...autres].map((e) => e.id)
        expect(new Set(ids).size).toBe(ids.length)
        expect(ids).not.toContain(avant.id)
        if (proches[0]) {
          const apres = remplacerPar(s, 'corps', i, proches[0].id, cat)
          expect(apres.corps[i].exerciceId).toBe(proches[0].id)
          expect(apres.corps[i].series).toBe(b.series)
          expect(apres.corps.filter((_, k) => k !== i)).toEqual(s.corps.filter((_, k) => k !== i))
        }
      })
    }
  })
})
