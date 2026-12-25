import { Quaternion, Vector3 } from 'three'
import { creerLecteur, OS, quatTronc, resoudrePose, type Squelette } from './squelette'
import type { Animation, Cible, Pose, V3 } from './types'

/**
 * Les erreurs à éviter : on prend le bon mouvement et on y applique un défaut (dos rond, genoux qui rentrent…).
 * Le mannequin, le matériel et le rythme restent les mêmes : seule l'erreur change, on la voit tout de suite.
 */
export type TypeFaute =
  | 'dos-rond' | 'cambre' | 'lombaires' | 'bassin-tombe' | 'fesses-hautes' | 'genoux' | 'genou-devant' | 'talons' | 'buste-plonge'
  | 'elan' | 'releve-buste' | 'poitrine-decolle' | 'epaules-hautes' | 'tete-basse' | 'tete-haute' | 'court' | 'trop-ample'
  | 'coudes-ouverts' | 'coudes-avancent' | 'coude-tombe' | 'haltere-loin' | 'haltere-avant' | 'poignets' | 'vite' | 'squat'
  | 'trop-loin' | 'coudes-plies' | 'bassin-decolle' | 'fesses-loin' | 'jambes-raides' | 'tourne' | 'penche-cote' | 'pieds-decollent'
  | 'garde-basse' | 'assise-haute'

/** Quand l'erreur se voit : tout le temps, genoux pliés, hanches pliées, loin du départ, au plus fort de l'effort, ou debout. */
export type Moment = 'toujours' | 'genoux' | 'hanches' | 'loin' | 'effort' | 'debout'

export interface ReglageFaute {
  type: TypeFaute
  /** 1 = normal ; négatif = de l'autre côté */
  force?: number
  quand?: Moment
}

const MOMENTS: Partial<Record<TypeFaute, Moment>> = {
  'dos-rond': 'hanches', cambre: 'loin', genoux: 'genoux', 'genou-devant': 'genoux', talons: 'genoux', 'buste-plonge': 'genoux',
  elan: 'loin', 'releve-buste': 'loin', 'poitrine-decolle': 'loin', squat: 'hanches', 'trop-loin': 'loin', 'coudes-avancent': 'loin',
  'coude-tombe': 'loin', 'haltere-loin': 'hanches', 'haltere-avant': 'loin', 'jambes-raides': 'genoux', 'bassin-decolle': 'loin',
  tourne: 'loin', 'pieds-decollent': 'loin', 'coudes-plies': 'loin', 'penche-cote': 'loin',
}

/** Erreurs qui déplacent les bras : une main donnée par sa place dans la pièce, mais qui bouge, n'est pas en appui. */
const DES_BRAS: TypeFaute[] = ['coudes-avancent', 'coude-tombe', 'haltere-loin', 'haltere-avant', 'coudes-plies', 'garde-basse', 'trop-loin']

const DEG = Math.PI / 180
const X = new Vector3(1, 0, 0)
const Y = new Vector3(0, 1, 0)
const Z = new Vector3(0, 0, 1)
const v = (a: V3) => new Vector3(...a)
const arrondi = (a: Vector3): V3 => a.toArray().map((x) => +x.toFixed(4)) as V3
const rot = (axe: Vector3, degres: number) => new Quaternion().setFromAxisAngle(axe, degres * DEG)
const miroirV = (a: V3): V3 => [a[0], a[1], -a[2]]
const miroir = (c: Cible): Cible => (Array.isArray(c) ? miroirV(c) : { tronc: miroirV(c.tronc) })

type Complete = Pose & Required<Pick<Pose, 'mainG' | 'piedG' | 'orteils' | 'orteilsG'>>

