import {
  Bone, BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, DoubleSide, EdgesGeometry, Group, LineBasicMaterial, LineSegments, Matrix4, Mesh, MeshDepthMaterial, MeshStandardMaterial,
  PlaneGeometry, Quaternion, Skeleton, SkinnedMesh, Vector2, Vector3,
} from 'three'
import { GRIS, ORANGE, ROUGE } from './couleurs'
import { JOINTS_REPOS, MUSCLES, NB_OS, NOMS_OS, type Clip } from './squelette'
import corps from './corps.json'
import { Danger, TACHES } from './danger'
import type { Animation } from './types'

const couleur = (c: number[]) => new Color(`rgb(${c.join(',')})`)

/** Le maillage est gardé dans sa position d'origine : une matrice fixe par os l'amène sur notre squelette au repos. */
const REPOS_CORPS = NOMS_OS.map((nom) => {
  const [a, b, c, d, e, f, g, h, i, j, k, l] = (corps.T as Record<string, number[]>)[nom]
  return new Matrix4().set(a, b, c, d, e, f, g, h, i, j, k, l, 0, 0, 0, 1)
})

/** Corps en maillage souple, muscles colorés selon l'effort (calcul fait par la carte graphique). */
export class Mannequin {
  readonly objet: SkinnedMesh
  private readonly effort = new Float32Array(MUSCLES.length)
  private readonly squelette: Skeleton
  /** position et rotation de chaque os à l'instant affiché */
  readonly os = new Float32Array(NB_OS * 7)
  private readonly tmp = new Matrix4()

  /** main droite, main gauche : 0 ouverte, 1 fermée */
  private readonly poigne = new Vector2()
  /** zones colorées en rouge quand on montre une erreur */
  readonly danger = new Danger()
  /** battement de la couleur, de 0 à 1 */
  readonly battement = { value: 1 }

