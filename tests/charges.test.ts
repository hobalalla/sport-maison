import { describe, expect, it } from 'vitest'
import { exercices, materiels, muscles } from '../src/data'
import { CHARGES } from '../src/data/types'
import { changementsPossibles, DUREE_REGLAGE, jouable, type Changements } from '../src/logic/charges'
import { etapes } from '../src/logic/deroule'
import {
  changementsDePoids, chargeDepart, completer, DUREES, dureeSeance, ENVIES, generer, pourDebloquer, ZONES_SEANCE,
  type Parametres, type Seance,
} from '../src/logic/generateur'
import { exercicesPour, muscleVise, niveauTravail, travailParMuscle } from '../src/logic/travail'
import { CHOIX_TECHNIQUES, remplacer } from './outils'

const cat = { exercices, materiels, muscles }
const parId = new Map(exercices.map((e) => [e.id, e]))
const MATERIELS = [['halteres', 'tapis'], ['halteres'], ['halteres', 'tapis', 'banc-inclinable']]

function* combinaisons(): Generator<Parametres> {
  for (const changements of [0, 1, 2] as Changements[])
    for (const duree of DUREES)
      for (const envie of ENVIES)
        for (const zone of ZONES_SEANCE)
          for (const techniques of CHOIX_TECHNIQUES) for (const monMateriel of MATERIELS) yield { changements, duree, envie, zone, techniques, monMateriel }
}
const nom = (p: Parametres) => `${p.changements} chgt ${p.duree} min ${p.envie} ${p.zone} ${p.techniques.join('+')} [${p.monMateriel}]`

function verifier(s: Seance) {
  const p = s.parametres
  const max = changementsPossibles(p.changements, p.duree) as number
  expect(changementsDePoids(s).length, nom(p)).toBeLessThanOrEqual(max)
  const rangs = s.corps.filter((b) => b.charge).map((b) => CHARGES.indexOf(b.charge!))
  expect(rangs, nom(p)).toEqual([...rangs].sort((a, b) => a - b)) // du plus lourd au plus léger
  for (const b of s.corps) {
    const e = parId.get(b.exerciceId)!
    expect(!!b.charge, e.id).toBe(!!e.charge)
    expect(jouable(e, b.charge), `${nom(p)} : ${e.id} en ${b.charge}`).toBe(true)
    expect(!!b.adapte, e.id).toBe(!!e.charge && e.charge !== b.charge)
  }
}

describe('changements de poids des haltères', () => {
  const toutes = [...combinaisons()].map((p, i) => generer(p, cat, i))

  it('jamais plus que le maximum choisi, toujours du plus lourd au plus léger, jamais trop lourd', () => {
    for (const s of toutes) verifier(s)
  })

  it('la durée demandée reste respectée, temps de réglage compris', () => {
    for (const s of toutes) {
      const d = s.parametres.duree
      expect(Math.abs(dureeSeance(s) - d * 60), nom(s.parametres)).toBeLessThanOrEqual(Math.max(90, d * 6))
    }
  })

  it('« remplacer » n\'ajoute aucun changement de poids', () => {
    for (let s of toutes) {
      const avant = changementsDePoids(s).length
      for (let i = 0; i < s.corps.length; i++) s = remplacer(s, 'corps', i, cat, i)
      verifier(s)
      expect(changementsDePoids(s).length, nom(s.parametres)).toBeLessThanOrEqual(avant)
    }
  })

  it('la séance guidée fait une étape de réglage, sans chronomètre, juste avant le bon exercice', () => {
    for (const s of toutes) {
      const e = etapes(s)
      const reglages = e.flatMap((x, i) => (x.type === 'reglage' ? [{ x, suivante: e[i + 1] }] : []))
      expect(reglages.map(({ x }) => x.charge)).toEqual(changementsDePoids(s).map((c) => c.charge))
      for (const { x, suivante } of reglages) {
        expect(suivante.type).toBe('effort')
        expect(x.prochain.bloc.charge).toBe(x.charge)
        if (suivante.type === 'effort') expect(suivante.bloc).toBe(x.prochain.bloc)
      }
      for (let i = 1; i < e.length; i++) expect(e[i].type).not.toBe(e[i - 1].type)
    }
    expect(DUREE_REGLAGE).toBeGreaterThanOrEqual(60)
    expect(toutes.some((s) => changementsDePoids(s).length > 0)).toBe(true)
  })

  it('sans maximum choisi (« libre »), chaque exercice a son poids conseillé et rien n\'est compté', () => {
    const s = generer({ duree: 30, envie: 'Muscu', zone: 'Haut du corps', techniques: ['Simple'], monMateriel: ['halteres'], changements: 'libre' }, cat, 2)
    for (const b of s.corps) expect(b.charge).toBe(parId.get(b.exerciceId)!.charge)
    expect(changementsDePoids(s)).toEqual([])
    expect(chargeDepart(s)).toBeUndefined()
  })
})

