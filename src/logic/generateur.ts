import type { Exercice, Materiel, Muscle, Niveau } from '../data/types'
import { NIVEAUX } from '../data/types'
import { epargne, type Courbatures } from './courbatures'
import { estFaisable } from './filtres'

export const DUREES = [10, 20, 30, 45] as const
export const ENVIES = ['Muscu', 'Cardio', 'Mixte', 'Mobilité'] as const
export const ZONES_SEANCE = ['Haut du corps', 'Bas du corps', 'Corps entier'] as const

export interface Parametres {
  duree: (typeof DUREES)[number]
  envie: (typeof ENVIES)[number]
  zone: (typeof ZONES_SEANCE)[number]
  niveau: Niveau
  monMateriel: string[]
  /** muscles à laisser tranquilles aujourd'hui */
  courbatures?: Courbatures
}

export type Section = 'echauffement' | 'corps' | 'retourAuCalme'

export interface Bloc {
  exerciceId: string
  series: number
  repetitions?: number
  secondes?: number
  /** repos entre deux séries */
  repos: number
  parCote: boolean
}

export interface Seance {
  parametres: Parametres
  echauffement: Bloc[]
  corps: Bloc[]
  retourAuCalme: Bloc[]
}

export interface Catalogue {
  exercices: Exercice[]
  materiels: Materiel[]
  muscles: Muscle[]
}

/** Tempo moyen d'une répétition, en secondes. */
export const TEMPO_REP = 3
/** On n'ajoute pas de série au-delà. */
const SERIES_MAX = 5
/** Pause entre deux exercices différents (au moins), en secondes. */
export const TRANSITION = 20
/** Pause entre deux exercices d'échauffement ou de retour au calme. */
export const TRANSITION_DOUCE = 10

export function dureeEffort(b: Bloc): number {
  const une = b.secondes ?? (b.repetitions ?? 0) * TEMPO_REP
  return une * (b.parCote ? 2 : 1)
}

/** Durée d'un bloc, pause de transition vers l'exercice suivant comprise. */
export function dureeBloc(b: Bloc, section: Section = 'corps'): number {
  const transition = section === 'corps' ? Math.max(b.repos, TRANSITION) : TRANSITION_DOUCE
  return b.series * dureeEffort(b) + (b.series - 1) * b.repos + transition
}

export function dureeSeance(s: Seance): number {
  return (
    s.echauffement.reduce((t, b) => t + dureeBloc(b, 'echauffement'), 0) +
    s.corps.reduce((t, b) => t + dureeBloc(b, 'corps'), 0) +
    s.retourAuCalme.reduce((t, b) => t + dureeBloc(b, 'retourAuCalme'), 0)
  )
}