/** Écrit aussi le côté gauche, d'habitude déduit du droit : on pourra changer un seul côté. */
function completer(p: Pose): Complete {
  const q = structuredClone(p) as Pose
  q.mainG ??= miroir(q.mainD)
  if (!q.coudeG && q.coudeD) q.coudeG = miroir(q.coudeD)
  if (!q.poleCoudeG && q.poleCoude) q.poleCoudeG = miroirV(q.poleCoude)
  if (!q.genouG && q.genouD) q.genouG = miroir(q.genouD)
  if (!q.poleGenouG && q.poleGenou) q.poleGenouG = miroirV(q.poleGenou)
  q.piedG ??= miroir(q.piedD)
  q.orteilsG ??= q.orteils ? miroirV(q.orteils) : [1, -0.15, -0.12]
  q.orteils ??= [1, -0.15, 0.12]
  q.priseG ??= q.priseD
  return q as Complete
}

/** Place des mains libres par rapport au buste, pour pouvoir faire tourner le bras. */
function libererMains(poses: Record<string, Complete>, sq: Record<string, Squelette>) {
  const noms = Object.keys(poses)
  for (const c of COTES) {
    const place = (n: string) => sq[n].bras[c.i].bout
    if (noms.length > 1 && noms.every((n) => place(n).distanceTo(place(noms[0])) < 0.08)) continue
    for (const n of noms) {
      if (!Array.isArray(poses[n][c.main])) continue
      const s = sq[n]
      poses[n][c.main] = { tronc: arrondi(place(n).clone().sub(s.poitrine).applyQuaternion(s.qThorax.clone().invert())) }
    }
  }
}

const COTES = [
  { i: 0, s: 1, main: 'mainD', coude: 'coudeD', poleCoude: 'poleCoude', pied: 'piedD', genou: 'genouD', poleGenou: 'poleGenou', orteils: 'orteils' },
  { i: 1, s: -1, main: 'mainG', coude: 'coudeG', poleCoude: 'poleCoudeG', pied: 'piedG', genou: 'genouG', poleGenou: 'poleGenouG', orteils: 'orteilsG' },
] as const

const angle = (a: Vector3, b: Vector3, c: Vector3) => 180 - a.clone().sub(b).angleTo(c.clone().sub(b)) / DEG
const flexionGenou = (s: Squelette) => Math.max(...s.jambes.map((j) => angle(j.racine, j.milieu, j.bout)))
const flexionHanche = (s: Squelette) => {
  const dos = s.poitrine.clone().sub(s.bassin)
  return Math.max(...s.jambes.map((j) => 180 - dos.angleTo(j.milieu.clone().sub(j.racine)) / DEG))
}
const points = (s: Squelette) => [s.bassin, s.poitrine, ...[...s.bras, ...s.jambes].flatMap((m) => [m.milieu, m.bout])]

/** À quel point l'erreur se voit dans chaque position, de 0 à 1. */
function poidsDe(quand: Moment, anim: Animation, sq: Record<string, Squelette>): Record<string, number> {
  const noms = Object.keys(sq)
  const depart = points(sq[anim.phases[0].de])
  const mesure = (n: string): number => {
    const s = sq[n]
    if (quand === 'genoux') return flexionGenou(s) / 60
    if (quand === 'hanches') return flexionHanche(s) / 60
    if (quand === 'debout') return -flexionHanche(s) / 60
    if (quand === 'loin') return Math.max(...points(s).map((p, i) => p.distanceTo(depart[i]))) * 3
    return Object.values(s.effort).reduce((a, b) => a + b, 0)
  }
  const m = Object.fromEntries(noms.map((n) => [n, quand === 'toujours' ? 1 : mesure(n)]))
  const min = Math.min(...Object.values(m))
  const ecart = Math.max(...Object.values(m)) - min
  // presque immobile : l'erreur est là tout le temps
  return Object.fromEntries(noms.map((n) => [n, ecart < 0.25 ? 1 : (m[n] - min) / ecart]))
}

/** Oriente le buste pour que les épaules soient en « poitrine » quand le bassin est en « bassin ». */
function viser(p: Pose, bassin: Vector3, poitrine: Vector3) {
  const d = poitrine.clone().sub(bassin).normalize()
  p.bassin = arrondi(bassin)
  p.tronc = { ...p.tronc, incl: Math.atan2(d.x, d.y) / DEG, lat: Math.asin(Math.max(-1, Math.min(1, d.z))) / DEG }
  // même tour complet qu'au départ (la personne sur le dos reste à -90, pas à 270)
}

