import { Matrix4, Quaternion, Vector3 } from 'three'
import corps from './corps.json'
import type { Animation, Cible, Pose, Prise, V3 } from './types'

/** Longueurs des segments, en mètres (personne d'environ 1,75 m). */
export const OS = {
  tronc: 0.5,
  cou: 0.24,
  epaule: 0.2,
  hanche: 0.1,
  bras: 0.29,
  avantBras: 0.27,
  cuisse: 0.43,
  jambe: 0.42,
}

const DEG = Math.PI / 180
const v = (a: V3) => new Vector3(a[0], a[1], a[2])
const X = new Vector3(1, 0, 0)
const Y = new Vector3(0, 1, 0)
const Z = new Vector3(0, 0, 1)
const rot = (axe: Vector3, angle: number) => new Quaternion().setFromAxisAngle(axe, angle)
const tourne = (a: Vector3, q: Quaternion) => a.clone().applyQuaternion(q)
/** a privé de sa composante le long de b (b unitaire) */
const orthogonal = (a: Vector3, b: Vector3) => a.clone().addScaledVector(b, -a.dot(b))
const lisse = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/** Rotation qui amène l'axe x sur « u » et l'axe y sur « n » (n est redressé perpendiculairement à u). */
function base(u: Vector3, n: Vector3): Quaternion {
  const y = orthogonal(n, u)
  if (y.lengthSq() < 1e-9) y.copy(orthogonal(Math.abs(u.y) < 0.9 ? Y : X, u))
  y.normalize()
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(u, y, new Vector3().crossVectors(u, y)))
}

export interface Membre {
  racine: Vector3
  milieu: Vector3
  bout: Vector3
  /** axe de la charnière (coude ou genou) */
  axe: Vector3
  /** orientation de la main ou du pied, dans le monde */
  extremite: Quaternion
  /** 0 = main ouverte, 1 = poing serré */
  poigne: number
}

export interface Squelette {
  bassin: Vector3
  poitrine: Vector3
  tete: Vector3
  qBassin: Quaternion
  qThorax: Quaternion
  /** inclinaison et rotation de la tête, en radians */
  flexionTete: number
  regard: number
  /** [droit, gauche] */
  bras: [Membre, Membre]
  jambes: [Membre, Membre]
  effort: Record<string, number>
}

export function quatTronc(t: Pose['tronc']): Quaternion {
  return rot(Z, -t.incl * DEG).multiply(rot(X, (t.lat ?? 0) * DEG)).multiply(rot(Y, (t.rot ?? 0) * DEG))
}

const miroirV = (c: V3): V3 => [c[0], c[1], -c[2]]
const miroir = (c: Cible): Cible => (Array.isArray(c) ? miroirV(c) : { tronc: miroirV(c.tronc) })

/** Cinématique inverse à deux segments : place l'articulation du milieu (coude, genou) vers le pôle. */
export function ik(racine: Vector3, bout: Vector3, l1: number, l2: number, pole: Vector3): Vector3 {
  const dir = bout.clone().sub(racine)
  const dist = Math.max(Math.abs(l1 - l2) + 0.001, Math.min(dir.length(), l1 + l2 - 0.0005))
  dir.normalize()
  const a = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist)
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a))
  const p = orthogonal(pole, dir)
  if (p.lengthSq() < 1e-8) p.copy(orthogonal(Math.abs(dir.y) < 0.9 ? Y : X, dir))
  return racine.clone().addScaledVector(dir, a).addScaledVector(p.normalize(), h)
}

// ---------------------------------------------------------------------------
// Orientation des mains et des pieds
// ---------------------------------------------------------------------------

const REPOS = corps.joints as Record<string, V3 | number[]>
const joint = (nom: string) => v(REPOS[nom] as V3)
const LETTRE = ['D', 'G'] as const
const mains = corps.mains as Record<'D' | 'G', { doigts: number[]; paume: number[]; pied: number[] }>

/** Orientation du repère (doigts, paume) : x = direction des doigts, y = direction de la paume. */
const mainRepos = LETTRE.map((c) => base(v(mains[c].doigts as V3), v(mains[c].paume as V3)))
const piedRepos = LETTRE.map((c) => base(v(mains[c].pied as V3), Y))

