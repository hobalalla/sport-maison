import { existsSync, statSync } from 'node:fs'
import { Vector3 } from 'three'
import { describe, expect, it } from 'vitest'
import { exercices, muscleParId } from '../src/data'
import { animations } from '../src/data/animations'
import { creerClip, creerLecteur, NB_OS, OS, type Squelette } from '../src/engine3d/squelette'

/** Images par seconde du contrôle : deux fois plus fin que l'écran. */
const FINESSE = 120

function articulations(s: Squelette): [string, Vector3][] {
  const cote = ['droit', 'gauche']
  return [
    ['bassin', s.bassin], ['poitrine', s.poitrine], ['tête', s.tete],
    ...s.bras.flatMap((b, i): [string, Vector3][] => [[`coude ${cote[i]}`, b.milieu], [`main ${cote[i]}`, b.bout]]),
    ...s.jambes.flatMap((b, i): [string, Vector3][] => [[`genou ${cote[i]}`, b.milieu], [`pied ${cote[i]}`, b.bout]]),
  ]
}

describe('animations', () => {
  it('chaque exercice a son animation et son image, et inversement', () => {
    expect([...animations.keys()].sort()).toEqual(exercices.map((e) => e.id).sort())
    for (const e of exercices) {
      const f = `public/vignettes/${e.id}.webp`
      expect(existsSync(f), `${f} : lancer « npm run vignettes »`).toBe(true)
      expect(statSync(f).size, f).toBeLessThan(20_000)
    }
  })

  for (const ex of exercices) {
    const anim = animations.get(ex.id)!
    describe(ex.id, () => {
      it("les phases s'enchaînent en boucle et citent des poses qui existent", () => {
        expect(anim.phases.length).toBeGreaterThan(0)
        anim.phases.forEach((ph, i) => {
          expect(anim.poses[ph.de], ph.de).toBeDefined()
          expect(anim.poses[ph.a], ph.a).toBeDefined()
          expect(ph.duree).toBeGreaterThan(0)
          expect(ph.legende.length).toBeGreaterThan(9)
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

      // Le bug des « bras qui se téléportent » : il se voyait entre les positions clés, pas dessus.
      it('sur tout le trajet : aucun saut, os de longueur fixe, rien sous le sol', () => {
        const l = creerLecteur(anim)
        const n = Math.ceil(l.duree * FINESSE)
        const defauts: string[] = []
        const verifier = (ok: boolean, quoi: string, i: number) => {
          if (!ok) defauts.push(`${quoi} à ${(i / FINESSE).toFixed(2)} s`)
        }
        let avant: [string, Vector3][] | null = null
        let pas: Vector3[] | null = null
        for (let i = 0; i <= n + 2; i++) {
          const { squelette: s } = l.etat(i / FINESSE)
          for (const [membres, l1, l2] of [[s.bras, OS.bras, OS.avantBras], [s.jambes, OS.cuisse, OS.jambe]] as const) {
            for (const m of membres) {
              verifier(Math.abs(m.racine.distanceTo(m.milieu) - l1) < 0.003, 'longueur du premier os', i)
              verifier(Math.abs(m.milieu.distanceTo(m.bout) - l2) < 0.003, 'longueur du second os', i)
            }
          }
          const points = articulations(s)
          const ecarts: Vector3[] | null = avant && points.map(([, p], k) => p.clone().sub(avant![k][1]))
          points.forEach(([nom, p], k) => {
            verifier(Number.isFinite(p.x) && p.y >= 0.02, `${nom} sous le sol`, i)
            // au plus 7,5 m/s (bras lancés dans un saut), et jamais de changement brutal d'une image à l'autre
            if (ecarts) verifier(ecarts[k].length() * FINESSE < 7.5, `${nom} trop rapide`, i)
            if (ecarts && pas) verifier(ecarts[k].distanceTo(pas[k]) * FINESSE < 2.4, `saut : ${nom}`, i)
          })
          avant = points
          pas = ecarts
        }
        expect(defauts).toEqual([])
      })

      it('une main ou un pied posé ne glisse pas', () => {
        const l = creerLecteur(anim)
        let debut = 0
        for (const ph of anim.phases) {
          for (const membre of ['bras', 'jambes'] as const) {
            for (const k of [0, 1]) {
              const a = l.poses[ph.de][membre][k].bout
              const b = l.poses[ph.a][membre][k].bout
              const cle = membre === 'bras' ? (k === 0 ? 'mainD' : 'mainG') : k === 0 ? 'piedD' : 'piedG'
              const defaut = membre === 'bras' ? 'mainD' : 'piedD'
              const cibles = [ph.de, ph.a].map((p) => anim.poses[p][cle] ?? anim.poses[p][defaut])
              if (a.distanceTo(b) > 0.001 || !cibles.every(Array.isArray)) continue
              for (let x = 0; x <= 1; x += 0.1) {
                const p = l.etat(debut + ph.duree * Math.min(x, 0.999)).squelette[membre][k].bout
                expect(p.distanceTo(a), `${cle}, ${ph.nom}`).toBeLessThan(0.02)
              }
            }
          }
          debut += ph.duree
        }
      })

      it('le mouvement précalculé est complet', () => {
        const c = creerClip(anim)
        expect(c.os.length).toBe(c.images * NB_OS * 7)
        expect(c.os.every(Number.isFinite)).toBe(true)
        expect(c.effort.every((e) => e >= -0.001 && e <= 1.001)).toBe(true)
      })
    })
  }
})
