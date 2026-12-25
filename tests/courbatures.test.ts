import { describe, expect, it } from 'vitest'
import { exercices, materiels, muscles } from '../src/data'
import zones from '../src/data/corps-zones.json'
import { epargne, memes, suivante, type Courbatures } from '../src/logic/courbatures'
import { ENVIES, ZONES_SEANCE, generer, type Parametres, type Section, type Seance } from '../src/logic/generateur'
import { remplacer } from './outils'

const cat = { exercices, materiels, muscles }
const parId = new Map(exercices.map((e) => [e.id, e]))
const tous = (s: Seance) => [...s.echauffement, ...s.corps].map((b) => parId.get(b.exerciceId)!)
const p = (courbatures: Courbatures, plus: Partial<Parametres> = {}): Parametres => ({
  duree: 30, envie: 'Muscu', zone: 'Corps entier', techniques: ['Simple', 'À apprendre', 'Technique'], monMateriel: ['halteres', 'tapis', 'banc-inclinable'], courbatures, ...plus,
})

const CAS: Courbatures[] = [
  ...muscles.flatMap((m): Courbatures[] => [{ [m.id]: 'legere' }, { [m.id]: 'forte' }]),
  { quadriceps: 'forte', fessiers: 'forte', ischios: 'legere', mollets: 'legere' },
  { pectoraux: 'forte', triceps: 'legere', 'epaules-avant': 'legere' },
  Object.fromEntries(muscles.map((m) => [m.id, 'forte'])),
]

describe('courbatures', () => {
  it('chaque muscle peut être touché sur le dessin, de face ou de dos', () => {
    for (const m of muscles) expect(m.id in zones.face || m.id in zones.dos, m.id).toBe(true)
  })

  it('un appui : légère, deux : forte, trois : rien', () => {
    const un = suivante({}, 'biceps')
    const deux = suivante(un, 'biceps')
    expect([un, deux, suivante(deux, 'biceps')]).toEqual([{ biceps: 'legere' }, { biceps: 'forte' }, {}])
    expect(memes(un, { biceps: 'legere' })).toBe(true)
    expect(memes(un, deux)).toBe(false)
  })

  it('légère : évite le muscle principal ; forte : évite aussi le muscle secondaire', () => {
    const rowing = parId.get('rowing-buste-penche')! // dorsaux et biceps, lombaires en second
    expect(epargne(rowing, { biceps: 'legere' })).toBe(false)
    expect(epargne(rowing, { lombaires: 'legere' })).toBe(true)
    expect(epargne(rowing, { lombaires: 'forte' })).toBe(false)
  })

  it('la séance épargne toujours les muscles choisis, échauffement et remplacements compris', () => {
    for (const c of CAS)
      for (const envie of ENVIES)
        for (const zone of ZONES_SEANCE) {
          let s = generer(p(c, { envie, zone }), cat, 3)
          expect(tous(s).filter((e) => !epargne(e, c)).map((e) => e.id)).toEqual([])
          for (const section of ['echauffement', 'corps'] as Section[])
            for (let i = 0; i < s[section].length; i++) s = remplacer(s, section, i, cat, i)
          expect(tous(s).filter((e) => !epargne(e, c)).map((e) => e.id)).toEqual([])
        }
  })

  it('avec les jambes courbaturées, il reste une vraie séance pour le haut du corps', () => {
    const s = generer(p({ quadriceps: 'forte', fessiers: 'forte', ischios: 'forte', mollets: 'forte' }, { zone: 'Haut du corps' }), cat, 1)
    expect(s.corps.length).toBeGreaterThanOrEqual(3)
  })
})