function orienterMain(
  i: number, prise: Prise, f: Vector3, charniere: Vector3, qThorax: Quaternion, versMur: Vector3 | null,
): { q: Quaternion; poigne: number } {
  const s = i === 0 ? 1 : -1
  const haut = tourne(Y, qThorax)
  const devant = tourne(X, qThorax)
  const cote = tourne(Z, qThorax).multiplyScalar(s)
  const pli = new Vector3().crossVectors(charniere, f) // côté vers lequel le coude se plie
  const avecPouce = (pouce: Vector3, poigne: number) => {
    const k = orthogonal(pouce, f)
    if (k.lengthSq() < 1e-4) k.copy(orthogonal(pli, f))
    k.normalize()
    const paume = new Vector3().crossVectors(k, f).multiplyScalar(s)
    return { q: base(f, paume), poigne }
  }
  switch (prise) {
    case 'sol': {
      let d = new Vector3(f.x, 0, f.z)
      if (d.length() < 0.6) {
        d = new Vector3(haut.x, 0, haut.z)
        if (d.length() < 0.35) d = new Vector3(devant.x, 0, devant.z)
      }
      return { q: base(d.normalize(), new Vector3(0, -1, 0)), poigne: 0.02 }
    }
    case 'mur':
      return { q: base(orthogonal(new Vector3(0, 1, 0), versMur ?? X).normalize(), versMur ?? X), poigne: 0.02 }
    case 'coupe': {
      const d = devant.clone().multiplyScalar(0.55).addScaledVector(haut, 0.6).addScaledVector(cote, -0.45).normalize()
      return { q: base(d, cote.clone().multiplyScalar(-1).addScaledVector(haut, 0.35)), poigne: 0.3 }
    }
    case 'plateau': // haltère qui pend sous les deux paumes
      return { q: base(cote.clone().multiplyScalar(-0.8).addScaledVector(devant, -0.6).normalize(), new Vector3(0, 1, 0)), poigne: 0.15 }
    case 'dedans': return avecPouce(cote.clone().negate(), 1)
    case 'dehors': return avecPouce(cote, 1)
    case 'devant': return avecPouce(devant, 1)
    case 'haut': return avecPouce(haut, 1)
    case 'supination': return { q: base(f, pli), poigne: 1 }
    case 'pronation': return { q: base(f, pli.clone().negate()), poigne: 1 }
    case 'neutre': return avecPouce(pli, 1)
    case 'poing': return avecPouce(pli, 1.05)
    default: return avecPouce(pli, 0.28)
  }
}

function orienterPied(j: { milieu: Vector3; bout: Vector3; axe: Vector3 }, orteils: Vector3): Quaternion {
  const f = j.bout.clone().sub(j.milieu).normalize()
  const o = orteils.clone().normalize()
  // pied posé à plat : semelle parfaitement horizontale
  if (j.bout.y < 0.105 && Math.abs(o.y) < 0.35) o.y = 0
  o.normalize()
  const tibia = new Vector3().crossVectors(f, j.axe) // avant du tibia
  const haut = f.clone().negate().addScaledVector(tibia, 0.6)
  return base(o, haut)
}

// ---------------------------------------------------------------------------
// Positions clés
// ---------------------------------------------------------------------------

interface CleMembre extends Membre {
  /** orientation du premier segment, relative au buste (bras) ou au bassin (jambe) */
  q: Quaternion
  /** angle de pliage du coude ou du genou */
  angle: number
  /** orientation de l'extrémité relative au second segment */
  extRel: Quaternion
  /** position donnée dans le monde (appui possible) */
  fixe: boolean
}

interface Cle extends Squelette {
  qTronc: Quaternion
  dos: number
  torsion: number
  epaules: [number, number]
  bras: [CleMembre, CleMembre]
  jambes: [CleMembre, CleMembre]
}

const RELEVE = 0.045
/** Montée de l'épaule quand le bras se lève (0 = bras le long du corps). */
const montee = (u: Vector3, haut: Vector3) => RELEVE * lisse(-0.15, 0.95, u.dot(haut))

function epaule(poitrine: Vector3, qThorax: Quaternion, s: number, lever: number, [avance, hausse]: [number, number]): Vector3 {
  return tourne(new Vector3(avance, -0.03 + lever + hausse, (OS.epaule - lever * 0.45 - Math.abs(avance) * 0.3) * s), qThorax).add(poitrine)
}
/** Ramène une main ou un pied trop loin à portée du membre. */
function aPortee(racine: Vector3, bout: Vector3, l1: number, l2: number): Vector3 {
  const d = bout.clone().sub(racine)
  const max = l1 + l2 - 0.001
  return d.length() > max ? d.setLength(max).add(racine) : bout
}
const hanche = (bassin: Vector3, qBassin: Quaternion, s: number) => tourne(new Vector3(0, -0.04, OS.hanche * s), qBassin).add(bassin)