/** Une position à mi-chemin (part = 0 : a, 1 : b, plus de 1 : au-delà de b). */
function melanger(a: Complete, b: Complete, part: number, sa: Squelette, sb: Squelette): Complete {
  const n = (x = 0, y = 0) => x + (y - x) * part
  const vec = (x: V3, y: V3): V3 => [n(x[0], y[0]), n(x[1], y[1]), n(x[2], y[2])]
  const r = structuredClone(b)
  r.bassin = vec(a.bassin, b.bassin)
  r.tronc = { incl: n(a.tronc.incl, b.tronc.incl), rot: n(a.tronc.rot, b.tronc.rot), lat: n(a.tronc.lat, b.tronc.lat) }
  for (const k of ['dos', 'torsion', 'tete', 'regard', 'poignet'] as const) r[k] = n(a[k], b[k])
  if (a.epaules || b.epaules) r.epaules = [n(a.epaules?.[0], b.epaules?.[0]), n(a.epaules?.[1], b.epaules?.[1])]
  for (const c of COTES) {
    for (const [cle, membres] of [[c.main, 'bras'], [c.pied, 'jambes']] as const) {
      const [x, y] = [a[cle], b[cle]]
      if (Array.isArray(x) && Array.isArray(y)) r[cle] = vec(x, y)
      else if (!Array.isArray(x) && !Array.isArray(y)) {
        // un bras tourne autour de l'épaule : on garde sa longueur, on ne coupe pas tout droit
        const e = new Vector3(0, -0.03, OS.epaule * c.s)
        const [u, w] = [v(x.tronc).sub(e), v(y.tronc).sub(e)]
        const q = new Quaternion().slerp(new Quaternion().setFromUnitVectors(u.clone().normalize(), w.clone().normalize()), Math.min(1, part))
        r[cle] = { tronc: arrondi(u.clone().normalize().applyQuaternion(q).multiplyScalar(n(u.length(), w.length())).add(e)) }
      } else r[cle] = arrondi(sa[membres][c.i].bout.clone().lerp(sb[membres][c.i].bout, part))
    }
    const [px, py] = [a[c.poleCoude], b[c.poleCoude]]
    if (px && py) r[c.poleCoude] = vec(px, py)
    const [gx, gy] = [a[c.poleGenou], b[c.poleGenou]]
    if (gx && gy) r[c.poleGenou] = vec(gx, gy)
    r[c.orteils] = vec(a[c.orteils], b[c.orteils])
    delete r[c.coude]
    delete r[c.genou]
    if (Array.isArray(a[c.coude]) && Array.isArray(b[c.coude])) r[c.coude] = vec(a[c.coude] as V3, b[c.coude] as V3)
  }
  return r
}

