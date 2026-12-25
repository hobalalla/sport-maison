/**
 * Format d'animation, indépendant de la source (créée à la main aujourd'hui,
 * issue d'une vraie capture plus tard).
 *
 * Repère : le sol est à y = 0 (mètres). Debout, la personne regarde vers +x ;
 * son côté droit est vers +z. Allongée sur le dos, ses pieds sont vers +x ;
 * à plat ventre (pompes, planche), sa tête est vers +x.
 */
export type V3 = [number, number, number]

/** Une position dans le monde, ou relative au haut du buste (x devant, y vers la tête, z vers la droite). */
export type Cible = V3 | { tronc: V3 }

/**
 * Orientation de la main.
 * - dedans / dehors / devant / haut : le pouce pointe vers l'intérieur, l'extérieur, l'avant du buste ou la tête ;
 * - neutre / supination / pronation : par rapport au pli du coude (marteau, paume vers le biceps, paume opposée) ;
 * - sol / mur : paume à plat sur un appui ; coupe : les deux mains portent un haltère vertical, plateau : il pend sous les paumes ;
 * - poing : poing fermé ; libre : main détendue.
 */
export type Prise =
  | 'dedans' | 'dehors' | 'devant' | 'haut' | 'neutre' | 'supination' | 'pronation' | 'sol' | 'mur' | 'coupe' | 'plateau' | 'poing' | 'libre'

export interface Pose {
  /** centre du bassin */
  bassin: V3
  /** orientation du buste en degrés : incl 0 = debout, 90 = penché à plat face au sol, -90 = allongé sur le dos */
  tronc: { incl: number; rot?: number; lat?: number }
  /** courbure du dos en degrés : positif = dos rond, négatif = dos creusé (le bassin et les épaules pivotent chacun de la moitié) */
  dos?: number
  /** rotation des épaules par rapport au bassin, en degrés (positif = vers la gauche) */
  torsion?: number
  /** inclinaison de la tête vers l'avant, en degrés */
  tete?: number
  /** rotation de la tête sur le côté, en degrés (positif = vers la gauche) */
  regard?: number
  /** épaules avancées et haussées, en mètres (ex. [0, 0.05] = haussement d'épaules) */
  epaules?: [number, number]
  mainD: Cible
  mainG?: Cible
  piedD: Cible
  piedG?: Cible
  /** position imposée du coude ou du genou (sinon calculée) */
  coudeD?: Cible
  coudeG?: Cible
  genouD?: Cible
  genouG?: Cible
  /** direction vers laquelle pointe le coude / le genou (côté droit ; miroir pour le gauche sauf si précisé) */
  poleCoude?: V3
  poleCoudeG?: V3
  poleGenou?: V3
  poleGenouG?: V3
  /** direction des orteils (côté droit ; miroir pour le gauche sauf si précisé) */
  orteils?: V3
  orteilsG?: V3
  /** orientation des mains dans cette position (sinon celle de l'animation, ou automatique) */
  priseD?: Prise
  priseG?: Prise
  /** pliage des poignets en degrés : positif = la paume se rapproche de l'avant-bras */
  poignet?: number
  /** intensité de chaque muscle dans cette position, de 0 à 1 */
  effort: Record<string, number>
}

export interface Phase {
  de: string
  a: string
  /** secondes, à vitesse 1x */
  duree: number
  /** descente, bas, poussée, haut, tenue… */
  nom: string
  legende: string
  /** multiplicateur d'effort pendant la phase (ex. 0,6 en descente, 1 en poussée) */
  intensite?: number
}

export interface Animation {
  poses: Record<string, Pose>
  /** les phases s'enchaînent en boucle : chaque phase part de la pose où finit la précédente */
  phases: Phase[]
  /** consignes regroupées pour la lecture suivie, quand les phases sont trop nombreuses ; chaque phase est dans une seule ligne */
  consignes?: { texte: string; phases: number[] }[]
  /**
   * comment les haltères sont tenus : un dans chaque main, un seul vertical devant soi à deux mains (goblet),
   * un seul qui pend sous les deux mains, un seul dans la main droite, un seul en travers du bassin (traverse),
   * ou un seul coincé entre les pieds
   */
  halteres?: 'aucun' | 'mains' | 'goblet' | 'suspendu' | 'droite' | 'traverse' | 'pieds'
  /** orientation des mains pendant tout l'exercice */
  prise?: Prise
  tapis?: boolean
  /** mur vertical : perpendiculaire à l'axe x (devant ou derrière) ou à l'axe z (sur le côté), à cette position */
  mur?: { axe: 'x' | 'z'; position: number }
  /** table : bord du plateau du côté de la personne (x) et hauteur du dessus */
  appui?: { x: number; hauteur: number }
  /**
   * banc de musculation : centre de l'assise (x, z), orientation (degrés, 0 = dans l'axe x) et inclinaison du dossier
   * (0 = plat). Le dossier est du côté des x négatifs du banc.
   */
  banc?: { x: number; z?: number; angle?: number; dossier?: number }
}