function tronc(bassin: Vector3, qTronc: Quaternion, dos: number, torsion: number) {
  const qBassin = qTronc.clone().multiply(rot(Z, dos / 2))
  const qThorax = qTronc.clone().multiply(rot(Y, torsion)).multiply(rot(Z, -dos / 2))
  // un dos courbé rapproche un peu les épaules du bassin
  const corde = Math.abs(dos) < 1e-3 ? 1 : Math.sin(Math.abs(dos) / 2) / (Math.abs(dos) / 2)
  const poitrine = tourne(Y, qTronc).multiplyScalar(OS.tronc * corde).add(bassin)
  return { qBassin, qThorax, poitrine }
}

function centreTete(poitrine: Vector3, qThorax: Quaternion, flexion: number): Vector3 {
  return tourne(new Vector3(OS.cou * Math.sin(flexion), OS.cou * Math.cos(flexion), 0), qThorax).add(poitrine)
}

function decrire(racine: Vector3, milieu: Vector3, bout: Vector3, pole: Vector3, parent: Quaternion) {
  const u = milieu.clone().sub(racine).normalize()
  const f = bout.clone().sub(milieu).normalize()
  const dir = bout.clone().sub(racine).normalize()
  let axe = new Vector3().crossVectors(u, f)
  const plie = axe.length()
  // membre presque tendu : la charnière est donnée par le pôle
  if (plie < 0.05) axe = new Vector3().crossVectors(orthogonal(pole, dir), dir)
  if (axe.lengthSq() < 1e-8) axe = orthogonal(Math.abs(dir.y) < 0.9 ? Y : X, dir)
  axe = orthogonal(axe, u).normalize()
  const angle = Math.atan2(plie, u.dot(f))
  return { axe, angle, q: parent.clone().invert().multiply(base(u, axe)) }
}

const PRISE_AUTO: Record<string, Prise> = { mains: 'dedans', droite: 'devant', goblet: 'coupe', suspendu: 'plateau' }

