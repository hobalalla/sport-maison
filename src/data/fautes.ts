import type { Moment, TypeFaute } from '../engine3d/fautes'
import type { ZoneDanger } from '../engine3d/danger'
import table from './fautes.json'
import type { Exercice } from './types'

interface Modele {
  /** nom court, pour le bouton */
  court: string
  /** comment faire à la place */
  conseil: string
  /** ce qui souffre, coloré sur le mannequin */
  zones: ZoneDanger[]
  /** la vue où l'erreur se voit le mieux */
  vue: 'profil' | 'face' | 'iso'
}

/** Une explication par type d'erreur ; chaque exercice peut la préciser dans fautes.json (`conseil`). */
export const MODELES: Record<TypeFaute, Modele> = {
  'dos-rond': { court: 'Dos rond', conseil: 'Bombe la poitrine et garde le dos long, du bassin à la tête.', zones: ['lombaires'], vue: 'profil' },
  cambre: { court: 'Dos creusé', conseil: 'Serre le ventre et les fessiers pour garder le dos à plat.', zones: ['lombaires'], vue: 'profil' },
  lombaires: { court: 'Dos décollé', conseil: 'Plaque le bas du dos au sol. S\'il décolle, fais un mouvement plus petit.', zones: ['taille'], vue: 'profil' },
  'bassin-tombe': { court: 'Bassin bas', conseil: 'Serre les fessiers et le ventre : une ligne droite de la tête aux pieds.', zones: ['lombaires'], vue: 'profil' },
  'fesses-hautes': { court: 'Fesses hautes', conseil: 'Baisse le bassin jusqu\'à former une ligne droite des épaules aux pieds.', zones: ['hanches'], vue: 'profil' },
  genoux: { court: 'Genoux', conseil: 'Garde chaque genou dans l\'axe du pied, pousse-le un peu vers l\'extérieur.', zones: ['genoux'], vue: 'face' },
  'genou-devant': { court: 'Genou trop avancé', conseil: 'Écarte davantage les pieds : le tibia avant reste presque vertical.', zones: ['genoux'], vue: 'profil' },
  talons: { court: 'Talons levés', conseil: 'Garde le poids au milieu du pied, talons collés au sol. Descends moins bas si besoin.', zones: ['genoux', 'chevilles'], vue: 'profil' },
  'buste-plonge': { court: 'Buste penché', conseil: 'Redresse la poitrine et regarde loin devant toi.', zones: ['lombaires'], vue: 'profil' },
  elan: { court: 'Élan du buste', conseil: 'Le buste ne bouge pas. S\'il part en arrière, prends plus léger.', zones: ['lombaires'], vue: 'profil' },
  'releve-buste': { court: 'Buste qui remonte', conseil: 'Garde la même inclinaison du début à la fin : seuls les bras bougent.', zones: ['lombaires'], vue: 'profil' },
  'poitrine-decolle': { court: 'Poitrine décollée', conseil: 'Garde la poitrine collée au dossier. Si elle décolle, prends plus léger.', zones: ['lombaires'], vue: 'profil' },
  'epaules-hautes': { court: 'Épaules hautes', conseil: 'Baisse les épaules, loin des oreilles, avant chaque répétition.', zones: ['nuque'], vue: 'face' },
  'tete-basse': { court: 'Tête baissée', conseil: 'Garde la nuque longue, dans la ligne du dos, avec un poing d\'écart sous le menton.', zones: ['nuque'], vue: 'profil' },
  'tete-haute': { court: 'Tête en arrière', conseil: 'Garde la nuque dans la ligne du dos, sans lever le menton.', zones: ['nuque'], vue: 'profil' },
  court: { court: 'Trop court', conseil: 'Va jusqu\'au bout du mouvement, quitte à prendre plus léger ou à en faire moins.', zones: [], vue: 'profil' },
  'trop-ample': { court: 'Trop loin', conseil: 'Reste dans une amplitude confortable, sans forcer au bout.', zones: ['lombaires'], vue: 'profil' },
  'coudes-ouverts': { court: 'Coudes ouverts', conseil: 'Rapproche les coudes du corps, à mi-chemin entre collés et écartés.', zones: ['epaules'], vue: 'iso' },
  'coudes-avancent': { court: 'Coudes qui bougent', conseil: 'Le haut du bras reste immobile : seul l\'avant-bras bouge.', zones: ['epaules'], vue: 'profil' },
  'coude-tombe': { court: 'Coude bas', conseil: 'Garde le coude haut, collé au corps, à la hauteur du dos.', zones: ['epaules'], vue: 'profil' },
  'haltere-loin': { court: 'Haltère loin', conseil: 'Fais glisser l\'haltère le long du corps, tout près des jambes.', zones: ['lombaires'], vue: 'profil' },
  'haltere-avant': { court: 'Bras vers l\'avant', conseil: 'Garde les mains à la verticale des épaules.', zones: ['epaules'], vue: 'profil' },
  poignets: { court: 'Poignets cassés', conseil: 'Garde le poignet droit, dans la ligne de l\'avant-bras.', zones: ['poignets'], vue: 'profil' },
  vite: { court: 'Trop vite', conseil: 'Compte deux à trois secondes à la descente, sans à-coup.', zones: [], vue: 'iso' },
  squat: { court: 'Genoux trop pliés', conseil: 'Pousse les fesses loin en arrière, genoux à peine pliés.', zones: ['lombaires'], vue: 'profil' },
  'trop-loin': { court: 'Bras trop loin', conseil: 'Arrête les bras à la hauteur des épaules.', zones: ['epaules'], vue: 'face' },
  'coudes-plies': { court: 'Bras pliés', conseil: 'Garde le même angle de coude du début à la fin.', zones: ['coudes'], vue: 'iso' },
  'bassin-decolle': { court: 'Bassin décollé', conseil: 'Garde le bassin posé du début à la fin. S\'il décolle, prends plus léger.', zones: ['lombaires'], vue: 'profil' },
  'fesses-loin': { court: 'Fesses loin', conseil: 'Descends en frôlant le banc avec le dos.', zones: ['epaules'], vue: 'profil' },
  'jambes-raides': { court: 'Jambes raides', conseil: 'Atterris sur l\'avant du pied, genoux souples, sans bruit.', zones: ['genoux'], vue: 'profil' },
  tourne: { court: 'Corps qui tourne', conseil: 'Serre le ventre pour que le bassin et les épaules restent en place.', zones: ['taille'], vue: 'face' },
  'penche-cote': { court: 'Penché de côté', conseil: 'Grandis-toi : épaules et hanches restent à la même hauteur.', zones: ['taille'], vue: 'face' },
  'pieds-decollent': { court: 'Pieds décollés', conseil: 'Garde les pieds au sol et monte sans élan.', zones: ['hanches'], vue: 'profil' },
  'assise-haute': { court: 'Assise haute', conseil: 'Descends jusqu\'à avoir les cuisses à l\'horizontale, genoux à angle droit.', zones: [], vue: 'profil' },
  'garde-basse': { court: 'Garde basse', conseil: 'Ramène toujours la main près du menton.', zones: ['nuque'], vue: 'iso' },
}

interface Entree {
  /** numéro du texte dans les « points d'attention » de l'exercice */
  erreur?: number
  /** titre, si l'erreur n'y est pas écrite */
  titre?: string
  type: TypeFaute
  force?: number
  quand?: Moment
  conseil?: string
  zones?: ZoneDanger[]
  vue?: Modele['vue']
}

export interface Faute extends Modele {
  cle: string
  titre: string
  type: TypeFaute
  force?: number
  quand?: Moment
  /** numéro du point d'attention illustré */
  erreur?: number
}

/** Les erreurs montrées en 3D pour un exercice. */
export function fautesDe(ex: Exercice): Faute[] {
  const entrees = (table as unknown as Record<string, Entree[]>)[ex.id] ?? []
  return entrees.map((e, i) => ({
    ...MODELES[e.type], ...e, conseil: e.conseil ?? MODELES[e.type].conseil,
    titre: e.titre ?? ex.erreurs[e.erreur!], cle: `${ex.id}/${i}`,
  }))
}
