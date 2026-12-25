import { PALIERS } from '../data/programmePompes'
import type { Exercice } from '../data/types'
import { epargne, type Courbatures } from './courbatures'
import { estFaisable } from './filtres'
import type { Bloc, Catalogue, Seance } from './generateur'

/** Ce que l'utilisateur répond après la séance. */
export type Ressenti = 'facile' | 'dur' | 'rate'

export interface Marche {
  palier: number
  marche: number
}

export interface EtatPompes extends Marche {
  /** séances « réussi mais dur » ou « pas réussi » d'affilée sur cette marche */
  durs: number
  rates: number
  /** séances faites, de la plus ancienne à la plus récente */
  journal: (Marche & { date: string; ressenti: Ressenti })[]
}

const JOUR = 24 * 3600 * 1000
/** Repos conseillé entre deux séances de pompes. */
const REPOS_HEURES = 44
/** Après une pause aussi longue, on repart une marche plus bas (une de plus par période). */
const PAUSE_JOURS = 14

export const demarrer = (palier: number): EtatPompes => ({ palier, marche: 0, durs: 0, rates: 0, journal: [] })

const possible = (palier: number, monMateriel: string[], cat: Catalogue) => {
  const m = PALIERS[palier]?.materiel
  return !!PALIERS[palier] && (!m || estFaisable({ materiel: [m] } as Exercice, monMateriel, cat.materiels))
}
export const paliersPossibles = (monMateriel: string[], cat: Catalogue) =>
  PALIERS.map((p, index) => ({ ...p, index, repere: index > 0 && !possible(index - 1, monMateriel, cat) ? (p.repereSans ?? p.repere) : p.repere }))
    .filter((p) => possible(p.index, monMateriel, cat))
    .map((p, i) => ({ ...p, numero: i + 1 }))

function monter({ palier, marche }: Marche, monMateriel: string[], cat: Catalogue): Marche {
  if (marche < PALIERS[palier].marches.length - 1) return { palier, marche: marche + 1 }
  for (let p = palier + 1; p < PALIERS.length; p++) if (possible(p, monMateriel, cat)) return { palier: p, marche: 0 }
  return { palier, marche } // tout en haut : on entretient
}
function descendre({ palier, marche }: Marche, monMateriel: string[], cat: Catalogue): Marche {
  if (marche > 0) return { palier, marche: marche - 1 }
  // palier d'avant : pas tout en haut, pour repartir en confiance
  for (let p = palier - 1; p >= 0; p--) if (possible(p, monMateriel, cat)) return { palier: p, marche: PALIERS[p].marches.length - 2 }
  return { palier, marche }
}

const derniere = (e: EtatPompes) => (e.journal.length ? Date.parse(e.journal[e.journal.length - 1].date) : undefined)

/** La marche à faire aujourd'hui : un peu plus facile après une longue pause. */
export function marcheDuJour(e: EtatPompes, maintenant: number, monMateriel: string[], cat: Catalogue): Marche & { pause: number } {
  const d = derniere(e)
  const jours = d === undefined ? 0 : Math.max(0, Math.floor((maintenant - d) / JOUR))
  let m: Marche = { palier: e.palier, marche: e.marche }
  // le banc n'est plus coché : on prend le palier possible juste en dessous
  while (m.palier > 0 && !possible(m.palier, monMateriel, cat)) m = { palier: m.palier - 1, marche: m.marche }
  for (let i = 0; i < Math.min(4, Math.floor(jours / PAUSE_JOURS)); i++) m = descendre(m, monMateriel, cat)
  return { ...m, pause: jours >= PAUSE_JOURS ? jours : 0 }
}

/** Moment à partir duquel les muscles ont assez récupéré (absent : on peut y aller). */
export function prochaineSeance(e: EtatPompes, maintenant: number): number | undefined {
  const d = derniere(e)
  const t = d === undefined ? 0 : d + REPOS_HEURES * 3600 * 1000
  return t > maintenant ? t : undefined
}

/**
 * Après la séance : facile → marche suivante ; réussi mais dur → on la refait une fois, puis on monte ;
 * pas réussi → on la refait, et au deuxième échec d'affilée on redescend d'une marche.
 */
