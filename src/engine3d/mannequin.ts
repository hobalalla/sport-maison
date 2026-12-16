import {
  BoxGeometry, Color, CylinderGeometry, Group, Mesh, MeshStandardMaterial, Quaternion, SphereGeometry, Vector3,
} from 'three'
import type { Membre, Squelette } from './squelette'
import type { Animation } from './types'

const HAUT = new Vector3(0, 1, 0)
const GRIS = new Color(0xb3b3b3)
const ORANGE = new Color(0xef9f27)
const ROUGE = new Color(0xe24b4a)

/** Gris = repos, orange = effort modéré, rouge = effort fort. */
export function couleurEffort(e: number, cible = new Color()): Color {
  e = Math.max(0, Math.min(1, e))
  return e < 0.5 ? cible.copy(GRIS).lerp(ORANGE, e * 2) : cible.copy(ORANGE).lerp(ROUGE, (e - 0.5) * 2)
}

const mat = (c: number) => new MeshStandardMaterial({ color: c, roughness: 0.7, metalness: 0.05 })
const sphere = new SphereGeometry(1, 24, 16)
const cylindre = new CylinderGeometry(1, 1, 1, 18)

function placerSegment(o: Mesh, a: Vector3, b: Vector3, rayon: number) {
  const d = b.clone().sub(a)
  const L = d.length()
  o.position.copy(a).addScaledVector(d, 0.5)
  o.scale.set(rayon, Math.max(L, 0.001), rayon)
  if (L > 1e-6) o.quaternion.setFromUnitVectors(HAUT, d.normalize())
}

/** Ellipsoïde le long d'un segment, décalé vers « normale ». */
function placerMuscle(o: Mesh, a: Vector3, b: Vector3, normale: Vector3, decalage: number, rayon: number, fraction = 0.8) {
  const d = b.clone().sub(a)
  const L = d.length()
  o.position.copy(a).addScaledVector(d, 0.5).addScaledVector(normale, decalage)
  o.scale.set(rayon, (L * fraction) / 2, rayon)
  if (L > 1e-6) o.quaternion.setFromUnitVectors(HAUT, d.normalize())
}

/** Côté vers lequel l'articulation du milieu se plie (biceps, ischios du côté opposé…). */
function cotePli(m: Membre, secours: Vector3): Vector3 {
  const os = m.milieu.clone().sub(m.racine).normalize()
  const suite = m.bout.clone().sub(m.milieu)
  const n = suite.addScaledVector(os, -suite.dot(os))
  if (n.length() < 0.03) return secours.clone().addScaledVector(os, -secours.dot(os)).normalize()
  return n.normalize()
}

export interface Mannequin {
  groupe: Group
  maj(s: Squelette): void
  /** muscles dessinés sur le mannequin */
  muscles: string[]
}

