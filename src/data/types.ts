export const CATEGORIES = ['Muscu', 'Cardio', 'Gainage', 'Mobilité', 'Corps entier'] as const
/** Technique du mouvement : ce qu'il faut savoir faire, pas la fatigue. Ne change jamais (l'effort, lui, est personnel). */
export const TECHNIQUES = ['Simple', 'À apprendre', 'Technique'] as const
export const ZONES = { haut: 'Haut du corps', bas: 'Bas du corps', tronc: 'Tronc' } as const

/** Poids des haltères, du plus lourd au plus léger : l'ordre dans lequel une séance les utilise. */
export const CHARGES = ['lourd', 'moyen', 'leger'] as const
export type Charge = (typeof CHARGES)[number]

export type Categorie = (typeof CATEGORIES)[number]
export type Technique = (typeof TECHNIQUES)[number]
export type Zone = keyof typeof ZONES

export interface Materiel {
  id: string
  nom: string
  /** proposé dans « Mon matériel » en V1 */
  disponibleV1: boolean
  /** mur, chaise : toujours considérés comme disponibles */
  toujoursDisponible: boolean
  /** matériel qu'il peut remplacer (un banc inclinable sert aussi de banc plat) */
  remplace?: string[]
}

export interface Muscle {
  id: string
  nom: string
  zone: Zone
}

/** Variante : soit un exercice du catalogue, soit une simple consigne écrite. */
export type Variante = { id: string } | { texte: string }

export interface Exercice {
  id: string
  nom: string
  categorie: Categorie
  technique: Technique
  /** demande déjà de la force (au poids du corps, on ne peut pas l'alléger) : proposé quand la version plus facile est acquise */
  exigeant?: boolean
  musclesPrincipaux: string[]
  musclesSecondaires: string[]
  /** matériel obligatoire (vide si aucun) */
  materiel: string[]
  /** matériel possible mais pas obligatoire (ex. fentes « aucun ou haltères ») */
  materielOptionnel: string[]
  /** poids conseillé, pour les exercices qui exigent des haltères */
  charge?: Charge
  /** angle du dossier en degrés, pour les exercices sur banc incliné */
  dossier?: number
  /** version au sol ou debout d'un exercice qui se fait aussi sur banc */
  adapte?: boolean
  plusFacile: Variante | null
  plusDur: Variante | null
  mode: 'repetitions' | 'duree'
  impact: boolean
  /** le point le plus important, en quelques mots : affiché pendant l'effort */
  essentiel: string
  /** position de départ */
  depart: string
  /** exécution pas à pas */
  execution: string[]
  respiration: string
  /** erreurs à éviter (celles montrées en 3D : fautes.json) */
  erreurs: string[]
  dosageDebutant: Dosage
  /** textes relus par l'utilisateur et son ami coach ? */
  statutTextes: Statut
  statutAnimation: Statut
}

export type Statut = 'à valider' | 'validée'

export interface Dosage {
  series: number
  /** pour le mode répétitions */
  repetitions?: number
  /** pour le mode durée */
  secondes?: number
  /** repos entre les séries, en secondes */
  repos: number
  /** à faire de chaque côté */
  parCote?: boolean
  /** secondes par répétition, si le mouvement est plus lent que d'habitude */
  tempo?: number
}