export function apresSeance(e: EtatPompes, ressenti: Ressenti, faite: Marche, maintenant: number, monMateriel: string[], cat: Catalogue): EtatPompes {
  const meme = faite.palier === e.palier && faite.marche === e.marche
  const durs = ressenti === 'dur' ? (meme ? e.durs : 0) + 1 : 0
  const rates = ressenti === 'rate' ? (meme ? e.rates : 0) + 1 : 0
  const journal = [...e.journal, { palier: faite.palier, marche: faite.marche, date: new Date(maintenant).toISOString(), ressenti }].slice(-200)
  let suite: Marche = { palier: faite.palier, marche: faite.marche }
  if (ressenti === 'facile' || durs >= 2) suite = monter(suite, monMateriel, cat)
  else if (rates >= 2) suite = descendre(suite, monMateriel, cat)
  const change = suite.palier !== faite.palier || suite.marche !== faite.marche
  return { palier: suite.palier, marche: suite.marche, durs: change ? 0 : durs, rates: change ? 0 : rates, journal }
}

/**
 * Supprimer une séance enregistrée par erreur : on rejoue les suivantes comme si elle n'avait pas eu lieu.
 * Si le palier a été changé à la main depuis, ce choix est gardé et seule la ligne du journal disparaît.
 */
export function retirerSeance(e: EtatPompes, date: string, avant: Omit<EtatPompes, 'journal'>, monMateriel: string[], cat: Catalogue): EtatPompes {
  const i = e.journal.findIndex((x) => x.date === date)
  if (i < 0) return e
  const journal = e.journal.filter((_, k) => k !== i)
  const rejouer = (liste: EtatPompes['journal']) =>
    liste.reduce<EtatPompes>((s, x) => apresSeance(s, x.ressenti, x, Date.parse(x.date), monMateriel, cat), { ...avant, journal: [] })
  const avec = rejouer(e.journal.slice(i))
  if (avec.palier !== e.palier || avec.marche !== e.marche) return { ...e, journal }
  const { palier, marche, durs, rates } = rejouer(e.journal.slice(i + 1))
  return { palier, marche, durs, rates, journal }
}

/** Muscles des pompes encore courbaturés : mieux vaut attendre. */
export const courbaturesGenantes = (palier: number, c: Courbatures, cat: Catalogue): string[] => {
  const ex = cat.exercices.find((e) => e.id === PALIERS[palier].exercice)!
  return Object.keys(c).filter((m) => !epargne(ex, { [m]: c[m] }))
}

/** Tirer autant que pousser protège les épaules : l'exercice de dos selon le matériel. */
function exerciceDeDos(palier: number, monMateriel: string[]): [string, number, number] {
  const a = (m: string) => monMateriel.includes(m)
  if (a('halteres') && a('banc-inclinable')) return ['rowing-poitrine-appuyee', 3, 10]
  if (a('halteres') && a('banc')) return ['rowing-un-bras-banc', 2, 10]
  if (a('halteres')) return palier < 4 ? ['oiseau', 3, 10] : ['rowing-buste-penche', 3, 10]
  return ['superman', 3, 10]
}

export interface SeancePompes extends Seance {
  /** la marche travaillée */
  marcheFaite: Marche
  /** numéro de l'exercice du jour dans la séance (à partir de 1) */
  numeroPrincipal: number
}

export function seancePompes({ palier, marche }: Marche, monMateriel: string[], cat: Catalogue): SeancePompes {
  const p = PALIERS[palier]
  const parId = new Map(cat.exercices.map((e) => [e.id, e]))
  const bloc = (id: string, series: number, dose: number, repos?: number): Bloc => {
    const e = parId.get(id)!
    const d = e.dosageDebutant
    return {
      exerciceId: id,
      series,
      ...(d.repetitions ? { repetitions: dose } : { secondes: dose }),
      repos: repos ?? d.repos,
      parCote: !!d.parCote,
      ...(d.tempo ? { tempo: d.tempo } : {}),
      ...(e.charge ? { charge: e.charge } : {}),
    }
  }
  const [series, repetitions] = p.marches[marche]
  const echauffement = [
    bloc('step-jacks', 1, 60, 0),
    bloc('mobilite-poignets', 1, 10, 0),
    bloc('chat-vache', 1, 8, 0),
    ...(p.eveil ? [bloc(p.eveil, 1, 8, 0)] : []),
  ]
  return {
    parametres: { duree: 20, envie: 'Muscu', zone: 'Haut du corps', techniques: ['Simple'], monMateriel, changements: 0 },
    echauffement,
    corps: [
      bloc(p.exercice, series, repetitions, p.repos),
      bloc(...exerciceDeDos(palier, monMateriel), 60),
      ...(p.volume ? [bloc(...p.volume, 60)] : []),
      bloc(...p.gainage, 40),
    ],
    marcheFaite: { palier, marche },
    numeroPrincipal: echauffement.length + 1,
  }
}