/** Déforme une position. `w` : force de l'erreur à ce moment ; `s` : le squelette de la bonne position. */
function deformer(type: TypeFaute, p: Complete, s: Squelette, w: number, anim: Animation) {
  const force = Math.abs(w)
  const devant = X.clone().applyQuaternion(s.qThorax)
  const auVentre = devant.y < -0.5
  const surLeDos = devant.y > 0.5
  const buste = (incl: number, bassin = 0) => {
    p.tronc = { ...p.tronc, incl: p.tronc.incl + incl }
    p.bassin = [p.bassin[0] + bassin, p.bassin[1], p.bassin[2]]
  }
  const dos = (d: number) => (p.dos = (p.dos ?? 0) + d)
  /** déplace le bassin sans bouger les épaules */
  const bassin = (d: Vector3) => {
    const b = s.bassin.clone().add(d)
    b.y = Math.max(b.y, surLeDos ? 0.115 : 0.13)
    const { incl } = p.tronc
    viser(p, b, s.poitrine)
    while (p.tronc.incl - incl > 180) p.tronc.incl -= 360
    while (p.tronc.incl - incl < -180) p.tronc.incl += 360
  }
  /** fait tourner un bras libre autour de son épaule (axe dans le repère du buste) */
  const bras = (axeDe: (u: Vector3, cote: 1 | -1) => Vector3, degres: number, long = 1) => {
    for (const c of COTES) {
      const but = p[c.main]
      if (Array.isArray(but)) continue
      const e = new Vector3(0, -0.03, OS.epaule * c.s)
      const u = v(but.tronc).sub(e)
      const axe = axeDe(u, c.s)
      if (axe.lengthSq() < 1e-6) continue
      const q = rot(axe.normalize(), degres)
      p[c.main] = { tronc: arrondi(u.multiplyScalar(long).applyQuaternion(q).add(e)) }
      const monde = s.qThorax.clone().multiply(q).multiply(s.qThorax.clone().invert())
      const pole = p[c.poleCoude]
      if (pole) p[c.poleCoude] = arrondi(v(pole).applyQuaternion(monde))
      delete p[c.coude]
    }
  }

  switch (type) {
    case 'dos-rond':
      dos(54 * force)
      p.tete = (p.tete ?? 0) + 8 * force
      break
    case 'cambre':
      dos(-42 * force)
      if (Math.abs(p.tronc.incl) < 40) buste(-7 * force, 0.05 * force)
      break
    case 'lombaires':
      dos(-44 * force)
      break
    case 'bassin-tombe':
      // burpee : l'erreur est dans la planche, pas debout
      if (s.poitrine.y - s.bassin.y > 0.43) break
      bassin(auVentre || Math.abs(devant.y) < 0.5 && Math.abs(devant.x) > 0.7 ? devant.clone().multiplyScalar(0.13 * force) : new Vector3(0, -0.13 * force, 0))
      if (auVentre) dos(-28 * force)
      break
    case 'fesses-hautes':
      bassin(devant.clone().multiplyScalar(-0.19 * force))
      dos(10 * force)
      break
    case 'bassin-decolle':
      bassin(new Vector3(0, 0.12 * force, 0))
      dos((surLeDos ? -30 : 18) * force)
      break
    case 'genoux':
      for (const c of COTES) {
        const j = s.jambes[c.i]
        if (angle(j.racine, j.milieu, j.bout) < 18 || (j.bout.y > 0.165 && !surLeDos)) continue
        const axe = j.bout.clone().sub(j.racine).normalize()
        const pole = j.milieu.clone().sub(j.racine)
        pole.addScaledVector(axe, -pole.dot(axe)).normalize()
        const essais = [1, -1].map((k) => pole.clone().applyQuaternion(rot(axe, 36 * k * force)))
        const dedans = essais[0].z * c.s < essais[1].z * c.s ? 0 : 1
        delete p[c.genou]
        p[c.poleGenou] = arrondi(essais[w > 0 ? dedans : 1 - dedans])
      }
      break
    case 'genou-devant':
      p.bassin = [p.bassin[0] + 0.15 * force, p.bassin[1], p.bassin[2]]
      break
    case 'talons':
      for (const c of COTES) {
        const but = p[c.pied]
        if (!Array.isArray(but) || but[1] > 0.12) continue
        const o = p[c.orteils]
        p[c.pied] = [but[0] + 0.035 * force, but[1] + 0.085 * force, but[2]]
        p[c.orteils] = [o[0], o[1] - 0.72 * force, o[2]]
      }
      buste(6 * force, 0.07 * force)
      break
    case 'buste-plonge':
      buste(30 * force, -0.05 * force)
      dos(14 * force)
      break
    case 'elan':
      buste(-20 * force, 0.07 * force)
      dos(-14 * force)
      break
    case 'releve-buste':
      buste(-32 * force)
      break
    case 'poitrine-decolle':
      buste(-20 * force)
      dos(-22 * force)
      break
    case 'epaules-hautes':
      p.epaules = [p.epaules?.[0] ?? 0, (p.epaules?.[1] ?? 0) + 0.08 * force]
      break
    case 'tete-basse':
      p.tete = (p.tete ?? 0) + 42 * force
      break
    case 'tete-haute':
      p.tete = (p.tete ?? 0) - 42 * force
      break
    case 'coudes-ouverts': {
      const cote = Z.clone().applyQuaternion(s.qThorax)
      const haut = Y.clone().applyQuaternion(s.qThorax)
      for (const c of COTES) {
        const b = s.bras[c.i]
        const axe = b.bout.clone().sub(b.racine).normalize()
        const perp = (a: Vector3) => a.addScaledVector(axe, -a.dot(axe)).normalize()
        const ici = perp(b.milieu.clone().sub(b.racine))
        const large = perp(cote.clone().multiplyScalar(c.s).addScaledVector(haut, Array.isArray(p[c.main]) || anim.banc || surLeDos ? 0.42 : 0.05))
        p[c.poleCoude] = arrondi(ici.lerp(large, Math.min(1, force)))
        delete p[c.coude]
      }
      break
    }
    case 'coudes-avancent':
      bras(() => Z.clone(), 38 * w)
      break
    case 'coude-tombe':
      bras(() => Z.clone(), 45 * w)
      break
    case 'haltere-loin':
      bras(() => Z.clone(), 26 * w)
      break
    case 'haltere-avant':
      bras(() => Z.clone(), -26 * w)
      break
    case 'coudes-plies':
      bras(() => Z.clone(), 0, 1 - 0.34 * force)
      break
    case 'garde-basse':
      bras(() => Z.clone(), -38 * w)
      break
    case 'poignets':
      p.poignet = (p.poignet ?? 0) - 52 * w
      break
    case 'squat':
      p.bassin = [p.bassin[0] + 0.1 * force, Math.max(0.42, p.bassin[1] - 0.24 * force), p.bassin[2]]
      p.tronc = { ...p.tronc, incl: p.tronc.incl - 24 * force }
      break
    case 'fesses-loin':
      // le bassin s'éloigne du banc, les épaules suivent moins : les mains restent posées
      viser(p, s.bassin.clone().add(new Vector3(0.17 * force, 0, 0)), s.poitrine.clone().add(new Vector3(0.05 * force, -0.02 * force, 0)))
      break
    case 'jambes-raides': {
      if (Array.isArray(p.mainD)) break
      // le bassin remonte jusqu'à ce que la jambe la plus pliée soit presque tendue
      let place = 1
      for (const j of s.jambes) {
        if (j.bout.y > 0.25) continue
        const plat = (j.racine.x - j.bout.x) ** 2 + (j.racine.z - j.bout.z) ** 2
        place = Math.min(place, Math.sqrt(Math.max(0, (OS.cuisse + OS.jambe - 0.004) ** 2 - plat)) - (j.racine.y - j.bout.y))
      }
      if (place < 1) p.bassin = [p.bassin[0], p.bassin[1] + Math.max(0, place) * Math.min(1, force), p.bassin[2]]
      break
    }
    case 'assise-haute':
      p.bassin = [p.bassin[0], p.bassin[1] + 0.17 * force, p.bassin[2]]
      break
    case 'tourne':
      p.tronc = { ...p.tronc, rot: (p.tronc.rot ?? 0) + 26 * w }
      break
    case 'penche-cote':
      p.tronc = { ...p.tronc, lat: (p.tronc.lat ?? 0) + 17 * w }
      p.bassin = [p.bassin[0], p.bassin[1], p.bassin[2] - 0.045 * w]
      break
    case 'pieds-decollent':
      for (const c of COTES) {
        const but = p[c.pied]
        if (Array.isArray(but)) p[c.pied] = [but[0] - 0.02 * force, but[1] + 0.17 * force, but[2]]
      }
      break
  }

  // bras qui pendent : la charge reste tirée vers le bas quand le buste change d'angle
  if (['dos-rond', 'buste-plonge', 'releve-buste', 'squat', 'elan', 'cambre'].includes(type)) {
    const q = quatTronc(p.tronc).multiply(rot(Z, -(p.dos ?? 0) / 2))
    for (const c of COTES) {
      const b = s.bras[c.i]
      const u = b.bout.clone().sub(b.racine)
      if (Array.isArray(p[c.main]) || -u.y < 0.82 * u.length()) continue
      const e = new Vector3(0, -0.03, OS.epaule * c.s)
      p[c.main] = { tronc: arrondi(u.applyQuaternion(q.clone().invert()).add(e)) }
      delete p[c.coude]
    }
  }
}

