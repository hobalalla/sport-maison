import type { Muscle } from '../data/types'
import { lundiDe, plusJours, type Jour } from './dates'
import type { Parametres } from './generateur'
import type { EtatPompes } from './programmePompes'

// Le journal : une ligne par séance, faite avec l'appli, avec le programme pompes, ou ailleurs (déclarée à la main).

export const TYPES = {
  haut: 'Haut du corps',
  cardio: 'Cardio',
  bas: 'Bas du corps',
  marche: 'Marche à pied',
  mobilite: 'Mobilité',
  autre: 'Autre sport',
} as const
export type TypeSeance = keyof typeof TYPES
export const ORDRE_TYPES = Object.keys(TYPES) as TypeSeance[]

export interface Activite {
  id: string
  jour: Jour
  /** moment de l'enregistrement, pour ranger deux séances du même jour */
  ajout: number
  source: 'appli' | 'pompes' | 'declaree'
  /** une séance peut compter dans plusieurs types, mais une seule fois dans le total */
  types: TypeSeance[]
  minutes?: number
  /** marches montées à la machine d'escalier */
  marches?: number
  /** séance de l'appli : exercices faits, et combien il y en avait */
  exercices?: string[]
  prevus?: number
  /** programme pompes : ce qu'il faut pour revenir en arrière si on supprime la séance */
  pompes?: { date: string; avant: Omit<EtatPompes, 'journal'> }
}

export const trier = (j: Activite[]) => [...j].sort((a, b) => a.jour.localeCompare(b.jour) || a.ajout - b.ajout)

/** Une séance de l'appli compte toute seule si au moins la moitié des exercices est faite. */
export const compte = (faits: number, prevus: number) => faits > 0 && faits * 2 >= prevus

export function typesSeance(p: Pick<Parametres, 'envie' | 'zone'>): TypeSeance[] {
  if (p.envie === 'Mobilité') return ['mobilite']
  if (p.envie === 'Cardio') return ['cardio']
  const zone: TypeSeance[] = p.zone === 'Haut du corps' ? ['haut'] : p.zone === 'Bas du corps' ? ['bas'] : ['haut', 'bas']
  return ORDRE_TYPES.filter((t) => zone.includes(t) || (t === 'cardio' && p.envie === 'Mixte'))
}

/** Des marches sans autre précision, c'est du cardio. */
export const typesAvecMarches = (types: TypeSeance[], marches?: number): TypeSeance[] =>
  ORDRE_TYPES.filter((t) => types.includes(t) || (t === 'cardio' && !!marches))

const somme = (l: Activite[], de: (a: Activite) => number | undefined) => l.reduce((t, a) => t + (de(a) ?? 0), 0)
export const entre = (j: Activite[], debut: Jour, fin: Jour) => j.filter((a) => a.jour >= debut && a.jour <= fin)
export const marchesEntre = (j: Activite[], debut: Jour, fin: Jour) => somme(entre(j, debut, fin), (a) => a.marches)

export interface Semaine {
  lundi: Jour
  seances: Activite[]
  parType: Record<TypeSeance, number>
  minutes: number
  marches: number
}
export function semaine(j: Activite[], lundi: Jour): Semaine {
  const seances = trier(entre(j, lundi, plusJours(lundi, 6)))
  return {
    lundi,
    seances,
    parType: Object.fromEntries(ORDRE_TYPES.map((t) => [t, seances.filter((a) => a.types.includes(t)).length])) as Semaine['parType'],
    minutes: somme(seances, (a) => a.minutes),
    marches: somme(seances, (a) => a.marches),
  }
}
export const dernieresSemaines = (j: Activite[], aujourdhui: Jour, n = 8): Semaine[] =>
  Array.from({ length: n }, (_, i) => semaine(j, plusJours(lundiDe(aujourdhui), -7 * (n - 1 - i))))

// ---------- Ce qui a travaillé hier ou aujourd'hui ----------

/** À partir de là, les jambes ont vraiment travaillé. */
const BEAUCOUP_DE_MARCHES = 1000
const JAMBES_MARCHES = ['quadriceps', 'fessiers', 'mollets']

export interface Fatigue {
  haut: boolean
  bas: boolean
  /** les jambes viennent des marches, pas d'une séance du bas du corps */
  marches: boolean
  quand: 'hier' | 'aujourd\'hui' | 'hier et aujourd\'hui'
}
export function fatigue(j: Activite[], aujourdhui: Jour): Fatigue | null {
  const recentes = entre(j, plusJours(aujourdhui, -1), aujourdhui)
  const haut = recentes.filter((a) => a.types.includes('haut'))
  const bas = recentes.filter((a) => a.types.includes('bas'))
  const marches = marchesEntre(recentes, plusJours(aujourdhui, -1), aujourdhui) >= BEAUCOUP_DE_MARCHES ? recentes.filter((a) => a.marches) : []
  const causes = [...haut, ...bas, ...marches]
  if (causes.length === 0) return null
  return {
    haut: haut.length > 0,
    bas: bas.length + marches.length > 0,
    marches: bas.length === 0 && marches.length > 0,
    quand: causes.every((a) => a.jour === aujourdhui) ? 'aujourd\'hui' : causes.some((a) => a.jour === aujourdhui) ? 'hier et aujourd\'hui' : 'hier',
  }
}

/** Muscles à laisser un peu tranquilles dans une séance « corps entier ». Si tout a travaillé, on ne privilégie rien. */
export function aMenager(f: Fatigue | null, zone: Parametres['zone'], muscles: Muscle[]): string[] {
  if (!f || f.haut === f.bas || zone !== 'Corps entier') return []
  return f.marches ? JAMBES_MARCHES : muscles.filter((m) => m.zone === (f.haut ? 'haut' : 'bas')).map((m) => m.id)
}

/** Une proposition pour varier, seulement si le choix actuel refait travailler la même chose. Jamais un reproche. */
export function conseil(f: Fatigue | null, p: Pick<Parametres, 'zone' | 'envie'>): { texte: string; reglage: Partial<Parametres>; bouton: string } | null {
  if (!f || p.envie === 'Mobilité') return null
  const quand = f.quand
  if (f.haut && f.bas) return { texte: `Le haut et le bas ont travaillé ${quand}.`, reglage: { envie: 'Mobilité' }, bouton: 'Plutôt mobilité' }
  if (f.haut && p.zone === 'Haut du corps' && p.envie !== 'Cardio')
    return { texte: `Le haut du corps a travaillé ${quand}.`, reglage: { zone: 'Bas du corps' }, bouton: 'Plutôt le bas' }
  if (f.bas && p.zone === 'Bas du corps')
    return { texte: `${f.marches ? 'Les marches ont fait travailler tes jambes' : 'Le bas du corps a travaillé'} ${quand}.`, reglage: { zone: 'Haut du corps' }, bouton: 'Plutôt le haut' }
  return null
}