function resoudreCle(pose: Pose, anim?: Animation): Cle {
  const qTronc = quatTronc(pose.tronc)
  const dos = (pose.dos ?? 0) * DEG
  const torsion = (pose.torsion ?? 0) * DEG
  const bassin = v(pose.bassin)
  const { qBassin, qThorax, poitrine } = tronc(bassin, qTronc, dos, torsion)
  const flexionTete = (pose.tete ?? 0) * DEG
  const epaules = pose.epaules ?? [0, 0]
  const cible = (c: Cible) => (Array.isArray(c) ? v(c) : tourne(v(c.tronc), qThorax).add(poitrine))
  const r = { devant: tourne(X, qThorax), haut: tourne(Y, qThorax), cote: tourne(Z, qThorax) }
  const b = { devant: tourne(X, qBassin), cote: tourne(Z, qBassin) }

  const bras = [0, 1].map((i) => {
    const s = i === 0 ? 1 : -1
    const but = i === 0 ? pose.mainD : (pose.mainG ?? miroir(pose.mainD))
    let bout = cible(but)
    const impose = i === 0 ? pose.coudeD : (pose.coudeG ?? (pose.coudeD && miroir(pose.coudeD)))
    const choisi = i === 0 ? pose.poleCoude : (pose.poleCoudeG ?? (pose.poleCoude && miroirV(pose.poleCoude)))
    const pole = choisi ? v(choisi) : r.devant.clone().negate().addScaledVector(r.cote, 0.5 * s).addScaledVector(r.haut, -0.3)
    let lever = 0
    let racine = epaule(poitrine, qThorax, s, 0, epaules)
    let milieu = racine
    for (let k = 0; k < 6; k++) {
      racine = epaule(poitrine, qThorax, s, lever, epaules)
      bout = aPortee(racine, bout, OS.bras, OS.avantBras)
      milieu = ik(racine, bout, OS.bras, OS.avantBras, impose ? cible(impose).sub(racine) : pole)
      lever = montee(milieu.clone().sub(racine).normalize(), r.haut)
    }
    const d = decrire(racine, milieu, bout, pole, qThorax)
    const f = bout.clone().sub(milieu).normalize()
    // appui : main posée au sol ou contre le mur
    let versMur: Vector3 | null = null
    if (Array.isArray(but) && anim?.mur) {
      const axe = anim.mur.axe === 'x' ? 0 : 2
      const ecart = anim.mur.position - but[axe]
      if (Math.abs(ecart) < 0.12) versMur = axe === 0 ? new Vector3(Math.sign(ecart), 0, 0) : new Vector3(0, 0, Math.sign(ecart))
    }
    const auto: Prise =
      versMur ? 'mur'
      : Array.isArray(but) && bout.y < 0.07 ? 'sol'
      : anim?.prise ?? (anim?.halteres === 'droite' && i === 1 ? 'libre' : PRISE_AUTO[anim?.halteres ?? ''] ?? 'libre')
    const prise = (i === 0 ? pose.priseD : (pose.priseG ?? pose.priseD)) ?? auto
    const { q: ext, poigne } = orienterMain(i, prise, f, d.axe, qThorax, versMur)
    if (pose.poignet) ext.multiply(rot(Z, pose.poignet * DEG))
    const segment = base(f, d.axe)
    return {
      racine, milieu, bout, ...d, extremite: ext, poigne, extRel: segment.invert().multiply(ext), fixe: Array.isArray(but),
    }
  }) as [CleMembre, CleMembre]

  const jambes = [0, 1].map((i) => {
    const s = i === 0 ? 1 : -1
    const but = i === 0 ? pose.piedD : (pose.piedG ?? miroir(pose.piedD))
    const racine = hanche(bassin, qBassin, s)
    const bout = aPortee(racine, cible(but), OS.cuisse, OS.jambe)
    const impose = i === 0 ? pose.genouD : (pose.genouG ?? (pose.genouD && miroir(pose.genouD)))
    const choisi = i === 0 ? pose.poleGenou : (pose.poleGenouG ?? (pose.poleGenou && miroirV(pose.poleGenou)))
    const pole = choisi ? v(choisi) : b.devant.clone().addScaledVector(b.cote, 0.15 * s)
    const milieu = ik(racine, bout, OS.cuisse, OS.jambe, impose ? cible(impose).sub(racine) : pole)
    const d = decrire(racine, milieu, bout, pole, qBassin)
    const o = i === 0 ? pose.orteils : (pose.orteilsG ?? (pose.orteils && miroirV(pose.orteils)))
    const f = bout.clone().sub(milieu).normalize()
    const ext = orienterPied({ milieu, bout, axe: d.axe }, o ? v(o) : new Vector3(1, -0.15, 0.12 * s))
    return {
      racine, milieu, bout, ...d, extremite: ext, poigne: 0, extRel: base(f, d.axe).invert().multiply(ext), fixe: Array.isArray(but),
    }
  }) as [CleMembre, CleMembre]

  return {
    qTronc, dos, torsion, epaules, bassin, poitrine, qBassin, qThorax, flexionTete, regard: (pose.regard ?? 0) * DEG,
    tete: centreTete(poitrine, qThorax, flexionTete), bras, jambes, effort: { ...pose.effort },
  }
}

/**
 * Hauteur minimale de la cheville ou du poignet pour que le bout du membre ne passe pas sous le sol : elle dépend de
 * l'inclinaison du pied ou de la main (« extremite »), et de l'haltère tenu.
 */
function hauteurMini(extremite: Quaternion, bras: boolean, haltere: boolean): number {
  const versLeBas = Math.max(0, -tourne(X, extremite).y)
  return bras ? Math.max(haltere ? 0.13 : 0, 0.03 + 0.12 * versLeBas) : 0.08 + 0.1 * versLeBas
}

/** Calcule toutes les articulations d'une position clé. */
export function resoudrePose(pose: Pose, anim?: Animation): Squelette {
  return resoudreCle(pose, anim)
}

// ---------------------------------------------------------------------------
// Mouvement entre les positions clés
// ---------------------------------------------------------------------------

/**
 * Pente d'une courbe à une position clé (cubique monotone) : nulle aux extrémités du mouvement et pendant les
 * tenues, non nulle quand on ne fait que passer. Le mannequin ne s'arrête donc pas à chaque position intermédiaire.
 */
function pente(avant: number, ici: number, apres: number, hAvant: number, hApres: number): number {
  const a = (ici - avant) / hAvant
  const b = (apres - ici) / hApres
  if (a * b <= 0) return 0
  const w1 = 2 * hApres + hAvant
  const w2 = hApres + 2 * hAvant
  return (w1 + w2) / (w1 / a + w2 / b)
}

