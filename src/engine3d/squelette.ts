import { Quaternion, Vector3 } from 'three'
import type { Animation, Cible, Pose, V3 } from './types'

/** Longueurs des segments, en mètres (personne d'environ 1,75 m). */
export const OS = {
  tronc: 0.5,
  cou: 0.24,
  epaule: 0.19,
  hanche: 0.1,
  bras: 0.29,
  avantBras: 0.27,
  cuisse: 0.43,
  jambe: 0.42,
  pied: 0.19,
}

const DEG = Math.PI / 180
const v = (a: V3) => new Vector3(a[0], a[1], a[2])

export interface Repere {
  devant: Vector3
  haut: Vector3
  cote: Vector3
}

export interface Membre {
  racine: Vector3
  milieu: Vector3
  bout: Vector3
}

export interface Squelette {
  bassin: Vector3
  poitrine: Vector3
  tete: Vector3
  quat: Quaternion
  repere: Repere
  /** [droit, gauche] */
  bras: [Membre, Membre]
  jambes: [Membre, Membre]
  orteils: [Vector3, Vector3]
  effort: Record<string, number>
}

export function quatTronc(t: Pose['tronc']): Quaternion {
  const qz = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), -t.incl * DEG)
  const qx = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), (t.lat ?? 0) * DEG)
  const qy = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), (t.rot ?? 0) * DEG)
  return qz.multiply(qx).multiply(qy)
}

function repere(q: Quaternion): Repere {
  return {
    devant: new Vector3(1, 0, 0).applyQuaternion(q),
    haut: new Vector3(0, 1, 0).applyQuaternion(q),
    cote: new Vector3(0, 0, 1).applyQuaternion(q),
  }
}

function miroir(c: Cible): Cible {
  if (Array.isArray(c)) return [c[0], c[1], -c[2]]
  return { tronc: [c.tronc[0], c.tronc[1], -c.tronc[2]] }
}

function resoudreCible(c: Cible, poitrine: Vector3, q: Quaternion): Vector3 {
  if (Array.isArray(c)) return v(c)
  return v(c.tronc).applyQuaternion(q).add(poitrine)
}

/** Cinématique inverse à deux segments : place l'articulation du milieu (coude, genou) vers le pôle. */
export function ik(racine: Vector3, bout: Vector3, l1: number, l2: number, pole: Vector3): Vector3 {
  const d = bout.clone().sub(racine)
  const dist = Math.max(0.001, Math.min(d.length(), l1 + l2 - 0.001))
  const dir = d.normalize()
  const a = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist)
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a))
  const p = pole.clone().addScaledVector(dir, -pole.dot(dir))
  if (p.lengthSq() < 1e-8) p.set(0, 1, 0).addScaledVector(dir, -dir.y)
  p.normalize()
  return racine.clone().addScaledVector(dir, a).addScaledVector(p, h)
}

/** Calcule toutes les articulations d'une pose clé. */
export function resoudrePose(pose: Pose): Squelette {
  const q = quatTronc(pose.tronc)
  const r = repere(q)
  const bassin = v(pose.bassin)
  const poitrine = bassin.clone().addScaledVector(r.haut, OS.tronc)
  const t = (pose.tete ?? 0) * DEG
  const tete = poitrine
    .clone()
    .addScaledVector(r.haut, OS.cou * Math.cos(t))
    .addScaledVector(r.devant, OS.cou * Math.sin(t))

  const cotes = [1, -1] as const
  const bras = cotes.map((s) => {
    const epaule = poitrine.clone().addScaledVector(r.cote, OS.epaule * s).addScaledVector(r.haut, -0.03)
    const main = resoudreCible(s === 1 ? pose.mainD : (pose.mainG ?? miroir(pose.mainD)), poitrine, q)
    const coudeImpose = s === 1 ? pose.coudeD : (pose.coudeG ?? (pose.coudeD && miroir(pose.coudeD)))
    let coude: Vector3
    if (coudeImpose) coude = resoudreCible(coudeImpose, poitrine, q)
    else {
      const choisi = s === 1 ? pose.poleCoude : (pose.poleCoudeG ?? (pose.poleCoude && (miroir(pose.poleCoude) as V3)))
      const pole = choisi
        ? v(choisi)
        : r.devant.clone().negate().addScaledVector(r.cote, 0.5 * s).addScaledVector(r.haut, -0.3)
      coude = ik(epaule, main, OS.bras, OS.avantBras, pole)
    }
    return { racine: epaule, milieu: coude, bout: main }
  }) as [Membre, Membre]

  const jambes = cotes.map((s) => {
    const hanche = bassin.clone().addScaledVector(r.cote, OS.hanche * s).addScaledVector(r.haut, -0.04)
    const cheville = resoudreCible(s === 1 ? pose.piedD : (pose.piedG ?? miroir(pose.piedD)), poitrine, q)
    const genouImpose = s === 1 ? pose.genouD : (pose.genouG ?? (pose.genouD && miroir(pose.genouD)))
    let genou: Vector3
    if (genouImpose) genou = resoudreCible(genouImpose, poitrine, q)
    else {
      const choisi = s === 1 ? pose.poleGenou : (pose.poleGenouG ?? (pose.poleGenou && (miroir(pose.poleGenou) as V3)))
      const pole = choisi
        ? v(choisi)
        : r.devant.clone().addScaledVector(r.cote, 0.15 * s)
      genou = ik(hanche, cheville, OS.cuisse, OS.jambe, pole)
    }
    return { racine: hanche, milieu: genou, bout: cheville }
  }) as [Membre, Membre]

  const orteils = cotes.map((s) => {
    const choisi = s === 1 ? pose.orteils : (pose.orteilsG ?? (pose.orteils && (miroir(pose.orteils) as V3)))
    const o = choisi ? v(choisi) : new Vector3(1, -0.15, 0.12 * s)
    return o.normalize()
  }) as [Vector3, Vector3]

  return { bassin, poitrine, tete, quat: q, repere: r, bras, jambes, orteils, effort: { ...pose.effort } }
}