describe('muscles travaillés', () => {
  const p: Parametres = { duree: 30, envie: 'Muscu', zone: 'Haut du corps', techniques: ['Simple'], monMateriel: ['halteres', 'tapis'], changements: 1 }

  it('compte une série par muscle principal, une demie par muscle qui aide', () => {
    const s: Seance = {
      parametres: p, echauffement: [],
      corps: [{ exerciceId: 'rowing-buste-penche', series: 3, repetitions: 10, repos: 75, parCote: false, charge: 'lourd' }],
    }
    const t = travailParMuscle(s, parId)
    expect([t.dorsaux, t.biceps, t.lombaires, t.quadriceps]).toEqual([3, 3, 1.5, undefined])
    expect([3, 1.5, 0, undefined].map(niveauTravail)).toEqual(['bien', 'peu', undefined, undefined])
    expect(exercicesPour('lombaires', s, parId).map((x) => [x.ex.id, x.principal])).toEqual([['rowing-buste-penche', false]])
  })

  it('une séance de 30 min du haut du corps en travaille la grande majorité, avec un seul changement de poids', () => {
    for (let g = 0; g < 40; g++) {
      const s = generer(p, cat, g)
      const t = travailParMuscle(s, parId)
      const vises = muscles.filter((m) => muscleVise(m, p))
      expect(vises.filter((m) => t[m.id]).length, `tirage ${g}`).toBeGreaterThanOrEqual(7)
    }
  })

  it('« compléter » ajoute un muscle oublié sans en perdre, ni changer les règles', () => {
    let reussis = 0
    for (const q of combinaisons()) {
      if (q.envie === 'Cardio') continue
      const s = generer(q, cat, 5)
      const n = completer(s, cat)
      if (!n) continue
      reussis++
      verifier(n)
      const vises = muscles.filter((m) => muscleVise(m, q)).map((m) => m.id)
      const [avant, apres] = [travailParMuscle(s, parId), travailParMuscle(n, parId)]
      for (const m of vises) if (avant[m]) expect(apres[m], m).toBeGreaterThan(0)
      expect(vises.filter((m) => apres[m]).length).toBeGreaterThan(vises.filter((m) => avant[m]).length)
      expect(Math.abs(dureeSeance(n) - dureeSeance(s))).toBeLessThanOrEqual(120)
      const ids = n.corps.map((b) => b.exerciceId)
      expect(new Set(ids).size - new Set(s.corps.map((b) => b.exerciceId)).size).toBeGreaterThanOrEqual(0)
    }
    expect(reussis).toBeGreaterThan(20)
  }, 30_000)

  it('explique pourquoi un muscle ne peut pas être travaillé', () => {
    const base = { ...p, monMateriel: ['halteres', 'tapis'] }
    expect(pourDebloquer('dorsaux', { ...base, monMateriel: ['tapis'] }, cat)).toEqual({ technique: 'À apprendre', materiel: ['halteres'] })
    expect(pourDebloquer('dorsaux', base, cat)).toBeNull()
    expect(pourDebloquer('dorsaux', { ...base, techniques: ['Simple', 'À apprendre'] }, cat)).toBeNull()
    expect(pourDebloquer('dorsaux', { ...base, monMateriel: ['halteres', 'banc'] }, cat)).toBeNull()
    expect(pourDebloquer('dorsaux', { ...base, techniques: ['Simple', 'À apprendre', 'Technique'], courbatures: { biceps: 'forte', 'haut-du-dos': 'legere', pectoraux: 'legere' } }, cat)).toEqual({ courbatures: true })
    expect(pourDebloquer('pectoraux', { ...base, monMateriel: [] }, cat)).toBeNull()
  })
})