/**
 * Lecteur : état complet du squelette à chaque instant.
 *
 * Règle importante (elle évite les membres qui « se téléportent ») : un membre libre se déplace en tournant autour de
 * ses articulations ; seul un pied ou une main en appui est tenu à sa place, le reste du membre suivant par calcul.
 */
export interface Lecteur {
  duree: number
  etat(t: number): { squelette: Squelette; phase: number }
  poses: Record<string, Squelette>
}

export function creerLecteur(anim: Animation): Lecteur {
  const parNom: Record<string, Cle> = {}
  for (const [nom, p] of Object.entries(anim.poses)) parNom[nom] = resoudreCle(p, anim)
  const n = anim.phases.length
  const cles = anim.phases.map((p) => parNom[p.de])
  const durees = anim.phases.map((p) => p.duree)
  const duree = durees.reduce((a, b) => a + b, 0)
  const debuts: number[] = []
  durees.reduce((t, d) => (debuts.push(t), t + d), 0)

  const lest = (k: number) => anim.halteres === 'mains' || (anim.halteres === 'droite' && k === 0)
  // un membre est « en appui » pendant une phase si son extrémité est au même endroit au début et à la fin,
  // ou si elle glisse ou fait un pas près du sol
  const appui = (a: CleMembre, b: CleMembre, pied: boolean) => {
    if (!a.fixe || !b.fixe) return false
    if (a.bout.distanceTo(b.bout) < 0.03) return true
    return pied ? a.bout.y < 0.26 && b.bout.y < 0.26 : a.bout.y < 0.08 && b.bout.y < 0.08
  }
  const phases = anim.phases.map((p, i) => {
    const a = parNom[p.de]
    const b = parNom[p.a]
    const pas = (x: CleMembre, y: CleMembre) => {
      const d = Math.hypot(x.bout.x - y.bout.x, x.bout.z - y.bout.z)
      return d > 0.1 && x.bout.y < 0.17 && y.bout.y < 0.17 ? Math.min(0.09, d * 0.16) : 0
    }
    // entre deux positions, un membre ne descend pas sous le sol (sauf s'il y est déjà dans l'une des deux)
    const sol = (x: CleMembre, y: CleMembre, bras: boolean, k: number) =>
      Math.min(0, ...[x, y].map((m) => m.bout.y - hauteurMini(m.extremite, bras, lest(k))))
    return {
      solBras: [0, 1].map((k) => sol(a.bras[k], b.bras[k], true, k)),
      solJambes: [0, 1].map((k) => sol(a.jambes[k], b.jambes[k], false, k)),
      bras: [0, 1].map((k) => appui(a.bras[k], b.bras[k], false)),
      jambes: [0, 1].map((k) => appui(a.jambes[k], b.jambes[k], true)),
      pas: [0, 1].map((k) => pas(a.jambes[k], b.jambes[k])),
      i,
    }
  })

  const etat = (t: number) => {
    let reste = ((t % duree) + duree) % duree
    let i = 0
    while (i < n - 1 && reste >= durees[i]) reste -= durees[i++]
    const h = durees[i]
    const x = Math.min(1, reste / h)
    const k = [cles[(i - 1 + n) % n], cles[i], cles[(i + 1) % n], cles[(i + 2) % n]]
    const hA = durees[(i - 1 + n) % n]
    const hB = durees[(i + 1) % n]
    const x2 = x * x
    const x3 = x2 * x
    const c0 = 2 * x3 - 3 * x2 + 1
    const c1 = (x3 - 2 * x2 + x) * h
    const c2 = -2 * x3 + 3 * x2
    const c3 = (x3 - x2) * h
    const nombre = (g: (c: Cle) => number) => {
      const [a, b, c, d] = k.map(g)
      return c0 * b + c1 * pente(a, b, c, hA, h) + c2 * c + c3 * pente(b, c, d, h, hB)
    }
    const vec = (g: (c: Cle) => Vector3) => new Vector3(nombre((c) => g(c).x), nombre((c) => g(c).y), nombre((c) => g(c).z))
    const quat = (g: (c: Cle) => Quaternion) => {
      const [a, b, c, d] = k.map((e) => g(e).clone())
      for (const [q, ref] of [[a, b], [c, b], [d, c]] as const) if (q.dot(ref) < 0) q.set(-q.x, -q.y, -q.z, -q.w)
      const m = (['x', 'y', 'z', 'w'] as const).map(
        (e) => c0 * b[e] + c1 * pente(a[e], b[e], c[e], hA, h) + c2 * c[e] + c3 * pente(b[e], c[e], d[e], h, hB),
      )
      return new Quaternion(m[0], m[1], m[2], m[3]).normalize()
    }

    const bassin = vec((c) => c.bassin)
    const tr = tronc(bassin, quat((c) => c.qTronc), nombre((c) => c.dos), nombre((c) => c.torsion))
    const hautBuste = tourne(Y, tr.qThorax)
    const epaules: [number, number] = [nombre((c) => c.epaules[0]), nombre((c) => c.epaules[1])]

    const membre = (g: (c: Cle) => CleMembre, bras: boolean, cote: number): Membre => {
      const s = cote === 0 ? 1 : -1
      const [l1, l2] = bras ? [OS.bras, OS.avantBras] : [OS.cuisse, OS.jambe]
      const qSeg = (bras ? tr.qThorax : tr.qBassin).clone().multiply(quat((c) => g(c).q))
      const u = tourne(X, qSeg)
      const axe = tourne(Y, qSeg)
      const racine = bras ? epaule(tr.poitrine, tr.qThorax, s, montee(u, hautBuste), epaules) : hanche(bassin, tr.qBassin, s)
      const enAppui = bras ? phases[i].bras[cote] : phases[i].jambes[cote]
      const poigne = nombre((c) => g(c).poigne)
      const plancher = (e: Quaternion) => hauteurMini(e, bras, bras && lest(cote)) + (bras ? phases[i].solBras : phases[i].solJambes)[cote]
      if (enAppui) {
        let bout = vec((c) => g(c).bout)
        if (!bras) bout.y += phases[i].pas[cote] * Math.sin(Math.PI * x) ** 2
        bout.y = Math.max(bout.y, plancher(quat((c) => g(c).extremite)))
        bout = aPortee(racine, bout, l1, l2)
        const dir = bout.clone().sub(racine).normalize()
        const milieu = ik(racine, bout, l1, l2, new Vector3().crossVectors(dir, axe))
        const u2 = milieu.clone().sub(racine).normalize()
        return { racine, milieu, bout, axe: orthogonal(axe, u2).normalize(), extremite: quat((c) => g(c).extremite), poigne }
      }
      const angle = nombre((c) => g(c).angle)
      const f = tourne(u, rot(axe, angle))
      const milieu = racine.clone().addScaledVector(u, l1)
      const bout = milieu.clone().addScaledVector(f, l2)
      const extremite = base(f, axe).multiply(quat((c) => g(c).extRel))
      const sol = plancher(extremite)
      if (bout.y >= sol) return { racine, milieu, bout, axe, extremite, poigne }
      // le membre frôle le sol : on plie un peu plus le coude ou le genou
      const pose = aPortee(racine, new Vector3(bout.x, sol, bout.z), l1, l2)
      const dir = pose.clone().sub(racine).normalize()
      const pli = ik(racine, pose, l1, l2, new Vector3().crossVectors(dir, axe))
      return { racine, milieu: pli, bout: pose, axe: orthogonal(axe, pli.clone().sub(racine).normalize()).normalize(), extremite, poigne }
    }

    // l'intensité d'une phase s'installe en douceur (pas de saut de couleur)
    const intensite = (j: number) => anim.phases[(j + n) % n].intensite ?? 1
    const bord = Math.min(0.25, h / 2)
    let force = intensite(i)
    if (reste < bord) force += (intensite(i - 1) - force) * 0.5 * (1 - reste / bord)
    else if (h - reste < bord) force += (intensite(i + 1) - force) * 0.5 * (1 - (h - reste) / bord)
    const effort: Record<string, number> = {}
    for (const m of new Set([...Object.keys(k[1].effort), ...Object.keys(k[2].effort)])) {
      effort[m] = nombre((c) => c.effort[m] ?? 0) * force
    }

    const flexionTete = nombre((c) => c.flexionTete)
    const squelette: Squelette = {
      bassin, ...tr, flexionTete, regard: nombre((c) => c.regard), tete: centreTete(tr.poitrine, tr.qThorax, flexionTete), effort,
      bras: [membre((c) => c.bras[0], true, 0), membre((c) => c.bras[1], true, 1)],
      jambes: [membre((c) => c.jambes[0], false, 0), membre((c) => c.jambes[1], false, 1)],
    }
    return { squelette, phase: i }
  }
  return { duree, poses: parNom, etat }
}