/** Une main ou un pied posé dans une seule position ne doit pas s'enfoncer dans le sol à cause du défaut. */
function garderAuDessusDuSol(p: Complete, avant: Squelette, anim: Animation) {
  const apres = resoudrePose(p, anim)
  const bas = (s: Squelette) => Math.min(...s.bras.flatMap((m) => [m.milieu.y, m.bout.y]), ...s.jambes.map((m) => m.milieu.y), s.bassin.y - 0.06, s.tete.y - 0.06)
  const limite = Math.min(0.05, bas(avant))
  const manque = limite - bas(apres)
  if (manque > 0) p.bassin = [p.bassin[0], p.bassin[1] + manque, p.bassin[2]]
}

const dejaFaites = new Map<string, Animation>()

/** Le mouvement avec son erreur. `cle` : pour ne le calculer qu'une fois. */
export function creerFaute(anim: Animation, f: ReglageFaute, cle?: string): Animation {
  const connue = cle && dejaFaites.get(cle)
  if (connue) return connue
  const force = f.force ?? 1
  const r: Animation = { ...anim, poses: {}, phases: anim.phases.map((p) => ({ ...p })) }
  // les couleurs d'effort disparaissent : seule la zone en danger est colorée
  const sansEffort = (p: Complete): Complete => ({ ...p, effort: {} })
  if (f.type === 'vite') {
    for (const [n, p] of Object.entries(anim.poses)) r.poses[n] = { ...p, effort: {} }
    for (const p of r.phases) p.duree = Math.max(0.16, p.de === p.a ? 0.1 : p.duree / 2.6)
  } else {
    const sq = creerLecteur(anim).poses
    const poses = Object.fromEntries(Object.entries(anim.poses).map(([n, p]) => [n, completer(p)]))
    if (DES_BRAS.includes(f.type)) libererMains(poses, sq)
    if (f.type === 'court' || f.type === 'trop-ample' || f.type === 'trop-loin') {
      const de = anim.phases[0].de
      const loin = poidsDe('loin', anim, sq)
      // force négative : le mouvement s'arrête avant de revenir au départ (bras jamais tendus…)
      const ref = force > 0 ? de : Object.keys(loin).reduce((a, b) => (loin[b] > loin[a] ? b : a))
      for (const [n, p] of Object.entries(poses)) {
        if (f.type === 'trop-loin') {
          const q = structuredClone(p)
          for (const c of COTES) {
            const [x, y] = [poses[de][c.main], q[c.main]]
            if (Array.isArray(x) || Array.isArray(y)) continue
            const e = new Vector3(0, -0.03, OS.epaule * c.s)
            const [u, w] = [v(x.tronc).sub(e), v(y.tronc).sub(e)]
            const axe = u.clone().cross(w)
            if (axe.length() < 0.02) continue
            const tour = rot(axe.normalize(), 30 * force * loin[n])
            q[c.main] = { tronc: arrondi(w.applyQuaternion(tour).add(e)) }
            const pole = q[c.poleCoude]
            if (pole) q[c.poleCoude] = arrondi(v(pole).applyQuaternion(sq[n].qThorax.clone().multiply(tour).multiply(sq[n].qThorax.clone().invert())))
            delete q[c.coude]
          }
          r.poses[n] = sansEffort(q)
        } else {
          const part = f.type === 'court' ? 1 - 0.55 * Math.abs(force) : 1 + 0.4 * Math.abs(force)
          r.poses[n] = sansEffort(melanger(poses[ref], p, part, sq[ref], sq[n]))
        }
      }
    } else {
      const poids = poidsDe(f.quand ?? MOMENTS[f.type] ?? 'toujours', anim, sq)
      for (const [n, p] of Object.entries(poses)) {
        // toujours un peu présente, pleinement au moment qui compte
        deformer(f.type, p, sq[n], force * poids[n], anim)
        r.poses[n] = sansEffort(p)
      }
    }
    for (const [n, p] of Object.entries(r.poses)) garderAuDessusDuSol(p as Complete, sq[n], anim)
  }
  if (cle) dejaFaites.set(cle, r)
  return r
}
