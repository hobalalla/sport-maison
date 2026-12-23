import { describe, expect, it } from 'vitest'
import { exercices, materiels, muscles } from '../src/data'
import { dureeSeance, generer } from '../src/logic/generateur'
import { etapes, nombreExercices, PREPARATION } from '../src/logic/deroule'

const cat = { exercices, materiels, muscles }

describe('déroulé de la séance guidée', () => {
  const s = generer({ duree: 20, envie: 'Mixte', zone: 'Corps entier', niveau: 'Débutant', monMateriel: ['halteres', 'tapis'] }, cat, 3)
  const e = etapes(s)

  it('commence par une préparation et finit par un effort', () => {
    expect(e[0].type).toBe('preparation')
    expect(e[e.length - 1].type).toBe('effort')
  })

  it('alterne effort et repos, avec toutes les séries de chaque exercice', () => {
    for (let i = 1; i < e.length; i++) expect(e[i].type).not.toBe(e[i - 1].type)
    const efforts = e.filter((x) => x.type === 'effort')
    const attendu = [...s.echauffement, ...s.corps, ...s.retourAuCalme].reduce((t, b) => t + b.series, 0)
    expect(efforts).toHaveLength(attendu)
    expect(Math.max(...efforts.map((x) => (x.type === 'effort' ? x.numero : 0)))).toBe(nombreExercices(s))
  })

  it('le repos annonce le bon exercice suivant', () => {
    e.forEach((x, i) => {
      if (x.type !== 'repos') return
      const suivant = e[i + 1]
      expect(suivant.type).toBe('effort')
      if (suivant.type === 'effort') {
        expect(suivant.bloc).toBe(x.prochain.bloc)
        expect(suivant.serie).toBe(x.prochain.serie)
      }
    })
  })

  it('la durée chronométrée correspond à l\'estimation du générateur', () => {
    const chrono = e.reduce((t, x) => t + (x.type === 'effort' ? (x.secondes ?? x.bloc.repetitions! * 3 * (x.bloc.parCote ? 2 : 1)) : (x.secondes ?? 0)), 0)
    // l'estimation compte une transition après le dernier exercice ; le déroulé, une préparation au début
    expect(Math.abs(chrono - dureeSeance(s))).toBeLessThanOrEqual(PREPARATION + 30)
  })
})
