import {
  CanvasTexture, CircleGeometry, DirectionalLight, HemisphereLight, Mesh, MeshStandardMaterial, PCFShadowMap, PerspectiveCamera, Scene,
  Vector3, WebGLRenderer,
} from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { chargerCorps } from './corps'
import type { ZoneDanger } from './danger'
import { Decor, HAUTEUR_BANC, PROFONDEUR_TABLE, Mannequin } from './mannequin'
import { creerClip, type Clip } from './squelette'
import type { Animation } from './types'

export type Vue = 'iso' | 'profil' | 'face' | 'dessus'

export interface Rappels {
  /** nouvelle phase du mouvement */
  surPhase?(phase: number): void
  /** environ 15 fois par seconde : effort de chaque muscle */
  surEffort?(effortDe: (muscle: string) => number): void
  /** première image affichée */
  surPret?(): void
}

const VUES: Record<Vue, Vector3> = {
  iso: new Vector3(0.62, 0.42, 0.72).normalize(),
  profil: new Vector3(0, 0.1, 1).normalize(),
  face: new Vector3(1, 0.14, 0).normalize(),
  dessus: new Vector3(0.001, 1, 0.001).normalize(),
}

/** Le mannequin est-il allongé sur le dos au départ ? (la vue « face » devient « côté pieds ») */
export function estAllongeSurLeDos(anim: Animation): boolean {
  return anim.poses[anim.phases[0].de].tronc.incl < -45
}

// Les mouvements déjà calculés sont gardés : revenir sur un exercice est immédiat.
const clips = new Map<Animation, Clip>()
function clipDe(anim: Animation): Clip {
  let c = clips.get(anim)
  if (c) clips.delete(anim)
  else c = creerClip(anim)
  clips.set(anim, c)
  if (clips.size > 16) clips.delete(clips.keys().next().value!)
  return c
}

/**
 * Un seul moteur 3D pour toute l'appli : le démarrer est la partie lente (une fois, en arrière-plan),
 * changer d'exercice ne fait que changer de mouvement.
 */
export class Moteur {
  private readonly rendu: WebGLRenderer
  private readonly scene = new Scene()
  private readonly camera = new PerspectiveCamera(32, 1, 0.05, 40)
  private readonly controles: OrbitControls
  private readonly soleil = new DirectionalLight(0xffffff, 2.4)
  private readonly sol: Mesh
  private readonly mannequin: Mannequin
  private readonly surveilleTaille: ResizeObserver
  private readonly surveilleVisible: IntersectionObserver

  private conteneur: HTMLElement | null = null
  private anim: Animation | null = null
  private clip: Clip | null = null
  private decor: Decor | null = null
  private rappels: Rappels = {}
  private vue: Vue = 'iso'
  private vitesse = 1
  private enCours = true
  private visible = true
  private t = 0
  private dernier = 0
  private image = 0
  private phase = -1
  private dernierEffort = 0
  private objectif: Vector3 | null = null
  private aDessiner = true
  private premiere = true
  private readonly centre = new Vector3()
  /** boîte qui contient tout le mouvement, haltères et banc compris */
  private readonly min = new Vector3()
  private readonly max = new Vector3()
  // qualité ajustée à l'appareil
  private densite = Math.min(window.devicePixelRatio || 1, 2)
  private mesures: number[] = []