const lerpV = (a: Vector3, b: Vector3, s: number) => a.clone().lerp(b, s)

function lerpMembre(a: Membre, b: Membre, s: number, l1: number, l2: number): Membre {
  const racine = lerpV(a.racine, b.racine, s)
  const bout = lerpV(a.bout, b.bout, s)
  // le pôle suit l'articulation du milieu interpolée : longueurs des os conservées
  const milieuApprox = lerpV(a.milieu, b.milieu, s)
  const centre = lerpV(racine, bout, 0.5)
  const milieu = ik(racine, bout, l1, l2, milieuApprox.sub(centre))
  return { racine, milieu, bout }
}

export function interpoler(a: Squelette, b: Squelette, s: number, intensite = 1): Squelette {
  const quat = a.quat.clone().slerp(b.quat, s)
  const effort: Record<string, number> = {}
  for (const m of new Set([...Object.keys(a.effort), ...Object.keys(b.effort)])) {
    effort[m] = ((a.effort[m] ?? 0) * (1 - s) + (b.effort[m] ?? 0) * s) * intensite
  }
  const r = repere(quat)
  return {
    bassin: lerpV(a.bassin, b.bassin, s),
    poitrine: lerpV(a.poitrine, b.poitrine, s),
    tete: lerpV(a.tete, b.tete, s),
    quat,
    repere: r,
    bras: [0, 1].map((i) => lerpMembre(a.bras[i], b.bras[i], s, OS.bras, OS.avantBras)) as [Membre, Membre],
    jambes: [0, 1].map((i) => lerpMembre(a.jambes[i], b.jambes[i], s, OS.cuisse, OS.jambe)) as [Membre, Membre],
    orteils: [0, 1].map((i) => lerpV(a.orteils[i], b.orteils[i], s).normalize()) as [Vector3, Vector3],
    effort,
  }
}

export interface Lecteur {
  duree: number
  /** état du mannequin à l'instant t (secondes, bouclé) */
  etat(t: number): { squelette: Squelette; phase: number }
  poses: Record<string, Squelette>
}

export function creerLecteur(anim: Animation): Lecteur {
  const poses: Record<string, Squelette> = {}
  for (const [nom, p] of Object.entries(anim.poses)) poses[nom] = resoudrePose(p)
  const duree = anim.phases.reduce((t, p) => t + p.duree, 0)
  return {
    duree,
    poses,
    etat(t) {
      let reste = ((t % duree) + duree) % duree
      for (let i = 0; i < anim.phases.length; i++) {
        const ph = anim.phases[i]
        if (reste <= ph.duree || i === anim.phases.length - 1) {
          const s = Math.min(1, reste / ph.duree)
          const doux = 0.5 - 0.5 * Math.cos(Math.PI * s)
          return { squelette: interpoler(poses[ph.de], poses[ph.a], doux, ph.intensite ?? 1), phase: i }
        }
        reste -= ph.duree
      }
      throw new Error('animation vide')
    },
  }
}