// ---------------------------------------------------------------------------
// Du squelette aux os du maillage
// ---------------------------------------------------------------------------

export const NOMS_OS = corps.os as string[]
export const NB_OS = NOMS_OS.length
const indexOs = new Map(NOMS_OS.map((nom, i) => [nom, i]))
export const JOINTS_REPOS = new Float32Array(NOMS_OS.flatMap((nom) => REPOS[nom] as number[]))

const direction = (a: string, b: string) => joint(b).sub(joint(a)).normalize()
const reposBras = LETTRE.map((c) => {
  const u = direction('bras1' + c, 'avbras1' + c)
  const f = direction('avbras1' + c, 'main' + c)
  const axe = new Vector3().crossVectors(u, f).normalize()
  return { u, f, qU: base(u, axe).invert(), qF: base(f, axe).invert(), qE: mainRepos[LETTRE.indexOf(c)].clone().invert() }
})
const reposJambes = LETTRE.map((c, i) => {
  const u = direction('cuisse1' + c, 'jambe1' + c)
  const f = direction('jambe1' + c, 'pied' + c)
  const axe = new Vector3(0, 0, -1)
  return { u, f, qU: base(u, axe).invert(), qF: base(f, axe).invert(), qE: piedRepos[i].clone().invert() }
})
/** Mélange deux rotations, puis réaligne l'os sur sa direction réelle : répartit la torsion sans l'effet « torchon ». */
function repartir(a: Quaternion, b: Quaternion, part: number, reposDir: Vector3, dir: Vector3): Quaternion {
  const q = a.clone().slerp(b, part)
  return new Quaternion().setFromUnitVectors(tourne(reposDir, q).normalize(), dir).multiply(q)
}