/** Générateur pseudo-aléatoire reproductible (même graine = même séance). */
export function aleatoire(graine: number): () => number {
  let a = graine >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function tirer<T>(liste: T[], poids: (x: T) => number, rnd: () => number): T | undefined {
  const p = liste.map(poids)
  const total = p.reduce((a, b) => a + b, 0)
  if (total <= 0) return undefined
  let r = rnd() * total
  for (let i = 0; i < liste.length; i++) {
    r -= p[i]
    if (r <= 0) return liste[i]
  }
  return liste[liste.length - 1]
}

const rangNiveau = (n: Niveau) => NIVEAUX.indexOf(n)

const POUSSER = new Set(['pectoraux', 'triceps', 'epaules-avant'])
const TIRER = new Set(['dorsaux', 'biceps', 'haut-du-dos', 'epaules-arriere'])

/** « pousser », « tirer » ou rien, d'après les muscles principaux. */
export function typeMouvement(ex: Exercice): 'pousser' | 'tirer' | null {
  const p = ex.musclesPrincipaux.filter((m) => POUSSER.has(m)).length
  const t = ex.musclesPrincipaux.filter((m) => TIRER.has(m)).length
  if (p > t) return 'pousser'
  if (t > p) return 'tirer'
  return null
}

export function partageMuscle(a: Exercice, b: Exercice): boolean {
  return a.musclesPrincipaux.some((m) => b.musclesPrincipaux.includes(m))
}

function categorieSlot(c: Exercice['categorie']): string {
  return c === 'Corps entier' ? 'Muscu' : c
}

const MOTIFS: Record<Parametres['envie'], string[]> = {
  Muscu: ['Muscu', 'Muscu', 'Gainage'],
  Cardio: ['Cardio'],
  Mixte: ['Muscu', 'Cardio', 'Muscu', 'Cardio', 'Gainage'],
  Mobilité: ['Mobilité', 'Mobilité', 'Gainage'],
}

function correspondZone(ex: Exercice, zone: Parametres['zone'], muscles: Muscle[]): boolean {
  if (zone === 'Corps entier' || ex.categorie === 'Cardio' || ex.categorie === 'Gainage' || ex.categorie === 'Mobilité') return true
  const cible = zone === 'Haut du corps' ? 'haut' : 'bas'
  const zoneDe = new Map(muscles.map((m) => [m.id, m.zone]))
  return ex.musclesPrincipaux.some((m) => zoneDe.get(m) === cible)
}

function ajusterDosage(ex: Exercice, niveau: Niveau, section: Section): Bloc {
  const d = ex.dosageDebutant
  const b: Bloc = {
    exerciceId: ex.id,
    series: d.series,
    repetitions: d.repetitions,
    secondes: d.secondes,
    repos: d.repos,
    parCote: !!d.parCote,
  }
  if (section !== 'corps') {
    b.series = 1
    b.repos = 0
    if (b.secondes) b.secondes = ex.categorie === 'Cardio' ? 60 : 30
    if (b.repetitions) b.repetitions = Math.min(b.repetitions, 10)
    return b
  }
  const r = rangNiveau(niveau)
  if (r > 0 && ex.categorie !== 'Mobilité') {
    if (b.repetitions) b.repetitions += r === 1 ? 3 : 5
    if (b.secondes) b.secondes += r === 1 ? 10 : 20
    b.repos = Math.max(30, b.repos - (r === 1 ? 10 : 15))
  }
  return b
}

function zonePrincipale(e: Exercice, zoneDe: Map<string, string>): string | undefined {
  return zoneDe.get(e.musclesPrincipaux[0])
}

interface Contexte {
  zoneDe?: Map<string, string>
  precedent?: Exercice
  suivant?: Exercice
  /** aucun cardio n'a encore été proposé dans le corps de séance */
  premierCardio: boolean
  stricte: boolean
}

/** Les règles d'équilibre entre deux exercices voisins. */
export function respecteVoisins(ex: Exercice, voisin: Exercice | undefined, stricte: boolean): boolean {
  if (!voisin) return true
  if (ex.id === voisin.id) return false
  if (ex.impact && voisin.impact) return false
  // alterner les groupes musculaires (le cardio sollicite surtout le souffle : pas concerné)
  if (stricte && !(ex.categorie === 'Cardio' && voisin.categorie === 'Cardio') && partageMuscle(ex, voisin)) return false
  return true
}

function admissible(ex: Exercice, c: Contexte): boolean {
  if (!respecteVoisins(ex, c.precedent, c.stricte) || !respecteVoisins(ex, c.suivant, c.stricte)) return false
  if (c.premierCardio && ex.categorie === 'Cardio' && ex.impact) return false
  return true
}

/** Matériel disponible, niveau suffisant, muscles courbaturés épargnés : vrai pour toutes les parties de la séance. */
export function possible(e: Exercice, p: Pick<Parametres, 'monMateriel' | 'niveau' | 'courbatures'>, cat: Catalogue): boolean {
  return estFaisable(e, p.monMateriel, cat.materiels) && rangNiveau(e.niveau) <= rangNiveau(p.niveau) && epargne(e, p.courbatures)
}

export function candidatsCorps(p: Parametres, cat: Catalogue): Exercice[] {
  const categories = new Set(MOTIFS[p.envie])
  return cat.exercices.filter(
    (e) =>
      possible(e, p, cat) &&
      categories.has(categorieSlot(e.categorie)) &&
      correspondZone(e, p.zone, cat.muscles),
  )
}

/** Choisit dans le premier groupe possible, en relâchant les règles le plus tard possible. */
function choisir(
  groupes: Exercice[][],
  c: Contexte,
  p: Parametres,
  rnd: () => number,
  dejaPris: Set<string>,
): { e: Exercice; stricte: boolean } | undefined {
  const poids = (e: Exercice) => {
    let w = rangNiveau(e.niveau) === rangNiveau(p.niveau) ? 3 : 1
    const tp = c.precedent && typeMouvement(c.precedent)
    const te = typeMouvement(e)
    if (tp && te && tp !== te) w *= 4 // pousser puis tirer
    if (tp && te && tp === te) w *= 0.3
    // corps entier : on alterne haut et bas du corps
    if (p.zone === 'Corps entier' && c.precedent && c.zoneDe) {
      const zp = zonePrincipale(c.precedent, c.zoneDe)
      const ze = zonePrincipale(e, c.zoneDe)
      if (zp && ze && zp === ze) w *= 0.2
    }
    return w
  }
  // on garde d'abord la bonne catégorie (quitte à reprendre un exercice déjà fait), puis on élargit
  for (const stricte of [true, false]) {
    for (const pool of groupes) {
      for (const neuf of [true, false]) {
        const ctx = { ...c, stricte }
        const liste = pool.filter((e) => (!neuf || !dejaPris.has(e.id)) && admissible(e, ctx))
        const e = tirer(liste, poids, rnd)
        if (e) return { e, stricte }
      }
    }
  }
  return undefined
}

function budgetEchauffement(duree: number) {
  return duree <= 10 ? 180 : duree <= 20 ? 210 : 300
}
function budgetRetour(duree: number) {
  return duree <= 10 ? 120 : duree <= 20 ? 150 : 240
}

const pourEchauffement = (e: Exercice) =>
  !e.impact && e.niveau === 'Débutant' && (e.categorie === 'Cardio' || (e.categorie === 'Mobilité' && e.mode === 'repetitions'))
const pourRetour = (e: Exercice) => e.categorie === 'Mobilité' && e.mode === 'duree'

function remplirDoux(
  pool: Exercice[],
  budget: number,
  section: Section,
  p: Parametres,
  rnd: () => number,
  imposes: Exercice[] = [],
): Bloc[] {
  const blocs: Bloc[] = imposes.map((e) => ajusterDosage(e, p.niveau, section))
  const pris = new Set(imposes.map((e) => e.id))
  let total = blocs.reduce((t, b) => t + dureeBloc(b, section), 0)
  // échauffement : on alterne cardio doux et mobilité
  let veutCardio = true
  while (total < budget - 20) {
    const restants = pool.filter((e) => !pris.has(e.id))
    if (restants.length === 0) break
    const preferes = section === 'echauffement' ? restants.filter((e) => (e.categorie === 'Cardio') === veutCardio) : restants
    const e = tirer(preferes.length ? preferes : restants, () => 1, rnd)!
    const b = ajusterDosage(e, p.niveau, section)
    const nouveau = total + dureeBloc(b, section)
    // on dépasse un peu plutôt que de faire un échauffement trop court
    if (nouveau > budget + 15 && !(total < 150 && nouveau <= 330)) {
      pris.add(e.id)
      continue
    }
    blocs.push(b)
    pris.add(e.id)
    total += dureeBloc(b, section)
    veutCardio = !veutCardio
  }
  return blocs
}

export function generer(p: Parametres, cat: Catalogue, graine = Date.now()): Seance {
  const rnd = aleatoire(graine)
  const faisable = (e: Exercice) => possible(e, p, cat)
  const parId = new Map(cat.exercices.map((e) => [e.id, e]))

  const echauffement = remplirDoux(
    cat.exercices.filter((e) => faisable(e) && pourEchauffement(e)),
    budgetEchauffement(p.duree),
    'echauffement',
    p,
    rnd,
  )
  // l'étirement des ischios est toujours dans le retour au calme (sauf courbatures aux ischios)
  const ischios = parId.get('etirement-ischios-debout')
  const retourAuCalme = remplirDoux(
    cat.exercices.filter((e) => faisable(e) && pourRetour(e) && e.id !== 'etirement-ischios-debout'),
    budgetRetour(p.duree),
    'retourAuCalme',
    p,
    rnd,
    ischios && faisable(ischios) ? [ischios] : [],
  )

  const budget =
    p.duree * 60 -
    echauffement.reduce((t, b) => t + dureeBloc(b, 'echauffement'), 0) -
    retourAuCalme.reduce((t, b) => t + dureeBloc(b, 'retourAuCalme'), 0)

  // l'étirement des ischios est réservé au retour au calme
  const pool = candidatsCorps(p, cat).filter((e) => e.id !== 'etirement-ischios-debout')
  // en dernier recours (peu de matériel) : tout exercice faisable de la bonne zone
  const secours = cat.exercices.filter(
    (e) => faisable(e) && e.id !== 'etirement-ischios-debout' && (p.envie === 'Mobilité' || !pourRetour(e)) && correspondZone(e, p.zone, cat.muscles),
  )
  const motif = MOTIFS[p.envie]
  const zoneDe = new Map<string, string>(cat.muscles.map((m) => [m.id, m.zone]))
  const corps: Bloc[] = []
  const pris = new Set<string>([...echauffement, ...retourAuCalme].map((b) => b.exerciceId))
  let total = 0
  let precedent: Exercice | undefined = echauffement.length
    ? parId.get(echauffement[echauffement.length - 1].exerciceId)
    : undefined
  let premierCardio = true
  // exercices trop longs pour le temps qui reste : on en essaie un autre
  const tropLongs = new Set<string>()
  for (let i = 0; total < budget - 45 && i < 60; i++) {
    const voulu = motif[corps.length % motif.length]
    const ctx: Contexte = { precedent, premierCardio, stricte: true, zoneDe }
    const possibles = pool.filter((x) => !tropLongs.has(x.id))
    const trouve =
      choisir([possibles.filter((x) => categorieSlot(x.categorie) === voulu), possibles], ctx, p, rnd, pris) ??
      choisir([secours.filter((x) => !tropLongs.has(x.id))], ctx, p, rnd, pris)
    if (!trouve) break
    // en muscu, mieux vaut une série de plus que deux exercices qui sollicitent les mêmes muscles
    // (tant que des séries en plus suffisent à remplir le temps)
    const enPlus = corps.reduce((t, b) => t + Math.max(0, SERIES_MAX - b.series) * (dureeEffort(b) + b.repos), 0)
    if (!trouve.stricte && enPlus >= budget - total - 60 && (p.envie === 'Muscu' || p.envie === 'Mixte')) break
    const e = trouve.e
    const b = ajusterDosage(e, p.niveau, 'corps')
    const reste = budget - total
    while (dureeBloc(b) > reste + 45 && b.series > 2) b.series--
    if (dureeBloc(b) > reste + 45) {
      tropLongs.add(e.id)
      continue
    }
    corps.push(b)
    pris.add(e.id)
    total += dureeBloc(b)
    precedent = e
    if (e.categorie === 'Cardio') premierCardio = false
  }
  // s'il manque du temps (peu d'exercices possibles avec ce matériel), on complète
  let manque = budget - total
  for (let tour = 0; manque > 60 && tour < 30; tour++) {
    if (corps.length > 0) {
      const b = corps[tour % corps.length]
      if (b.series >= SERIES_MAX) continue
      b.series++
      manque -= dureeEffort(b) + b.repos
    } else {
      // pas d'exercice possible dans le corps : étirements et échauffement plus longs
      const tenues = [...retourAuCalme, ...echauffement].filter((b) => b.secondes && b.secondes < 90)
      if (tenues.length === 0) break
      for (const b of tenues) {
        if (manque <= 30) break
        b.secondes! += 15
        manque -= 15 * (b.parCote ? 2 : 1)
      }
    }
  }

  // pas deux fois le même exercice à la suite entre la fin du corps et le retour au calme
  const dernier = corps[corps.length - 1]?.exerciceId
  if (dernier && retourAuCalme[0]?.exerciceId === dernier && retourAuCalme.length > 1) {
    retourAuCalme.push(retourAuCalme.shift()!)
  }
  return { parametres: p, echauffement, corps, retourAuCalme }
}

/** Remplace un exercice par un équivalent qui respecte les mêmes règles. */
export function remplacer(s: Seance, section: Section, index: number, cat: Catalogue, graine = Date.now()): Seance {
  const rnd = aleatoire(graine)
  const p = s.parametres
  const parId = new Map(cat.exercices.map((e) => [e.id, e]))
  const blocs = s[section]
  const actuel = parId.get(blocs[index].exerciceId)!
  const sequence = [...s.echauffement, ...s.corps, ...s.retourAuCalme].map((b) => parId.get(b.exerciceId)!)
  const position = (section === 'echauffement' ? 0 : section === 'corps' ? s.echauffement.length : s.echauffement.length + s.corps.length) + index
  const precedent = sequence[position - 1]
  const suivant = sequence[position + 1]
  const faisable = (e: Exercice) => possible(e, p, cat)
  const pool =
    section === 'echauffement'
      ? cat.exercices.filter((e) => faisable(e) && pourEchauffement(e))
      : section === 'retourAuCalme'
        ? cat.exercices.filter((e) => faisable(e) && pourRetour(e))
        : candidatsCorps(p, cat)
  const dejaPris = new Set(blocs.map((b) => b.exerciceId))
  const premierCardio =
    section === 'corps' && !s.corps.slice(0, index).some((b) => parId.get(b.exerciceId)!.categorie === 'Cardio')
  const memeCategorie = pool.filter((e) => categorieSlot(e.categorie) === categorieSlot(actuel.categorie) && e.id !== actuel.id)
  const autres = pool.filter((e) => e.id !== actuel.id)
  let choix: Exercice | undefined
  for (const liste of [memeCategorie, autres]) {
    for (const stricte of [true, false]) {
      const ok = liste.filter(
        (e) => !dejaPris.has(e.id) && admissible(e, { precedent, suivant, premierCardio, stricte }),
      )
      // on garde la même zone travaillée si possible
      choix = tirer(ok, (e) => (partageMuscle(e, actuel) ? 3 : 1), rnd)
      if (choix) break
    }
    if (choix) break
  }
  if (!choix) return s
  const nouveau = ajusterDosage(choix, p.niveau, section)
  if (section === 'corps') nouveau.series = blocs[index].series
  const copie = [...blocs]
  copie[index] = nouveau
  return { ...s, [section]: copie }
}