  constructor(geometrie: import('three').BufferGeometry) {
    this.rendu = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
    this.rendu.setClearColor(0x000000, 0)
    this.rendu.setPixelRatio(this.densite)
    this.rendu.shadowMap.enabled = true
    this.rendu.shadowMap.type = PCFShadowMap
    this.rendu.domElement.className = 'toile3d'

    this.scene.add(new HemisphereLight(0xffffff, 0x59606c, 1.9))
    this.soleil.castShadow = true
    this.soleil.shadow.mapSize.set(1024, 1024)
    this.soleil.shadow.radius = 4
    this.soleil.shadow.bias = -0.0006
    this.soleil.shadow.normalBias = 0.02
    const o = this.soleil.shadow.camera
    o.left = o.bottom = -1.6
    o.right = o.top = 1.6
    o.near = 0.5
    o.far = 8
    this.scene.add(this.soleil, this.soleil.target)
    const contre = new DirectionalLight(0x9fc4ff, 0.9)
    contre.position.set(-3, 2, -3)
    this.scene.add(contre)

    this.sol = creerSol()
    this.scene.add(this.sol)
    this.mannequin = new Mannequin(geometrie)
    this.scene.add(this.mannequin.objet)

    this.controles = new OrbitControls(this.camera, this.rendu.domElement)
    this.controles.enableDamping = true
    this.controles.enablePan = false
    this.controles.addEventListener('change', () => (this.aDessiner = true))
    this.controles.addEventListener('start', () => (this.objectif = null))

    this.surveilleTaille = new ResizeObserver(() => this.redimensionner())
    this.surveilleVisible = new IntersectionObserver(([e]) => {
      this.visible = e.isIntersecting
      this.relancer()
    })
    // le téléphone peut libérer la carte graphique en arrière-plan : on redessine à son retour
    this.rendu.domElement.addEventListener('webglcontextrestored', () => (this.aDessiner = true))
    document.addEventListener('visibilitychange', () => this.relancer())
  }

  /** Prépare la carte graphique avec un premier dessin invisible. */
  prechauffer(anim: Animation) {
    if (this.conteneur) return // déjà en service
    this.charger(anim)
    this.rendu.setSize(32, 32, false)
    this.mannequin.appliquer(this.clip!, 0)
    this.rendu.render(this.scene, this.camera)
  }

  private charger(anim: Animation) {
    this.anim = anim
    this.clip = clipDe(anim)
    this.decor?.detruire()
    const { min, max } = this.clip
    const h = anim.halteres && anim.halteres !== 'aucun' ? 0.06 : 0
    this.min.set(min[0] - 0.12, 0, min[2] - 0.1)
    this.max.set(max[0] + 0.12, max[1] + 0.13 + h, max[2] + 0.1)
    if (anim.banc) {
      const a = ((anim.banc.angle ?? 0) * Math.PI) / 180
      for (const l of [-0.02 - 0.78 * Math.cos(((anim.banc.dossier ?? 0) * Math.PI) / 180), 0.35]) {
        const p = new Vector3(anim.banc.x + l * Math.cos(a), HAUTEUR_BANC, (anim.banc.z ?? 0) - l * Math.sin(a))
        this.min.min(p.clone().setY(0))
        this.max.max(p)
      }
    }
    if (anim.appui) this.max.x = Math.max(this.max.x, anim.appui.x + PROFONDEUR_TABLE)
    this.centre.copy(this.min).add(this.max).multiplyScalar(0.5)
    this.decor = new Decor(anim, this.centre.x)
    this.scene.add(this.decor.groupe)
    this.sol.position.set(this.centre.x, 0, this.centre.z)
    this.soleil.position.set(this.centre.x + 1.4, 3.6, this.centre.z + 1.7)
    this.soleil.target.position.set(this.centre.x, 0.4, this.centre.z)
    this.t = 0
    this.phase = -1
  }

  /** Affiche un exercice dans un élément de la page. */
  afficher(conteneur: HTMLElement, anim: Animation, rappels: Rappels) {
    this.quitter()
    this.conteneur = conteneur
    this.rappels = rappels
    this.enCours = true
    this.vitesse = 1
    this.vue = 'iso'
    this.premiere = true
    this.mannequin.danger.choisir([])
    if (this.anim !== anim) this.charger(anim)
    this.t = 0
    this.phase = -1
    conteneur.appendChild(this.rendu.domElement)
    this.redimensionner()
    this.placerCamera(true)
    this.surveilleTaille.observe(conteneur)
    this.surveilleVisible.observe(conteneur)
    this.visible = true
    this.relancer()
  }

  /**
   * Remplace le mouvement affiché par une variante du même exercice (le bon geste ou une erreur), au même moment,
   * avec les zones en danger en rouge.
   */
  remplacer(anim: Animation, zones: ZoneDanger[], vue: Vue) {
    if (!this.clip) return
    const part = (this.t % this.clip.duree) / this.clip.duree
    this.mannequin.danger.choisir(zones)
    if (this.anim !== anim) {
      this.charger(anim)
      this.t = part * this.clip.duree
    }
    this.setVue(vue)
  }