  constructor(geometrie: BufferGeometry) {
    // le maillage a de petits plis sculptés : on dessine les deux faces
    const mat = new MeshStandardMaterial({ roughness: 0.62, metalness: 0, side: DoubleSide })
    const effort = { value: this.effort }
    const poigne = { value: this.poigne }
    /** la main se referme (calcul fait par la carte graphique, pour le corps et pour son ombre) */
    const refermer = (vertex: string) =>
      vertex
        .replace('#include <common>', `#include <common>
          uniform vec2 uPoigne; attribute vec3 aPoing, aNormalePoing;
          float fermeture() { return position.z > 0. ? uPoigne.x : uPoigne.y; }`)
        .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
          objectNormal = mix(objectNormal, aNormalePoing, fermeture());`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          transformed = mix(transformed, aPoing, fermeture());`)
    mat.onBeforeCompile = (s) => {
      s.uniforms.uPoigne = poigne
      s.uniforms.uEffort = effort
      s.uniforms.uTaches = { value: this.danger.taches }
      s.uniforms.uBattement = this.battement
      s.uniforms.uGris = { value: couleur(GRIS) }
      s.uniforms.uOrange = { value: couleur(ORANGE) }
      s.uniforms.uRouge = { value: couleur(ROUGE) }
      s.vertexShader = refermer(s.vertexShader)
        .replace('#include <common>', `#include <common>
          uniform float uEffort[${MUSCLES.length}];
          uniform vec4 uTaches[${TACHES}];
          attribute vec2 aMuscle; attribute vec2 aPoids; attribute float aTon;
          varying vec2 vMuscle; varying float vTon; varying float vDanger;`)
        .replace('#include <skinning_vertex>', `#include <skinning_vertex>
          vDanger = 0.;
          for (int i = 0; i < ${TACHES}; i++)
            vDanger = max(vDanger, 1. - smoothstep(uTaches[i].w * .45, uTaches[i].w + .0001, distance(transformed, uTaches[i].xyz)));`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vMuscle = vec2(aPoids.x * uEffort[int(aMuscle.x + .5)] + aPoids.y * uEffort[int(aMuscle.y + .5)], aPoids.x + aPoids.y);
          vTon = aTon;`)
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>
          uniform vec3 uGris, uOrange, uRouge; uniform float uBattement;
          varying vec2 vMuscle; varying float vTon; varying float vDanger;`)
        .replace('#include <color_fragment>', `
          float effort = clamp(vMuscle.x / max(vMuscle.y, .001), 0., 1.);
          float zone = smoothstep(.32, .58, vMuscle.y);
          float contour = smoothstep(.12, .4, vMuscle.y) * (1. - smoothstep(.45, .8, vMuscle.y));
          vec3 peau = uGris * (1. - .13 * contour);
          vec3 chaud = effort < .5 ? mix(uGris, uOrange, effort * 2.) : mix(uOrange, uRouge, effort * 2. - 1.);
          // relief peint : les creux entre les muscles sont plus sombres
          diffuseColor.rgb = mix(peau, chaud, zone * smoothstep(.03, .2, effort)) * mix(.2, .84, smoothstep(.45, 1., vTon));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.86, .015, .03), vDanger * .92);`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          totalEmissiveRadiance += vec3(.75, .02, .04) * vDanger * uBattement;`)
    }
    const ombre = new MeshDepthMaterial({ side: DoubleSide })
    ombre.onBeforeCompile = (s) => {
      s.uniforms.uPoigne = poigne
      s.vertexShader = refermer(s.vertexShader)
    }
    this.squelette = new Skeleton(NOMS_OS.map(() => new Bone()))
    // les matrices des os sont écrites directement par « appliquer » : rien à recalculer
    this.squelette.update = function () {
      if (this.boneTexture) this.boneTexture.needsUpdate = true
    }
    this.objet = new SkinnedMesh(geometrie, mat)
    this.objet.customDepthMaterial = ombre
    this.objet.bind(this.squelette)
    this.objet.frustumCulled = false
    this.objet.castShadow = true
    this.objet.receiveShadow = true
  }

  /** Place le corps à l'instant t (secondes) du clip ; renvoie l'image courante. */
  appliquer(clip: Clip, t: number): number {
    const x = ((((t % clip.duree) + clip.duree) % clip.duree) / clip.duree) * clip.images
    const i = Math.min(clip.images - 1, Math.floor(x))
    const s = x - i
    const r1 = 1 - s
    const a = i * NB_OS * 7
    const b = ((i + 1) % clip.images) * NB_OS * 7
    const src = clip.os
    const m = this.squelette.boneMatrices as Float32Array
    const os = this.os
    for (let k = 0; k < NB_OS; k++) {
      const o = k * 7
      const ia = a + o
      const ib = b + o
      const signe =
        src[ia + 3] * src[ib + 3] + src[ia + 4] * src[ib + 4] + src[ia + 5] * src[ib + 5] + src[ia + 6] * src[ib + 6] < 0 ? -s : s
      const r = r1
      const px = src[ia] * r + src[ib] * s
      const py = src[ia + 1] * r + src[ib + 1] * s
      const pz = src[ia + 2] * r + src[ib + 2] * s
      let qx = src[ia + 3] * r + src[ib + 3] * signe
      let qy = src[ia + 4] * r + src[ib + 4] * signe
      let qz = src[ia + 5] * r + src[ib + 5] * signe
      let qw = src[ia + 6] * r + src[ib + 6] * signe
      const l = 1 / Math.sqrt(qx * qx + qy * qy + qz * qz + qw * qw)
      qx *= l; qy *= l; qz *= l; qw *= l
      os[o] = px; os[o + 1] = py; os[o + 2] = pz
      os[o + 3] = qx; os[o + 4] = qy; os[o + 5] = qz; os[o + 6] = qw
      const m00 = 1 - 2 * (qy * qy + qz * qz), m01 = 2 * (qx * qy - qz * qw), m02 = 2 * (qx * qz + qy * qw)
      const m10 = 2 * (qx * qy + qz * qw), m11 = 1 - 2 * (qx * qx + qz * qz), m12 = 2 * (qy * qz - qx * qw)
      const m20 = 2 * (qx * qz - qy * qw), m21 = 2 * (qy * qz + qx * qw), m22 = 1 - 2 * (qx * qx + qy * qy)
      const jx = JOINTS_REPOS[k * 3], jy = JOINTS_REPOS[k * 3 + 1], jz = JOINTS_REPOS[k * 3 + 2]
      const e = k * 16
      m[e] = m00; m[e + 1] = m10; m[e + 2] = m20; m[e + 3] = 0
      m[e + 4] = m01; m[e + 5] = m11; m[e + 6] = m21; m[e + 7] = 0
      m[e + 8] = m02; m[e + 9] = m12; m[e + 10] = m22; m[e + 11] = 0
      m[e + 12] = px - (m00 * jx + m01 * jy + m02 * jz)
      m[e + 13] = py - (m10 * jx + m11 * jy + m12 * jz)
      m[e + 14] = pz - (m20 * jx + m21 * jy + m22 * jz)
      m[e + 15] = 1
      this.tmp.fromArray(m, e).multiply(REPOS_CORPS[k]).toArray(m, e)
    }
    this.danger.placer(os)
    for (const c of [0, 1]) this.poigne.setComponent(c, clip.poigne[i * 2 + c] * r1 + clip.poigne[((i + 1) % clip.images) * 2 + c] * s)
    const n = MUSCLES.length
    const j = ((i + 1) % clip.images) * n
    for (let k = 0; k < n; k++) this.effort[k] = clip.effort[i * n + k] * (1 - s) + clip.effort[j + k] * s
    return i
  }

  effortDe(muscle: string): number {
    return this.effort[MUSCLES.indexOf(muscle)] ?? 0
  }
}

// ---------------------------------------------------------------------------
// Matériel
// ---------------------------------------------------------------------------

/** Assemble plusieurs formes colorées en une seule (un seul dessin pour la carte graphique). */
function assembler(pieces: { g: BufferGeometry; c: number }[]): BufferGeometry {
  const pos: number[] = []
  const nor: number[] = []
  const col: number[] = []
  const idx: number[] = []
  for (const { g, c } of pieces) {
    const debut = pos.length / 3
    pos.push(...(g.getAttribute('position').array as Float32Array))
    nor.push(...(g.getAttribute('normal').array as Float32Array))
    const k = new Color(c)
    for (let i = 0; i < g.getAttribute('position').count; i++) col.push(k.r, k.g, k.b)
    for (const i of g.getIndex()!.array) idx.push(i + debut)
    g.dispose()
  }
  const r = new BufferGeometry()
  r.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
  r.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3))
  r.setAttribute('color', new BufferAttribute(new Float32Array(col), 3))
  r.setIndex(idx)
  return r
}

const matiere = new MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.15 })
const boite = (lx: number, ly: number, lz: number, x: number, y: number, z: number, incl = 0) => {
  const g = new BoxGeometry(lx, ly, lz)
  if (incl) g.rotateZ(incl)
  return g.translate(x, y, z)
}

let geoHaltere: BufferGeometry | null = null
function haltere(): Mesh {
  if (!geoHaltere) {
    const pieces = [{ g: new CylinderGeometry(0.0145, 0.0145, 0.15, 14) as BufferGeometry, c: 0xb9bec6 }]
    for (const s of [1, -1]) {
      pieces.push({ g: new CylinderGeometry(0.052, 0.052, 0.062, 6).translate(0, 0.1 * s, 0), c: 0x30343c })
      pieces.push({ g: new CylinderGeometry(0.043, 0.052, 0.008, 6).rotateX(s > 0 ? 0 : Math.PI).translate(0, 0.135 * s, 0), c: 0xf29b1d })
      pieces.push({ g: new CylinderGeometry(0.03, 0.03, 0.008, 14).translate(0, 0.066 * s, 0), c: 0x8a9099 })
    }
    geoHaltere = assembler(pieces)
  }
  const m = new Mesh(geoHaltere, matiere)
  m.castShadow = true
  return m
}

export const HAUTEUR_BANC = 0.44

function banc(b: NonNullable<Animation['banc']>): Mesh {
  const H = HAUTEUR_BANC
  const housse = 0x3a4250
  const acier = 0x9aa1ab
  const a = ((b.dossier ?? 0) * Math.PI) / 180
  const L = 0.78 // dossier
  const pieces = [
    // assise (x de -0,02 à 0,34), dossier (vers les x négatifs, relevé de « a »)
    { g: boite(0.36, 0.06, 0.27, 0.17, H - 0.03, 0), c: housse },
    { g: boite(L, 0.06, 0.27, -0.02 - (L / 2) * Math.cos(a) + 0.03 * Math.sin(a) * 0, H - 0.03 + (L / 2) * Math.sin(a), 0, -a), c: housse },
    { g: boite(0.95, 0.045, 0.05, -0.2, 0.17, 0), c: acier },
    { g: boite(0.045, 0.36, 0.05, 0.2, 0.2, 0), c: acier },
    { g: boite(0.045, 0.045, 0.42, 0.27, 0.024, 0), c: acier },
    { g: boite(0.045, 0.045, 0.5, -0.66, 0.024, 0), c: acier },
    { g: boite(0.045, 0.16, 0.05, 0.24, 0.1, 0), c: acier },
    { g: boite(0.045, 0.16, 0.05, -0.64, 0.1, 0), c: acier },
  ]
  // montant qui soutient le dossier
  const hx = -0.02 - 0.5 * Math.cos(a)
  const hy = H - 0.06 + 0.5 * Math.sin(a)
  const bx = -0.45
  const l = Math.hypot(hx - bx, hy - 0.18)
  pieces.push({ g: new BoxGeometry(0.04, l, 0.05).rotateZ(-Math.atan2(hx - bx, hy - 0.18)).translate((hx + bx) / 2, (hy + 0.18) / 2, 0), c: acier })
  const m = new Mesh(assembler(pieces), matiere)
  m.position.set(b.x, 0, b.z ?? 0)
  m.rotation.y = ((b.angle ?? 0) * Math.PI) / 180
  m.castShadow = m.receiveShadow = true
  return m
}

/** Profondeur de la table. */
export const PROFONDEUR_TABLE = 0.55

function table({ x, hauteur }: NonNullable<Animation['appui']>): Mesh {
  const bois = 0x9a7450
  const pied = 0x6f5238
  const [P, L] = [PROFONDEUR_TABLE, 1.1]
  const pieces = [{ g: boite(P, 0.04, L, P / 2, hauteur - 0.02, 0) as BufferGeometry, c: bois }]
  for (const px of [0.05, P - 0.05])
    for (const pz of [-L / 2 + 0.05, L / 2 - 0.05]) pieces.push({ g: boite(0.05, hauteur - 0.04, 0.05, px, (hauteur - 0.04) / 2, pz), c: pied })
  const m = new Mesh(assembler(pieces), matiere)
  m.position.x = x
  m.castShadow = m.receiveShadow = true
  return m
}

const main = (c: 'D' | 'G') => {
  const i = NOMS_OS.indexOf('main' + c)
  const m = corps.mains[c]
  const d = new Vector3(...(m.doigts as [number, number, number]))
  const p = new Vector3(...(m.paume as [number, number, number]))
  return {
    i,
    creux: d.clone().multiplyScalar(0.09).addScaledVector(p, 0.015),
    versHaltere: new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), new Vector3().crossVectors(d, p).normalize()),
  }
}
const MAINS = [main('D'), main('G')]
const PIEDS = [NOMS_OS.indexOf('piedD'), NOMS_OS.indexOf('piedG')]
const JAMBE = NOMS_OS.indexOf('jambe1D')
/** haltère couché dans la largeur du corps */
const EN_TRAVERS = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2)

/** Tapis, mur, banc et haltères d'un exercice. */
export class Decor {
  readonly groupe = new Group()
  private readonly halteres: Mesh[] = []
  private readonly mode: NonNullable<Animation['halteres']>

  constructor(anim: Animation, centreX: number) {
    this.mode = anim.halteres ?? 'aucun'
    if (anim.tapis) {
      const tapis = new Mesh(assembler([
        { g: boite(1.85, 0.012, 0.66, 0, 0.006, 0), c: 0x2f6f9f },
        { g: boite(1.75, 0.002, 0.56, 0, 0.0128, 0), c: 0x377fb3 },
      ]), matiere)
      tapis.position.x = centreX
      tapis.receiveShadow = true
      this.groupe.add(tapis)
    }
    if (anim.mur) {
      // face tournée vers la personne seulement : vu de derrière, le mur ne cache rien
      const mur = new Mesh(new PlaneGeometry(1.7, 2.1), new MeshStandardMaterial({ color: 0x6c7480, transparent: true, opacity: 0.55, roughness: 0.9 }))
      const s = Math.sign(anim.mur.position - (anim.mur.axe === 'x' ? centreX : 0)) || 1
      if (anim.mur.axe === 'x') {
        mur.position.set(anim.mur.position, 1.05, 0)
        mur.rotation.y = (-s * Math.PI) / 2
      } else {
        mur.position.set(centreX, 1.05, anim.mur.position)
        mur.rotation.y = s > 0 ? Math.PI : 0
      }
      mur.receiveShadow = true
      const arete = new LineSegments(new EdgesGeometry(mur.geometry), new LineBasicMaterial({ color: 0x8b95a5 }))
      mur.add(arete)
      this.groupe.add(mur)
    }
    if (anim.banc) this.groupe.add(banc(anim.banc))
    if (anim.appui) this.groupe.add(table(anim.appui))
    const nombre = this.mode === 'mains' ? 2 : this.mode === 'aucun' ? 0 : 1
    for (let i = 0; i < nombre; i++) {
      const h = haltere()
      h.name = 'haltere'
      this.halteres.push(h)
      this.groupe.add(h)
    }
  }

  private readonly p = [new Vector3(), new Vector3()]
  private readonly q = [new Quaternion(), new Quaternion()]

  /** Les haltères suivent les mains. */
  appliquer(os: Float32Array) {
    if (this.halteres.length === 0) return
    MAINS.forEach((m, k) => {
      const o = m.i * 7
      this.q[k].set(os[o + 3], os[o + 4], os[o + 5], os[o + 6])
      this.p[k].copy(m.creux).applyQuaternion(this.q[k])
      this.p[k].x += os[o]; this.p[k].y += os[o + 1]; this.p[k].z += os[o + 2]
    })
    if (this.mode === 'mains' || this.mode === 'droite') {
      this.halteres.forEach((h, k) => {
        h.position.copy(this.p[k])
        h.quaternion.copy(this.q[k]).multiply(MAINS[k].versHaltere)
      })
      return
    }
    const h = this.halteres[0]
    if (this.mode === 'pieds') {
      PIEDS.forEach((i, k) => this.p[k].set(os[i * 7], os[i * 7 + 1], os[i * 7 + 2]))
      const j = JAMBE * 7
      h.quaternion.set(os[j + 3], os[j + 4], os[j + 5], os[j + 6])
      h.position.copy(this.p[0]).add(this.p[1]).multiplyScalar(0.5).add(new Vector3(0.07, -0.02, 0).applyQuaternion(h.quaternion))
      return
    }
    h.position.copy(this.p[0]).add(this.p[1]).multiplyScalar(0.5)
    if (this.mode === 'traverse') {
      h.quaternion.copy(EN_TRAVERS)
      h.position.y -= 0.03
      return
    }
    if (this.mode === 'suspendu') {
      h.position.y -= 0.1
      h.quaternion.identity()
    } else {
      const t = NOMS_OS.indexOf('thorax') * 7
      h.quaternion.set(os[t + 3], os[t + 4], os[t + 5], os[t + 6])
    }
  }

  detruire() {
    this.groupe.removeFromParent()
    this.groupe.traverse((o) => {
      if ((o instanceof Mesh || o instanceof LineSegments) && o.geometry !== geoHaltere) o.geometry.dispose()
    })
  }
}
