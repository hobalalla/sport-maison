import { BufferAttribute, BufferGeometry } from 'three'
import infos from './corps.json'
import url from './corps.bin?url'

const ECHELLE = 1.2 / 32767

/**
 * Lit le fichier compact du mannequin (voir outils/mannequin/construire.py pour son contenu).
 * Chaque point a deux places, main ouverte et poing fermé : le dessin passe de l'une à l'autre selon la prise.
 */
export function decoder(b: ArrayBuffer): BufferGeometry {
  const n = infos.sommets
  let o = 0
  const lire = <T>(Type: { new (b: ArrayBuffer, o: number, l: number): T; BYTES_PER_ELEMENT: number }, nombre: number): T => {
    const t = new Type(b, o, nombre)
    o += nombre * Type.BYTES_PER_ELEMENT
    return t
  }
  const ouvert = Float32Array.from(lire(Int16Array, n * 3), (x) => x * ECHELLE)
  const os = lire(Uint8Array, n * 4)
  const poids = lire(Uint8Array, n * 4)
  const muscles = lire(Uint8Array, n * 2)
  const parts = lire(Uint8Array, n * 2)
  const ton = lire(Uint8Array, n + (n % 2)).subarray(0, n)
  const quels = lire(Uint16Array, infos.poing)
  const places = lire(Int16Array, infos.poing * 3)
  const triangles = lire(Uint16Array, infos.triangles * 3)
  const poing = ouvert.slice()
  quels.forEach((i, k) => {
    for (let c = 0; c < 3; c++) poing[i * 3 + c] = places[k * 3 + c] * ECHELLE
  })

  const g = new BufferGeometry()
  const index = new BufferAttribute(triangles, 1)
  /** les creux et les bosses se calculent sur l'appareil : le fichier reste léger */
  const normales = (positions: Float32Array) => {
    const t = new BufferGeometry()
    t.setAttribute('position', new BufferAttribute(positions, 3))
    t.setIndex(index)
    t.computeVertexNormals()
    const f = t.getAttribute('normal').array
    const r = new Int8Array(n * 4)
    for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) r[i * 4 + c] = Math.round(f[i * 3 + c] * 127)
    return new BufferAttribute(r, 4, true)
  }
  g.setAttribute('position', new BufferAttribute(ouvert, 3))
  g.setAttribute('normal', normales(ouvert))
  g.setAttribute('aPoing', new BufferAttribute(poing, 3))
  g.setAttribute('aNormalePoing', normales(poing))
  g.setAttribute('skinIndex', new BufferAttribute(os, 4))
  g.setAttribute('skinWeight', new BufferAttribute(poids, 4, true))
  g.setAttribute('aMuscle', new BufferAttribute(muscles, 2))
  g.setAttribute('aPoids', new BufferAttribute(parts, 2, true))
  g.setAttribute('aTon', new BufferAttribute(ton, 1, true))
  g.setIndex(index)
  return g
}

let promesse: Promise<BufferGeometry> | null = null
export function chargerCorps(): Promise<BufferGeometry> {
  promesse ??= fetch(url)
    .then((r) => {
      if (!r.ok) throw new Error(`mannequin introuvable (${r.status})`)
      return r.arrayBuffer()
    })
    .then(decoder)
    .catch((e) => {
      promesse = null // on pourra réessayer
      throw e
    })
  return promesse
}