/** centreX : milieu du mouvement le long du corps, pour centrer le tapis */
export function creerMannequin(anim: Animation, centreX = 0): Mannequin {
  const groupe = new Group()
  const corps = mat(0xb3b3b3)
  const articulation = mat(0x8a8a8a)
  const ajouter = (geo: SphereGeometry | CylinderGeometry | BoxGeometry, m: MeshStandardMaterial) => {
    const o = new Mesh(geo, m)
    groupe.add(o)
    return o
  }

  // Sol et tapis
  if (anim.tapis) {
    const tapis = new Mesh(new BoxGeometry(1.8, 0.012, 0.62), mat(0x3d6b8c))
    tapis.position.set(centreX, 0.006, 0)
    groupe.add(tapis)
  }

  if (anim.mur) {
    const mur = new Mesh(new BoxGeometry(0.04, 2, 1.6), mat(0x5a5f66))
    mur.material.transparent = true
    mur.material.opacity = 0.55
    if (anim.mur.axe === 'x') mur.position.set(anim.mur.position, 1, 0)
    else {
      mur.rotation.y = Math.PI / 2
      mur.position.set(centreX, 1, anim.mur.position)
    }
    groupe.add(mur)
  }

  // Matériaux des muscles : un par muscle, coloré selon l'effort
  const matsMuscles = new Map<string, MeshStandardMaterial>()
  const mm = (id: string) => {
    if (!matsMuscles.has(id)) matsMuscles.set(id, mat(0xb3b3b3))
    return matsMuscles.get(id)!
  }

  const bassin = ajouter(sphere, corps)
  const ventre = ajouter(sphere, corps)
  const thorax = ajouter(sphere, corps)
  const cou = ajouter(cylindre, corps)
  const tete = ajouter(sphere, corps)
  const segBras = [0, 1].map(() => ({
    haut: ajouter(cylindre, corps), bas: ajouter(cylindre, corps),
    epaule: ajouter(sphere, corps), coude: ajouter(sphere, articulation), main: ajouter(sphere, articulation),
  }))
  const segJambes = [0, 1].map(() => ({
    haut: ajouter(cylindre, corps), bas: ajouter(cylindre, corps),
    genou: ajouter(sphere, articulation), cheville: ajouter(sphere, articulation), pied: ajouter(cylindre, corps),
  }))

  // Muscles (deux exemplaires : droite, gauche)
  const paire = (id: string) => [ajouter(sphere, mm(id)), ajouter(sphere, mm(id))]
  const M = {
    pectoraux: paire('pectoraux'),
    epaulesAvant: paire('epaules-avant'),
    epaulesMilieu: paire('epaules-milieu'),
    epaulesArriere: paire('epaules-arriere'),
    dorsaux: paire('dorsaux'),
    hautDuDos: [ajouter(sphere, mm('haut-du-dos'))],
    lombaires: paire('lombaires'),
    abdos: [ajouter(sphere, mm('abdos'))],
    obliques: paire('obliques'),
    fessiers: paire('fessiers'),
    flechisseurs: paire('flechisseurs-hanche'),
    biceps: paire('biceps'),
    triceps: paire('triceps'),
    avantBras: paire('avant-bras'),
    quadriceps: paire('quadriceps'),
    ischios: paire('ischios'),
    mollets: paire('mollets'),
  }

  // Haltères
  const fonte = mat(0x5e5e5e)
  const disque = mat(0xba7517)
  const haltere = () => {
    const g = new Group()
    const barre = new Mesh(cylindre, fonte)
    barre.scale.set(0.016, 0.16, 0.016)
    g.add(barre)
    for (const y of [0.075, -0.075]) {
      const p = new Mesh(cylindre, disque)
      p.scale.set(0.055, 0.04, 0.055)
      p.position.y = y
      g.add(p)
    }
    groupe.add(g)
    return g
  }
  const halteres =
    anim.halteres === 'mains' ? [haltere(), haltere()] : anim.halteres === 'goblet' || anim.halteres === 'droite' ? [haltere()] : []

  const tmp = new Vector3()
  function local(s: Squelette, x: number, y: number, z: number) {
    return tmp.set(x, y, z).applyQuaternion(s.quat).add(s.bassin).clone()
  }
  function ellipsoide(o: Mesh, s: Squelette, pos: Vector3, ex: number, ey: number, ez: number) {
    o.position.copy(pos)
    o.quaternion.copy(s.quat)
    o.scale.set(ex, ey, ez)
  }

  function maj(s: Squelette) {
    const r = s.repere
    ellipsoide(bassin, s, local(s, 0, 0, 0), 0.11, 0.1, 0.17)
    ellipsoide(ventre, s, local(s, 0, 0.17, 0), 0.105, 0.15, 0.16)
    ellipsoide(thorax, s, local(s, 0, 0.37, 0), 0.12, 0.16, 0.2)
    placerSegment(cou, s.poitrine, s.tete, 0.045)
    tete.position.copy(s.tete)
    tete.scale.setScalar(0.1)

    // Muscles du buste, dans le repère du tronc (x devant, y haut, z droite)
    const cotes = [1, -1]
    cotes.forEach((c, i) => {
      ellipsoide(M.pectoraux[i], s, local(s, 0.095, 0.4, 0.085 * c), 0.04, 0.075, 0.085)
      ellipsoide(M.dorsaux[i], s, local(s, -0.07, 0.3, 0.14 * c), 0.05, 0.13, 0.05)
      ellipsoide(M.lombaires[i], s, local(s, -0.09, 0.12, 0.045 * c), 0.035, 0.09, 0.04)
      ellipsoide(M.obliques[i], s, local(s, 0.03, 0.17, 0.14 * c), 0.07, 0.1, 0.035)
      ellipsoide(M.fessiers[i], s, local(s, -0.085, -0.04, 0.075 * c), 0.05, 0.075, 0.075)
      ellipsoide(M.flechisseurs[i], s, local(s, 0.075, -0.03, 0.085 * c), 0.035, 0.06, 0.04)
    })
    ellipsoide(M.hautDuDos[0], s, local(s, -0.1, 0.4, 0), 0.04, 0.11, 0.12)
    ellipsoide(M.abdos[0], s, local(s, 0.085, 0.16, 0), 0.035, 0.13, 0.08)

    s.bras.forEach((b, i) => {
      const g = segBras[i]
      placerSegment(g.haut, b.racine, b.milieu, 0.043)
      placerSegment(g.bas, b.milieu, b.bout, 0.035)
      g.epaule.position.copy(b.racine); g.epaule.scale.setScalar(0.055)
      g.coude.position.copy(b.milieu); g.coude.scale.setScalar(0.042)
      g.main.position.copy(b.bout); g.main.scale.setScalar(0.038)
      M.epaulesAvant[i].position.copy(b.racine).addScaledVector(r.devant, 0.03)
      M.epaulesAvant[i].scale.setScalar(0.05)
      M.epaulesMilieu[i].position.copy(b.racine).addScaledVector(r.cote, 0.035 * (i === 0 ? 1 : -1))
      M.epaulesMilieu[i].scale.setScalar(0.048)
      M.epaulesArriere[i].position.copy(b.racine).addScaledVector(r.devant, -0.03)
      M.epaulesArriere[i].scale.setScalar(0.05)
      const pli = cotePli(b, r.devant)
      placerMuscle(M.biceps[i], b.racine, b.milieu, pli, 0.02, 0.036)
      placerMuscle(M.triceps[i], b.racine, b.milieu, pli, -0.02, 0.038)
      placerMuscle(M.avantBras[i], b.milieu, b.bout, pli, 0.005, 0.037, 0.7)
    })

    s.jambes.forEach((j, i) => {
      const g = segJambes[i]
      placerSegment(g.haut, j.racine, j.milieu, 0.06)
      placerSegment(g.bas, j.milieu, j.bout, 0.045)
      g.genou.position.copy(j.milieu); g.genou.scale.setScalar(0.052)
      g.cheville.position.copy(j.bout); g.cheville.scale.setScalar(0.042)
      const talon = j.bout.clone().addScaledVector(s.orteils[i], -0.04)
      const bout = j.bout.clone().addScaledVector(s.orteils[i], OS_PIED)
      placerSegment(g.pied, talon, bout, 0.038)
      // la cuisse se plie vers l'arrière : l'avant de la cuisse est à l'opposé du pli
      const pli = cotePli(j, r.devant.clone().negate())
      placerMuscle(M.ischios[i], j.racine, j.milieu, pli, 0.03, 0.052)
      placerMuscle(M.quadriceps[i], j.racine, j.milieu, pli, -0.03, 0.055)
      const os = j.bout.clone().sub(j.milieu).normalize()
      const arriereJambe = pli.clone().addScaledVector(os, -pli.dot(os))
      placerMuscle(M.mollets[i], j.milieu, j.bout, arriereJambe.lengthSq() > 1e-6 ? arriereJambe.normalize() : pli, 0.02, 0.045, 0.6)
    })

    // Haltères
    if (anim.halteres === 'goblet' && halteres[0]) {
      const centre = s.bras[0].bout.clone().add(s.bras[1].bout).multiplyScalar(0.5).addScaledVector(r.devant, 0.03)
      halteres[0].position.copy(centre)
      halteres[0].quaternion.copy(s.quat)
    } else if (anim.halteres === 'mains' || anim.halteres === 'droite') {
      halteres.forEach((h, i) => {
        const b = s.bras[i]
        h.position.copy(b.bout)
        const avantBras = b.bout.clone().sub(b.milieu).normalize()
        // axe de la poignée perpendiculaire à l'avant-bras
        const ref = anim.prise === 'neutre' ? r.devant.clone() : anim.prise === 'tronc' ? r.haut.clone() : r.cote.clone()
        const axe = ref.addScaledVector(avantBras, -ref.dot(avantBras))
        if (axe.lengthSq() < 1e-6) axe.copy(r.cote)
        h.quaternion.copy(new Quaternion().setFromUnitVectors(HAUT, axe.normalize()))
      })
    }

    for (const [id, m] of matsMuscles) couleurEffort(s.effort[id] ?? 0, m.color)
  }

  return { groupe, maj, muscles: [...matsMuscles.keys()] }
}

const OS_PIED = 0.17