  /** Retire le moteur de la page (il reste prêt pour l'exercice suivant). */
  quitter(conteneur?: HTMLElement) {
    if (conteneur && conteneur !== this.conteneur) return
    if (!this.conteneur) return
    cancelAnimationFrame(this.image)
    this.image = 0
    this.surveilleTaille.disconnect()
    this.surveilleVisible.disconnect()
    this.rendu.domElement.remove()
    this.conteneur = null
    this.rappels = {}
  }

  setVitesse(v: number) { this.vitesse = v }
  setLecture(enCours: boolean) { this.enCours = enCours; this.aDessiner = true }
  setVue(v: Vue) { this.vue = v; this.placerCamera(false) }
  /** aller directement à l'instant t (secondes), pour les vérifications et les vignettes */
  allerA(t: number) { this.t = t; this.aDessiner = true }

  /** Image fixe d'un exercice (outils : vignettes et contrôle des mouvements). */
  capturer(anim: Animation, t: number, vue: Vue, largeur: number, hauteur: number, serre = false, zones: ZoneDanger[] = []): HTMLCanvasElement {
    this.quitter()
    if (this.anim !== anim) this.charger(anim)
    this.mannequin.danger.choisir(zones)
    this.mannequin.battement.value = 0.4
    this.rendu.setPixelRatio(1)
    this.rendu.setSize(largeur, hauteur, false)
    this.camera.aspect = largeur / hauteur
    this.camera.updateProjectionMatrix()
    this.mannequin.appliquer(this.clip!, t)
    if (serre) {
      // cadrage sur cette position seulement, pas sur tout le mouvement
      const os = this.mannequin.os
      this.min.set(9, 0, 9)
      this.max.set(-9, 0, -9)
      const p = new Vector3()
      for (let k = 0; k < os.length; k += 7) {
        p.set(os[k], os[k + 1], os[k + 2])
        this.min.min(p)
        this.max.max(p)
      }
      this.min.sub(p.set(0.12, 0, 0.12)).setY(0)
      this.max.add(p.set(0.12, 0.14, 0.12))
      this.centre.copy(this.min).add(this.max).multiplyScalar(0.5)
      this.anim = null // l'exercice suivant recalculera son cadre
    }
    const dir = VUES[vue]
    this.camera.position.copy(this.centre).addScaledVector(dir, this.distance(dir))
    this.camera.lookAt(this.centre)
    this.decor!.appliquer(this.mannequin.os)
    this.rendu.render(this.scene, this.camera)
    return this.rendu.domElement
  }

  /** Distance qui fait tenir tout le mouvement dans l'image, pour une direction de vue. */
  private distance(direction: Vector3): number {
    const droite = new Vector3().crossVectors(new Vector3(0, 1, 0), direction).normalize()
    const vertical = new Vector3().crossVectors(direction, droite)
    const ty = Math.tan((this.camera.fov * Math.PI) / 360)
    const tx = ty * this.camera.aspect
    let d = 1.2
    const p = new Vector3()
    for (let i = 0; i < 8; i++) {
      p.set(i & 1 ? this.max.x : this.min.x, i & 2 ? this.max.y : this.min.y, i & 4 ? this.max.z : this.min.z).sub(this.centre)
      const avance = p.dot(direction)
      d = Math.max(d, avance + Math.abs(p.dot(droite)) / tx, avance + Math.abs(p.dot(vertical)) / ty)
    }
    return d * 1.03
  }

  private placerCamera(immediat: boolean) {
    const dir = VUES[this.vue]
    const d = this.distance(dir)
    const but = this.centre.clone().addScaledVector(dir, d)
    this.controles.target.copy(this.centre)
    this.controles.minDistance = d * 0.35
    this.controles.maxDistance = d * 2
    if (immediat) {
      this.objectif = null
      this.camera.position.copy(but)
      this.controles.update()
    } else this.objectif = but
    this.aDessiner = true
    this.relancer()
  }

