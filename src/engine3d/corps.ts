import { BufferAttribute, BufferGeometry } from 'three'
import infos from './corps.json'
import url from './corps.bin?url'

const ECHELLE = 1.2 / 32767

/** Lit le fichier compact du mannequin (voir outils/mannequin/construire.py pour son contenu). */
function decoder(b: ArrayBuffer): BufferGeometry {
  const n = infos.sommets
  let o = 0
  const lire = <T>(Type: { new (b: ArrayBuffer, o: number, l: number): T; BYTES_PER_ELEMENT: number }, nombre: number): T => {
    const t = new Type(b, o, nombre)
    o += nombre * Type.BYTES_PER_ELEMENT
    return t
  }
  const g = new BufferGeometry()
  const entiers = lire(Int16Array, n * 3)
  g.setAttribute('position', new BufferAttribute(Float32Array.from(entiers, (x) => x * ECHELLE), 3))
  g.setAttribute('normal', new BufferAttribute(lire(Int8Array, n * 4), 4, true))
  g.setAttribute('skinIndex', new BufferAttribute(lire(Uint8Array, n * 4), 4))
  g.setAttribute('skinWeight', new BufferAttribute(lire(Uint8Array, n * 4), 4, true))
  g.setAttribute('aMuscle', new BufferAttribute(lire(Uint8Array, n * 2), 2))
  g.setAttribute('aPoids', new BufferAttribute(lire(Uint8Array, n * 2), 2, true))
  g.setAttribute('aTissu', new BufferAttribute(lire(Uint8Array, n * 2), 2, true))
  g.setIndex(new BufferAttribute(new Uint16Array(b.slice(o)), 1))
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
