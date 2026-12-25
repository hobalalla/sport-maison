import { Quaternion, Vector3, Vector4 } from 'three'
import { NOMS_OS } from './squelette'

/** Les endroits du corps qui souffrent d'un mauvais geste. */
export type ZoneDanger = 'nuque' | 'epaules' | 'coudes' | 'poignets' | 'lombaires' | 'taille' | 'hanches' | 'genoux' | 'chevilles'

/** os suivi, décalage dans le repère de cet os (x devant, y vers la tête), rayon en mètres */
const ZONES: Record<ZoneDanger, [string, [number, number, number], number][]> = {
  nuque: [['cou', [-0.02, 0.03, 0], 0.15]],
  epaules: [['bras2D', [0, -0.01, 0], 0.135], ['bras2G', [0, -0.01, 0], 0.135]],
  coudes: [['avbras1D', [0, 0, 0], 0.085], ['avbras1G', [0, 0, 0], 0.085]],
  poignets: [['mainD', [0, 0, 0], 0.09], ['mainG', [0, 0, 0], 0.09]],
  lombaires: [['col2', [-0.07, 0, 0], 0.19]],
  // toute la ceinture, visible de face comme de dos
  taille: [['col1', [0, 0.05, 0], 0.25]],
  hanches: [['cuisse2D', [0, 0, 0], 0.14], ['cuisse2G', [0, 0, 0], 0.14]],
  genoux: [['jambe1D', [0.01, 0, 0], 0.115], ['jambe1G', [0.01, 0, 0], 0.115]],
  chevilles: [['piedD', [0, 0, 0], 0.085], ['piedG', [0, 0, 0], 0.085]],
}

/** Nombre de taches rouges possibles en même temps. */
export const TACHES = 4

/** Suit les zones en danger ; chaque tache vaut (x, y, z, rayon), rayon nul = éteinte. */
export class Danger {
  readonly taches = Array.from({ length: TACHES }, () => new Vector4(0, -9, 0, 0))
  private suivis: { os: number; pied: number; autre: number; decalage: Vector3; rayon: number }[] = []
  private readonly q = new Quaternion()
  private readonly p = new Vector3()

  choisir(zones: ZoneDanger[]) {
    this.suivis = zones.flatMap((z) => ZONES[z]).slice(0, TACHES)
      .map(([nom, d, rayon]) => {
        const jambe = /^(jambe|pied)/.test(nom)
        const cote = nom.at(-1)!
        return {
          os: NOMS_OS.indexOf(nom), decalage: new Vector3(...d), rayon,
          pied: jambe ? NOMS_OS.indexOf(`pied${cote}`) : -1, autre: NOMS_OS.indexOf(cote === 'D' ? 'piedG' : 'piedD'),
        }
      })
    this.taches.forEach((t) => t.set(0, -9, 0, 0))
  }

  /** `os` : position et rotation de chaque os à l'instant affiché */
  placer(os: Float32Array) {
    this.suivis.forEach((s, i) => {
      const o = s.os * 7
      this.q.set(os[o + 3], os[o + 4], os[o + 5], os[o + 6])
      this.p.copy(s.decalage).applyQuaternion(this.q)
      // un genou ou une cheville n'est en danger que si le pied porte : pas la jambe arrière d'une fente
      const part = s.pied < 0 ? 1 : 1 - Math.max(0, Math.min(1, (os[s.pied * 7 + 1] - os[s.autre * 7 + 1] - 0.045) / 0.03))
      this.taches[i].set(os[o] + this.p.x, os[o + 1] + this.p.y, os[o + 2] + this.p.z, s.rayon * part)
    })
  }
}
