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

export interface Pose {
  /** centre du bassin */
  bassin: V3
  /** orientation du buste en degrés : incl 0 = debout, 90 = penché à plat face au sol, -90 = allongé sur le dos */
  tronc: { incl: number; rot?: number; lat?: number }
  /** inclinaison de la tête vers l'avant, en degrés */
  tete?: number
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
  /** comment les haltères sont tenus : un dans chaque main, un seul tenu à deux mains, ou un seul dans la main droite */
  halteres?: 'aucun' | 'mains' | 'goblet' | 'droite'
  /**
   * axe des haltères tenus en main : « lateral » (paumes vers l'avant ou vers les pieds), « neutre » (paumes face à face,
   * personne debout) ou « tronc » (poignée dans l'axe du buste : paumes face à face allongé ou penché)
   */
  prise?: 'lateral' | 'neutre' | 'tronc'
  tapis?: boolean
  /** mur vertical : perpendiculaire à l'axe x (devant ou derrière) ou à l'axe z (sur le côté), à cette position */
  mur?: { axe: 'x' | 'z'; position: number }
}