/** Écrit la position (3) et la rotation (4) de chaque os dans « sortie », à partir de « debut ». */
export function ecrireOs(s: Squelette, sortie: Float32Array, debut: number) {
  const poser = (nom: string, p: Vector3, q: Quaternion) => {
    const o = debut + indexOs.get(nom)! * 7
    sortie[o] = p.x; sortie[o + 1] = p.y; sortie[o + 2] = p.z
    sortie[o + 3] = q.x; sortie[o + 4] = q.y; sortie[o + 5] = q.z; sortie[o + 6] = q.w
  }
  // buste : courbe régulière du bassin aux épaules
  poser('bassin', s.bassin, s.qBassin)
  const t0 = tourne(Y, s.qBassin).multiplyScalar(OS.tronc)
  const t1 = tourne(Y, s.qThorax).multiplyScalar(OS.tronc)
  for (const [nom, part] of [['col1', 0.2], ['col2', 0.45], ['col3', 0.75], ['thorax', 1]] as const) {
    const j = joint(nom)
    const q = s.qBassin.clone().slerp(s.qThorax, part)
    const x = j.y / OS.tronc
    const p = nom === 'thorax'
      ? tourne(new Vector3(j.x, j.y - OS.tronc, 0), s.qThorax).add(s.poitrine)
      : s.bassin.clone().multiplyScalar(2 * x ** 3 - 3 * x ** 2 + 1)
        .addScaledVector(t0, x ** 3 - 2 * x ** 2 + x)
        .addScaledVector(s.poitrine, -2 * x ** 3 + 3 * x ** 2)
        .addScaledVector(t1, x ** 3 - x ** 2)
        .add(tourne(new Vector3(j.x, 0, 0), q))
    poser(nom, p, q)
  }
  const duThorax = (j: Vector3) => tourne(j.sub(new Vector3(0, OS.tronc, 0)), s.qThorax).add(s.poitrine)
  const pCou = duThorax(joint('cou'))
  const qCou = s.qThorax.clone().multiply(rot(Y, s.regard * 0.4)).multiply(rot(Z, -s.flexionTete * 0.55))
  poser('cou', pCou, qCou)
  poser('tete', tourne(joint('tete').sub(joint('cou')), qCou).add(pCou),
    s.qThorax.clone().multiply(rot(Y, s.regard)).multiply(rot(Z, -s.flexionTete)))

  s.bras.forEach((b, i) => {
    const c = LETTRE[i]
    const r = reposBras[i]
    const pClav = duThorax(joint('clavicule' + c))
    const repClav = tourne(joint('bras1' + c).sub(joint('clavicule' + c)).normalize(), s.qThorax)
    poser('clavicule' + c, pClav,
      new Quaternion().setFromUnitVectors(repClav, b.racine.clone().sub(pClav).normalize()).multiply(s.qThorax))
    const u = b.milieu.clone().sub(b.racine).normalize()
    const f = b.bout.clone().sub(b.milieu).normalize()
    const qBras = base(u, b.axe).multiply(r.qU)
    const qAvant = base(f, b.axe).multiply(r.qF)
    const qMain = b.extremite.clone().multiply(r.qE)
    poser('bras1' + c, b.racine, repartir(s.qThorax, qBras, 0.55, r.u, u))
    poser('bras2' + c, b.racine, qBras)
    poser('avbras1' + c, b.milieu, repartir(qAvant, qMain, 0.12, r.f, f))
    poser('avbras2' + c, b.milieu, repartir(qAvant, qMain, 0.6, r.f, f))
    poser('main' + c, b.bout, qMain)
  })

  s.jambes.forEach((b, i) => {
    const c = LETTRE[i]
    const r = reposJambes[i]
    const u = b.milieu.clone().sub(b.racine).normalize()
    const f = b.bout.clone().sub(b.milieu).normalize()
    const qCuisse = base(u, b.axe).multiply(r.qU)
    const qJambe = base(f, b.axe).multiply(r.qF)
    const qPied = b.extremite.clone().multiply(r.qE)
    poser('cuisse1' + c, b.racine, repartir(s.qBassin, qCuisse, 0.5, r.u, u))
    poser('cuisse2' + c, b.racine, qCuisse)
    poser('jambe1' + c, b.milieu, qJambe)
    poser('jambe2' + c, b.milieu, repartir(qJambe, qPied, 0.3, r.f, f))
    poser('pied' + c, b.bout, qPied)
    // talon levé : les orteils restent à plat au sol
    const pOrteils = tourne(joint('orteils' + c).sub(joint('pied' + c)), qPied).add(b.bout)
    const o = tourne(X, b.extremite)
    const piquage = Math.asin(Math.max(-1, Math.min(1, -o.y)))
    const plat = lisse(0.1, 0.045, pOrteils.y) * lisse(0.12, 0.35, piquage)
    const charniere = tourne(new Vector3(0, 0, -1), b.extremite)
    const plier = Math.min(1.35, piquage) * plat
    poser('orteils' + c, pOrteils, plier > 0.001 ? rot(charniere, -plier).multiply(qPied) : qPied)
  })
}

