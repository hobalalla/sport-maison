import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { exercices } from '../src/data'
import type { Animation } from '../src/engine3d/types'
import { karaoke, LECTURE_MIN, RALENTI } from '../src/logic/consignes'

const dossier = new URL('../src/data/animations/', import.meta.url)
const animations = new Map(
  readdirSync(dossier).filter((f) => f.endsWith('.json')).map((f) => [f.slice(0, -5), JSON.parse(readFileSync(new URL(f, dossier), 'utf8')) as Animation]),
)

describe.each(exercices.map((e) => [e.id, e] as const))('consignes de %s', (id, ex) => {
  const anim = animations.get(id)!
  const k = karaoke(anim, ex.execution)

  it('a une phrase essentielle courte', () => {
    expect(ex.essentiel.length).toBeGreaterThan(8)
    expect(ex.essentiel.length).toBeLessThanOrEqual(50)
  })
  it('tient en peu de lignes', () => {
    expect(k.lignes.length).toBeGreaterThanOrEqual(2)
    expect(k.lignes.length).toBeLessThanOrEqual(5)
    expect(k.lignes.map((l) => l.texte).join(' ').split(' ').length).toBeLessThanOrEqual(62)
  })
  it('éclaire une seule ligne à la fois, assez longtemps', () => {
    if (!k.suivi) return
    const ligneDe = anim.phases.map((_, i) => k.lignes.flatMap((l, n) => (l.phases.includes(i) ? [n] : [])))
    for (const l of ligneDe) expect(l).toHaveLength(1)
    for (const v of k.vitesses) expect(v).toBeLessThanOrEqual(RALENTI)
    let temps = 0
    anim.phases.forEach((p, i) => {
      temps += p.duree / k.vitesses[i]
      if (ligneDe[i + 1]?.[0] !== ligneDe[i][0]) {
        expect(temps).toBeGreaterThanOrEqual(LECTURE_MIN - 1e-6)
        temps = 0
      }
    })
  })
})

it('les gestes rapides gardent un texte fixe, les gestes lents sont suivis', () => {
  const suivi = (id: string) => karaoke(animations.get(id)!, exercices.find((e) => e.id === id)!.execution).suivi
  for (const id of ['jumping-jacks', 'mountain-climbers', 'corde-a-sauter', 'farmer-walk']) expect(suivi(id), id).toBe(false)
  for (const id of ['squat-goblet', 'pompes-genoux', 'burpees', 'bird-dog']) expect(suivi(id), id).toBe(true)
})
