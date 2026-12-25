import { describe, expect, it } from 'vitest'
import { exercices } from '../src/data'
import { animations } from '../src/data/animations'
import { fautesDe } from '../src/data/fautes'
import table from '../src/data/fautes.json'
import { creerFaute } from '../src/engine3d/fautes'
import { creerLecteur, OS, type Squelette } from '../src/engine3d/squelette'

const points = (s: Squelette) => [s.bassin, s.poitrine, s.tete, ...[...s.bras, ...s.jambes].flatMap((m) => [m.milieu, m.bout])]

describe('erreurs à éviter en 3D', () => {
  it('chaque exercice montre au moins une erreur, et chaque erreur a un titre et un conseil', () => {
    expect(Object.keys(table).sort()).toEqual(exercices.map((e) => e.id).sort())
    for (const ex of exercices) {
      const f = fautesDe(ex)
      expect(f.length, ex.id).toBeGreaterThan(0)
      expect(f.length, ex.id).toBeLessThanOrEqual(4)
      // deux boutons au même nom : on ne saurait pas lequel choisir
      expect(new Set(f.map((x) => x.court)).size, ex.id).toBe(f.length)
      for (const x of f) {
        expect(x.titre?.length, x.cle).toBeGreaterThan(5)
        expect(x.conseil.length, x.cle).toBeGreaterThan(20)
        expect(x.court.length, x.cle).toBeLessThanOrEqual(20)
      }
    }
  })

  for (const ex of exercices) {
    it(`${ex.id} : l'erreur se voit, reste fluide et ne passe pas sous le sol`, () => {
      const anim = animations.get(ex.id)!
      const bon = creerLecteur(anim)
      for (const f of fautesDe(ex)) {
        const faux = creerFaute(anim, f)
        expect(faux.phases.map((p) => p.legende), f.cle).toEqual(anim.phases.map((p) => p.legende))
        const l = creerLecteur(faux)
        if (f.type === 'vite') {
          expect(l.duree, f.cle).toBeLessThan(bon.duree * 0.75)
          continue
        }
        // la différence avec le bon geste
        let ecart = 0
        for (const n of Object.keys(anim.poses)) {
          const a = points(bon.poses[n])
          points(l.poses[n]).forEach((p, i) => { ecart = Math.max(ecart, p.distanceTo(a[i])) })
          ecart = Math.max(ecart, Math.abs((faux.poses[n].poignet ?? 0) - (anim.poses[n].poignet ?? 0)) / 300)
          ecart = Math.max(ecart, Math.abs((faux.poses[n].dos ?? 0) - (anim.poses[n].dos ?? 0)) / 300)
        }
        expect(ecart, `${f.cle} ${f.type} : différence visible`).toBeGreaterThan(0.019)
        let avant = points(l.etat(0).squelette).map((p) => p.clone())
        const pas = 1 / 60
        for (let t = pas; t <= l.duree; t += pas) {
          const s = l.etat(t).squelette
          const ici = points(s)
          ici.forEach((p, i) => {
            expect(p.distanceTo(avant[i]), `${f.cle} ${f.type} : saut à ${t.toFixed(2)} s, point ${i}`).toBeLessThan(0.24)
            expect(p.y, `${f.cle} ${f.type} : sous le sol à ${t.toFixed(2)} s, point ${i}`).toBeGreaterThan(-0.012)
          })
          for (const b of s.bras) expect(Math.abs(b.racine.distanceTo(b.milieu) - OS.bras), f.cle).toBeLessThan(0.01)
          avant = ici.map((p) => p.clone())
        }
      }
    })
  }
})
