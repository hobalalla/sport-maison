// Le programme « Objectif pompes » : des paliers de plus en plus durs, chacun découpé en marches.
// Ordre établi d'après la part du poids du corps poussée : banc environ 48 %, genoux 49 %, pompe classique 64 %, pieds surélevés 70 à 74 %
// (Wurm et al., « Kinetic analysis of several variations of push-ups », ISBS). À relire avec le coach.

export interface Palier {
  exercice: string
  titre: string
  /** pour se situer au départ */
  repere: string
  /** le même, quand le palier d'avant n'est pas proposé faute de matériel */
  repereSans?: string
  /** [séries, répétitions] : une marche par ligne */
  marches: [number, number][]
  /** repos entre les séries, en secondes */
  repos: number
  /** exercice plus facile, pour l'échauffement */
  eveil?: string
  /** exercice plus facile, pour finir de travailler les mêmes muscles : [id, séries, répétitions] */
  volume?: [string, number, number]
  /** gainage : [id, séries, répétitions ou secondes] */
  gainage: [string, number, number]
  /** matériel nécessaire : sans lui, le palier n'est pas proposé */
  materiel?: string
}

export const PALIERS: Palier[] = [
  {
    exercice: 'pompes-mur', titre: 'Pompes au mur', repere: 'Je reprends en douceur',
    marches: [[3, 8], [3, 10], [3, 12], [3, 15]], repos: 60, gainage: ['planche-bras-tendus', 3, 15],
  },
  {
    exercice: 'pompes-table', titre: 'Mains sur une table', repere: 'Je fais 15 pompes au mur',
    marches: [[3, 6], [3, 8], [3, 10], [3, 12]], repos: 60, eveil: 'pompes-mur', volume: ['pompes-mur', 2, 12],
    gainage: ['planche-bras-tendus', 3, 20],
  },
  {
    exercice: 'pompes-inclinees-banc', titre: 'Mains sur le banc', repere: 'Je fais 12 pompes mains sur une table',
    marches: [[3, 6], [3, 8], [3, 10], [3, 12]], repos: 75, eveil: 'pompes-mur', volume: ['pompes-table', 2, 8],
    gainage: ['planche-bras-tendus', 3, 25], materiel: 'banc',
  },
  {
    exercice: 'pompes-genoux', titre: 'Pompes sur genoux', repere: 'Je fais 12 pompes mains sur un banc',
    repereSans: 'Je fais 12 pompes mains sur une table',
    marches: [[3, 5], [3, 7], [3, 9], [3, 12]], repos: 75, eveil: 'pompes-mur', volume: ['pompes-table', 2, 8],
    gainage: ['planche-bras-tendus', 3, 25],
  },
  {
    exercice: 'pompes-descente-lente', titre: 'Descente lente', repere: 'Je fais 12 pompes sur les genoux',
    marches: [[3, 3], [4, 3], [4, 4], [4, 5]], repos: 90, eveil: 'pompes-table', volume: ['pompes-genoux', 2, 8],
    gainage: ['planche-bras-tendus', 3, 30],
  },
  {
    exercice: 'pompes-classiques', titre: 'Premières vraies pompes', repere: 'Je fais 1 à 4 vraies pompes',
    marches: [[4, 1], [5, 2], [5, 3], [4, 4]], repos: 90, eveil: 'pompes-table', volume: ['pompes-descente-lente', 2, 3],
    gainage: ['planche-bras-tendus', 3, 30],
  },
  {
    exercice: 'pompes-classiques', titre: '10 pompes d\'affilée', repere: 'Je fais 5 vraies pompes ou plus',
    marches: [[3, 5], [3, 6], [3, 8], [3, 10]], repos: 90, eveil: 'pompes-table', volume: ['pompes-genoux', 2, 12],
    gainage: ['touches-epaules', 3, 12],
  },
  {
    exercice: 'pompes-serrees', titre: 'Pompes serrées', repere: 'Je fais 10 vraies pompes d\'affilée',
    marches: [[3, 4], [3, 6], [3, 8], [3, 10]], repos: 90, eveil: 'pompes-genoux', volume: ['pompes-classiques', 2, 8],
    gainage: ['touches-epaules', 3, 16],
  },
  {
    exercice: 'pompes-declinees-banc', titre: 'Pieds surélevés', repere: 'Je fais 10 pompes serrées',
    marches: [[3, 5], [3, 7], [3, 9], [3, 12]], repos: 90, eveil: 'pompes-genoux', volume: ['pompes-classiques', 2, 10],
    gainage: ['touches-epaules', 3, 20], materiel: 'banc',
  },
]

/** Palier où l'on sait faire 10 pompes d'affilée une fois terminé. */
export const PALIER_OBJECTIF = 6
