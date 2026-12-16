import {
  Box3, DirectionalLight, GridHelper, HemisphereLight, PerspectiveCamera, Scene, Vector3, WebGLRenderer,
} from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { creerLecteur, type Squelette } from './squelette'
import { creerMannequin } from './mannequin'
import type { Animation } from './types'

export type Vue = 'iso' | 'profil' | 'face' | 'dessus'

export interface Lecture {
  setVitesse(v: number): void
  setLecture(enCours: boolean): void
  setVue(v: Vue): void
  /** aller directement à l'instant t (secondes), pour les vérifications */
  allerA(t: number): void
  detruire(): void
}

export interface Rappels {
  /** appelé à chaque image avec la phase en cours et l'effort de chaque muscle */
  surImage(phase: number, effort: Record<string, number>): void
}

/** Le mannequin est-il allongé sur le dos au départ ? (la vue « face » devient « côté pieds ») */
export function estAllongeSurLeDos(anim: Animation): boolean {
  const premiere = anim.poses[anim.phases[0].de]
  return premiere.tronc.incl < -45
}

function boite(anim: Animation): Box3 {
  const lecteur = creerLecteur(anim)
  const b = new Box3()
  const ajouter = (s: Squelette) => {
    for (const p of [s.bassin, s.poitrine, s.tete]) b.expandByPoint(p)
    for (const m of [...s.bras, ...s.jambes]) for (const p of [m.racine, m.milieu, m.bout]) b.expandByPoint(p)
  }
  Object.values(lecteur.poses).forEach(ajouter)
  b.expandByPoint(new Vector3(b.min.x, 0, b.min.z))
  return b
}

export function demarrerScene(conteneur: HTMLElement, anim: Animation, rappels: Rappels): Lecture {
  const largeur = () => conteneur.clientWidth || 600
  const hauteur = () => conteneur.clientHeight || 360

  const scene = new Scene()
  const camera = new PerspectiveCamera(35, largeur() / hauteur(), 0.05, 60)
  const rendu = new WebGLRenderer({ antialias: true, alpha: true })
  rendu.setClearColor(0x000000, 0)
  rendu.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  rendu.setSize(largeur(), hauteur())
  conteneur.appendChild(rendu.domElement)

  scene.add(new HemisphereLight(0xffffff, 0x777777, 2.6))
  const soleil = new DirectionalLight(0xffffff, 1.6)
  soleil.position.set(2, 4, 3)
  scene.add(soleil)
  const grille = new GridHelper(4, 16, 0x888888, 0x888888)
  ;(grille.material as { opacity: number; transparent: boolean }).opacity = 0.25
  ;(grille.material as { opacity: number; transparent: boolean }).transparent = true
  scene.add(grille)

  // Cadrage : on centre sur l'ensemble des positions du mouvement
  const b = boite(anim)
  const centre = b.getCenter(new Vector3())

  const mannequin = creerMannequin(anim, centre.x)
  scene.add(mannequin.groupe)
  const lecteur = creerLecteur(anim)
  const rayon = Math.max(0.6, b.getSize(new Vector3()).length() / 2)
  const dist = rayon / Math.sin((camera.fov * Math.PI) / 360) * 1.05
  const vues: Record<Vue, Vector3> = {
    iso: new Vector3(0.62, 0.45, 0.65).normalize(),
    profil: new Vector3(0, 0.12, 1).normalize(),
    face: new Vector3(1, 0.15, 0).normalize(),
    dessus: new Vector3(0.001, 1, 0.001).normalize(),
  }
  const positionVue = (v: Vue) => centre.clone().addScaledVector(vues[v], dist)
  camera.position.copy(positionVue('iso'))
  camera.lookAt(centre)

  const controles = new OrbitControls(camera, rendu.domElement)
  controles.target.copy(centre)
  controles.enableDamping = true
  controles.enablePan = false
  controles.minDistance = dist * 0.4
  controles.maxDistance = dist * 2.5
  controles.update()

  let vitesse = 1
  let enCours = true
  let t = 0
  let dernier = performance.now()
  let objectif: Vector3 | null = null
  let image = 0

  function boucle(maintenant: number) {
    const dt = Math.min(0.1, (maintenant - dernier) / 1000)
    dernier = maintenant
    if (enCours) t += dt * vitesse
    const { squelette, phase } = lecteur.etat(t)
    mannequin.maj(squelette)
    rappels.surImage(phase, squelette.effort)
    if (objectif) {
      camera.position.lerp(objectif, Math.min(1, Math.max(dt, 0.02) * 6))
      if (camera.position.distanceTo(objectif) < 0.01) objectif = null
    }
    controles.update()
    rendu.render(scene, camera)
    image = requestAnimationFrame(boucle)
  }
  image = requestAnimationFrame(boucle)

  const surRedim = new ResizeObserver(() => {
    rendu.setSize(largeur(), hauteur())
    camera.aspect = largeur() / hauteur()
    camera.updateProjectionMatrix()
  })
  surRedim.observe(conteneur)

  return {
    setVitesse: (v) => (vitesse = v),
    setLecture: (e) => (enCours = e),
    setVue: (v) => (objectif = positionVue(v)),
    allerA: (nouveau) => (t = nouveau),
    detruire() {
      cancelAnimationFrame(image)
      surRedim.disconnect()
      controles.dispose()
      rendu.dispose()
      rendu.domElement.remove()
    },
  }
}
