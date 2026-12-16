import { describe, expect, it } from 'vitest'
import { exercices, muscleParId } from '../src/data'
import { creerLecteur, OS, resoudrePose } from '../src/engine3d/squelette'

const avecAnim = exercices.filter((e) => e.animation)
const PILOTES = ['squat-goblet', 'pompes-genoux', 'developpe-sol-halteres', 'rowing-buste-penche', 'planche']

describe('animations', () => {
  it('les 5 exercices pilotes ont une animation', () => {
    for (const id of PILOTES) expect(avecAnim.map((e) => e.id)).toContain(id)
  })

  it('les 49 exercices ont une animation', () => {
    expect(exercices.filter((e) => !e.animation).map((e) => e.id)).toEqual([])
  })

  for (const ex of avecAnim) {
    const anim = ex.animation!
    describe(ex.id, () => {
      it('les phases s\'enchaînent en boucle et citent des poses qui existent', () => {
        expect(anim.phases.length).toBeGreaterThan(0)
        anim.phases.forEach((ph, i) => {
          expect(anim.poses[ph.de], ph.de).toBeDefined()
          expect(anim.poses[ph.a], ph.a).toBeDefined()
          expect(ph.duree).toBeGreaterThan(0)
          expect(ph.legende.length).toBeGreaterThan(10)
          const suivante = anim.phases[(i + 1) % anim.phases.length]
          expect(suivante.de, `phase ${i + 1}`).toBe(ph.a)
        })
      })

      it('les efforts portent sur des muscles connus, entre 0 et 1, et les muscles principaux travaillent', () => {
        const max: Record<string, number> = {}
        for (const p of Object.values(anim.poses)) {
          for (const [m, e] of Object.entries(p.effort)) {
            expect(muscleParId.has(m), m).toBe(true)
            expect(e).toBeGreaterThanOrEqual(0)
            expect(e).toBeLessThanOrEqual(1)
            max[m] = Math.max(max[m] ?? 0, e)
          }
        }
        for (const m of ex.musclesPrincipaux) expect(max[m] ?? 0, m).toBeGreaterThanOrEqual(0.5)
      })

      it('chaque pose respecte la longueur des os et reste au-dessus du sol', () => {
        for (const [nom, pose] of Object.entries(anim.poses)) {
          const s = resoudrePose(pose)
          const tol = 0.04
          for (const b of s.bras) {
            expect(Math.abs(b.racine.distanceTo(b.milieu) - OS.bras), `${nom} bras`).toBeLessThan(tol)
            expect(Math.abs(b.milieu.distanceTo(b.bout) - OS.avantBras), `${nom} avant-bras`).toBeLessThan(tol)
            expect(b.racine.distanceTo(b.bout), `${nom} main atteignable`).toBeLessThanOrEqual(OS.bras + OS.avantBras + 0.01)
          }
          for (const j of s.jambes) {
            expect(Math.abs(j.racine.distanceTo(j.milieu) - OS.cuisse), `${nom} cuisse`).toBeLessThan(tol)
            expect(Math.abs(j.milieu.distanceTo(j.bout) - OS.jambe), `${nom} jambe`).toBeLessThan(tol)
            expect(j.racine.distanceTo(j.bout), `${nom} pied atteignable`).toBeLessThanOrEqual(OS.cuisse + OS.jambe + 0.01)
          }
          const points = [s.bassin, s.poitrine, s.tete, ...s.bras.flatMap((b) => [b.milieu, b.bout]), ...s.jambes.flatMap((j) => [j.milieu, j.bout])]
          for (const p of points) expect(p.y, `${nom} sous le sol`).toBeGreaterThanOrEqual(0.02)
        }
      })

      it('le lecteur tourne sur toute la boucle', () => {
        const l = creerLecteur(anim)
        for (let t = 0; t < l.duree * 2; t += 0.1) {
          const { squelette } = l.etat(t)
          expect(Number.isFinite(squelette.bras[0].milieu.x)).toBe(true)
        }
      })
    })
  }
})