  private redimensionner() {
    if (!this.conteneur) return
    const l = this.conteneur.clientWidth || 600
    const h = this.conteneur.clientHeight || 360
    this.rendu.setPixelRatio(this.densite)
    this.rendu.setSize(l, h, false)
    this.camera.aspect = l / h
    this.camera.updateProjectionMatrix()
    this.aDessiner = true
  }

  private relancer() {
    if (this.image || !this.conteneur || !this.visible || document.hidden) return
    this.dernier = performance.now()
    this.mesures = []
    this.image = requestAnimationFrame(this.boucle)
  }

  private readonly boucle = (maintenant: number) => {
    this.image = 0
    if (!this.conteneur || !this.visible || document.hidden) return
    const ecart = maintenant - this.dernier
    const dt = Math.min(0.1, Math.max(0, ecart / 1000))
    this.dernier = maintenant
    if (this.enCours) this.t += dt * this.vitesse
    if (this.objectif) {
      this.camera.position.lerp(this.objectif, 1 - Math.exp(-dt * 9))
      if (this.camera.position.distanceTo(this.objectif) < 0.004) this.objectif = null
      this.aDessiner = true
    }
    this.controles.update()
    // en pause et caméra immobile : on ne redessine pas, la batterie est économisée
    if (this.enCours || this.aDessiner) {
      this.dessiner(maintenant)
      if (this.enCours) this.ajusterQualite(ecart)
    }
    this.image = requestAnimationFrame(this.boucle)
  }

  private dessiner(maintenant: number) {
    this.aDessiner = false
    const clip = this.clip!
    const i = this.mannequin.appliquer(clip, this.t)
    this.mannequin.battement.value = 0.5 + 0.5 * Math.sin(maintenant / 260)
    this.decor!.appliquer(this.mannequin.os)
    this.rendu.render(this.scene, this.camera)
    if (clip.phase[i] !== this.phase) {
      this.phase = clip.phase[i]
      this.rappels.surPhase?.(this.phase)
    }
    if (maintenant - this.dernierEffort > 66 || !this.enCours) {
      this.dernierEffort = maintenant
      this.rappels.surEffort?.((m) => this.mannequin.effortDe(m))
    }
    if (this.premiere) {
      this.premiere = false
      this.rappels.surPret?.()
    }
  }

  /** Si l'appareil peine, on réduit la finesse de l'image puis les ombres plutôt que la fluidité. */
  private ajusterQualite(ecart: number) {
    this.mesures.push(ecart)
    if (this.mesures.length < 45) return
    const mediane = [...this.mesures].sort((a, b) => a - b)[22]
    this.mesures = []
    if (mediane < 24) return
    if (this.densite > 1) {
      this.densite = Math.max(1, this.densite - 0.5)
      this.redimensionner()
    } else if (this.soleil.castShadow) this.soleil.castShadow = false
  }
}

function creerSol(): Mesh {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const x = c.getContext('2d')!
  const g = x.createRadialGradient(128, 128, 10, 128, 128, 128)
  g.addColorStop(0, 'rgba(52,86,164,0.95)')
  g.addColorStop(0.55, 'rgba(42,76,154,0.7)')
  g.addColorStop(1, 'rgba(24,60,140,0)')
  x.fillStyle = g
  x.fillRect(0, 0, 256, 256)
  const t = new CanvasTexture(c)
  t.colorSpace = 'srgb'
  const sol = new Mesh(new CircleGeometry(2.3, 48).rotateX(-Math.PI / 2), new MeshStandardMaterial({ map: t, transparent: true, roughness: 1 }))
  sol.receiveShadow = true
  return sol
}

export function webglDisponible(): boolean {
  try {
    const c = document.createElement('canvas')
    return !!c.getContext('webgl2')
  } catch {
    return false
  }
}

let moteur: Promise<Moteur> | null = null
/** Le moteur partagé, créé une seule fois. */
export function obtenirMoteur(): Promise<Moteur> {
  moteur ??= chargerCorps().then((g) => new Moteur(g)).catch((e) => {
    moteur = null
    throw e
  })
  return moteur
}