// ---------------------------------------------------------------------------
// Clip précalculé : l'appareil n'a plus qu'à lire
// ---------------------------------------------------------------------------

export const IMAGES_PAR_SECONDE = 30

export interface Clip {
  duree: number
  images: number
  /** images × os × 7 (position, rotation) */
  os: Float32Array
  /** images × muscles */
  effort: Float32Array
  /** images × 2 mains (droite, gauche) : 0 ouverte, 1 fermée */
  poigne: Float32Array
  phase: Uint8Array
  /** milieu et taille de l'ensemble du mouvement */
  min: V3
  max: V3
}

export const MUSCLES = corps.muscles as string[]

export function creerClip(anim: Animation): Clip {
  const lecteur = creerLecteur(anim)
  const images = Math.max(2, Math.round(lecteur.duree * IMAGES_PAR_SECONDE))
  const os = new Float32Array(images * NB_OS * 7)
  const effort = new Float32Array(images * MUSCLES.length)
  const poigne = new Float32Array(images * 2)
  const phase = new Uint8Array(images)
  const min = new Vector3(Infinity, 0, Infinity)
  const max = new Vector3(-Infinity, 0, -Infinity)
  for (let i = 0; i < images; i++) {
    const e = lecteur.etat((i / images) * lecteur.duree)
    ecrireOs(e.squelette, os, i * NB_OS * 7)
    MUSCLES.forEach((m, k) => (effort[i * MUSCLES.length + k] = e.squelette.effort[m] ?? 0))
    phase[i] = e.phase
    const s = e.squelette
    s.bras.forEach((b, k) => (poigne[i * 2 + k] = Math.max(0, Math.min(1, b.poigne))))
    for (const p of [s.bassin, s.poitrine, s.tete]) { min.min(p); max.max(p) }
    for (const m of [...s.bras, ...s.jambes]) for (const p of [m.racine, m.milieu, m.bout]) { min.min(p); max.max(p) }
  }
  return { duree: lecteur.duree, images, os, effort, poigne, phase, min: min.toArray() as V3, max: max.toArray() as V3 }
}
