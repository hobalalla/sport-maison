import type { Charge, Exercice, Materiel, Muscle, Niveau } from '../data/types'
import { NIVEAUX } from '../data/types'
import { adapte, chargeEn, DUREE_REGLAGE, jouable, suitesDeCharges, type Changements } from './charges'
import { muscleVise, qualiteCouverture, travailParMuscle } from './travail'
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
  /** nombre maximum de changements de poids des haltères (absent ou « libre » : aucun ordre imposé) */
  changements?: Changements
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
  /** secondes par répétition, si le mouvement est plus lent que d'habitude */
  tempo?: number
  /** poids réglé sur les haltères pour cet exercice */
  charge?: Charge
  /** haltères plus légers que l'idéal : plus de répétitions, descente lente */
  adapte?: boolean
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
/** … et quand on descend lentement. */
const TEMPO_LENT = 4
/** On n'ajoute pas de série au-delà. */
const SERIES_MAX = 5
/** Pause entre deux exercices différents (au moins), en secondes. */
export const TRANSITION = 20
/** Pause entre deux exercices d'échauffement ou de retour au calme. */
export const TRANSITION_DOUCE = 10

export function dureeEffort(b: Bloc): number {
  const une = b.secondes ?? (b.repetitions ?? 0) * (b.tempo ?? (b.adapte ? TEMPO_LENT : TEMPO_REP))
  return une * (b.parCote ? 2 : 1)
}

export const transition = (b: Bloc, section: Section = 'corps') =>
  section === 'corps' ? Math.max(b.repos, TRANSITION) : TRANSITION_DOUCE

/** Durée d'un bloc, pause de transition vers l'exercice suivant comprise. */
export function dureeBloc(b: Bloc, section: Section = 'corps'): number {
  return b.series * dureeEffort(b) + (b.series - 1) * b.repos + transition(b, section)
}

/** Les moments du corps de séance où il faut changer le poids des haltères : juste avant l'exercice `index`. */
export function changementsDePoids(s: Pick<Seance, 'parametres' | 'corps'>): { index: number; charge: Charge }[] {
  if ((s.parametres.changements ?? 'libre') === 'libre') return []
  const out: { index: number; charge: Charge }[] = []
  let actuelle: Charge | undefined
  s.corps.forEach((b, index) => {
    if (!b.charge) return
    if (actuelle && b.charge !== actuelle) out.push({ index, charge: b.charge })
    actuelle = b.charge
  })
  return out
}

/** Le poids à préparer avant de commencer. */
export const chargeDepart = (s: Seance): Charge | undefined =>
  (s.parametres.changements ?? 'libre') === 'libre' ? undefined : s.corps.find((b) => b.charge)?.charge

/** Corps de séance, réglages des haltères compris (le réglage remplace la pause entre les deux exercices). */
export function dureeCorps(s: Pick<Seance, 'parametres' | 'corps'>): number {
  return (
    s.corps.reduce((t, b) => t + dureeBloc(b), 0) +
    changementsDePoids(s).reduce((t, c) => t + DUREE_REGLAGE - transition(s.corps[c.index - 1]), 0)
  )
}

export function dureeSeance(s: Seance): number {
  return (
    s.echauffement.reduce((t, b) => t + dureeBloc(b, 'echauffement'), 0) +
    dureeCorps(s) +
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

function correspondZone(ex: Exercice, zone: Parametres['zone'], zoneDe: Map<string, Muscle['zone']>): boolean {
  if (zone === 'Corps entier' || ex.categorie === 'Cardio' || ex.categorie === 'Gainage' || ex.categorie === 'Mobilité') return true
  const cible = zone === 'Haut du corps' ? 'haut' : 'bas'
  return ex.musclesPrincipaux.some((m) => zoneDe.get(m) === cible)
}

function ajusterDosage(ex: Exercice, niveau: Niveau, section: Section, reglage?: Charge): Bloc {
  const d = ex.dosageDebutant
  const b: Bloc = {
    exerciceId: ex.id,
    series: d.series,
    repetitions: d.repetitions,
    secondes: d.secondes,
    repos: d.repos,
    parCote: !!d.parCote,
  }
  if (d.tempo) b.tempo = d.tempo
  if (section !== 'corps') {
    b.series = 1
    b.repos = 0
    if (b.secondes) b.secondes = ex.categorie === 'Cardio' ? 60 : 30
    if (b.repetitions) b.repetitions = Math.min(b.repetitions, 10)
    return b
  }
  const r = rangNiveau(niveau)
  if (r > 0 && ex.categorie !== 'Mobilité') {
    if (b.repetitions) b.repetitions += b.tempo ? r : r === 1 ? 3 : 5
    if (b.secondes) b.secondes += r === 1 ? 10 : 20
    b.repos = Math.max(30, b.repos - (r === 1 ? 10 : 15))
  }
  if (ex.charge) {
    b.charge = reglage ?? ex.charge
    if (adapte(ex, reglage)) {
      b.adapte = true
      if (b.repetitions) b.repetitions += 4
      if (b.secondes) b.secondes += 15
    }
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
  /** poids réglé en ce moment sur les haltères (absent : libre) */
  reglage?: Charge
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
  if (!jouable(ex, c.reglage)) return false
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
  const zoneDe = new Map(cat.muscles.map((m) => [m.id, m.zone]))
  return cat.exercices.filter(
    (e) => possible(e, p, cat) && categories.has(categorieSlot(e.categorie)) && correspondZone(e, p.zone, zoneDe),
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
    if (adapte(e, c.reglage)) w *= 0.4 // on préfère un exercice fait pour ce poids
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

const ISCHIOS = 'etirement-ischios-debout'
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

interface Preparation {
  parId: Map<string, Exercice>
  zoneDe: Map<string, Muscle['zone']>
  echauffement: Exercice[]
  retour: Exercice[]
  ischios?: Exercice
  pool: Exercice[]
  secours: Exercice[]
}

function preparer(p: Parametres, cat: Catalogue): Preparation {
  const zoneDe = new Map(cat.muscles.map((m) => [m.id, m.zone]))
  // l'étirement des ischios est réservé au retour au calme
  const faisables = cat.exercices.filter((e) => possible(e, p, cat))
  const sansIschios = faisables.filter((e) => e.id !== ISCHIOS)
  return {
    parId: new Map(cat.exercices.map((e) => [e.id, e])),
    zoneDe,
    echauffement: faisables.filter(pourEchauffement),
    retour: sansIschios.filter(pourRetour),
    ischios: faisables.find((e) => e.id === ISCHIOS),
    pool: candidatsCorps(p, cat).filter((e) => e.id !== ISCHIOS),
    // en dernier recours (peu de matériel) : tout exercice faisable de la bonne zone
    secours: sansIschios.filter((e) => (p.envie === 'Mobilité' || !pourRetour(e)) && correspondZone(e, p.zone, zoneDe)),
  }
}

/** Nombre de séances tirées au sort pour chaque ordre de poids : on garde la meilleure. */
const ESSAIS = 5

/**
 * Tire plusieurs séances au sort et garde celle qui couvre le mieux les muscles visés,
 * en comptant contre elle les changements de poids et les exercices faits trop léger.
 */
export function generer(p: Parametres, cat: Catalogue, graine = Date.now()): Seance {
  const rnd = aleatoire(graine)
  const prep = preparer(p, cat)
  const avecHalteres = prep.pool.some((e) => e.charge) || prep.secours.some((e) => e.charge)
  const suites = avecHalteres ? suitesDeCharges(p.changements, p.duree) : [[]]
  let meilleure: Seance | undefined
  let note = -Infinity
  for (const suite of suites)
    for (let i = 0; i < ESSAIS; i++) {
      const s = essai(p, prep, suite, rnd)
      const n = noter(s, cat, prep)
      if (n > note) [meilleure, note] = [s, n]
    }
  return meilleure!
}

function noter(s: Seance, cat: Catalogue, { parId, zoneDe }: Pick<Preparation, 'parId' | 'zoneDe'>): number {
  const exs = s.corps.map((b) => parId.get(b.exerciceId)!)
  let n = qualiteCouverture(s, cat, parId)
  for (let i = 1; i < exs.length; i++) if (!respecteVoisins(exs[i], exs[i - 1], true)) n -= 2
  if (s.parametres.zone === 'Corps entier') {
    // autant de haut que de bas du corps, et jamais l'un sans l'autre
    const muscu = exs.filter((e) => categorieSlot(e.categorie) === 'Muscu')
    const nb = (z: Muscle['zone']) => muscu.filter((e) => e.musclesPrincipaux.some((m) => zoneDe.get(m) === z)).length
    const [haut, bas] = [nb('haut'), nb('bas')]
    n -= 0.7 * Math.max(0, Math.abs(haut - bas) - 1)
    if (muscu.length > 1 && (haut === 0 || bas === 0)) n -= 5
  }
  // avec des haltères à la maison, autant s'en servir, au bon poids
  if (s.parametres.envie === 'Muscu' || s.parametres.envie === 'Mixte')
    n += 0.6 * s.corps.filter((b) => b.charge && !b.adapte).length
  n -= 0.4 * s.corps.filter((b) => b.adapte).length
  n -= 0.6 * changementsDePoids(s).length
  n -= 1.5 * (exs.length - new Set(exs).size)
  n -= Math.max(0, Math.abs(dureeSeance(s) - s.parametres.duree * 60) - 45) / 30
  return n
}

function essai(p: Parametres, prep: Preparation, suite: Charge[], rnd: () => number): Seance {
  const { parId, zoneDe, pool, secours, ischios } = prep

  const echauffement = remplirDoux(prep.echauffement, budgetEchauffement(p.duree), 'echauffement', p, rnd)
  // l'étirement des ischios est toujours dans le retour au calme (sauf courbatures aux ischios)
  const retourAuCalme = remplirDoux(prep.retour, budgetRetour(p.duree), 'retourAuCalme', p, rnd, ischios ? [ischios] : [])

  const budget =
    p.duree * 60 -
    echauffement.reduce((t, b) => t + dureeBloc(b, 'echauffement'), 0) -
    retourAuCalme.reduce((t, b) => t + dureeBloc(b, 'retourAuCalme'), 0)

  const motif = MOTIFS[p.envie]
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
    // du plus lourd au plus léger : chaque poids a sa part de la séance
    const reglage = suite.length ? suite[Math.min(suite.length - 1, Math.floor((total / budget) * suite.length))] : undefined
    const ctx: Contexte = { precedent, premierCardio, stricte: true, zoneDe, reglage }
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
    const b = ajusterDosage(e, p.niveau, 'corps', reglage)
    // changer de poids prend du temps
    const reglee = corps.findLast((x) => x.charge)?.charge
    const change = reglage && b.charge && reglee && b.charge !== reglee
    const surcout = change ? DUREE_REGLAGE - transition(corps[corps.length - 1]) : 0
    const reste = budget - total - surcout
    while (dureeBloc(b) > reste + 45 && b.series > 2) b.series--
    if (dureeBloc(b) > reste + 45) {
      tropLongs.add(e.id)
      continue
    }
    corps.push(b)
    pris.add(e.id)
    total += dureeBloc(b) + surcout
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
  const reglage = section === 'corps' ? reglageEn(s, index) : undefined
  const memeCategorie = pool.filter((e) => categorieSlot(e.categorie) === categorieSlot(actuel.categorie) && e.id !== actuel.id)
  const autres = pool.filter((e) => e.id !== actuel.id)
  let choix: Exercice | undefined
  for (const liste of [memeCategorie, autres]) {
    for (const stricte of [true, false]) {
      const ok = liste.filter(
        (e) => !dejaPris.has(e.id) && admissible(e, { precedent, suivant, premierCardio, stricte, reglage }),
      )
      // on garde la même zone travaillée si possible
      choix = tirer(ok, (e) => (partageMuscle(e, actuel) ? 3 : 1), rnd)
      if (choix) break
    }
    if (choix) break
  }
  if (!choix) return s
  const nouveau = ajusterDosage(choix, p.niveau, section, reglage)
  if (section === 'corps') nouveau.series = blocs[index].series
  const copie = [...blocs]
  copie[index] = nouveau
  return { ...s, [section]: copie }
}

/** Le poids réglé sur les haltères au moment de l'exercice `index` (absent : au choix). */
const reglageEn = (s: Seance, index: number): Charge | undefined =>
  (s.parametres.changements ?? 'libre') === 'libre' ? undefined : chargeEn(s.corps, index)

/**
 * Échange un exercice contre un autre pour faire travailler un muscle oublié (`muscle`, ou n'importe lequel),
 * sans en oublier un nouveau ni ajouter de changement de poids. Rien si aucun échange n'améliore la séance.
 */
export function completer(s: Seance, cat: Catalogue, muscle?: string): Seance | null {
  const p = s.parametres
  const parId = new Map(cat.exercices.map((e) => [e.id, e]))
  const pool = candidatsCorps(p, cat).filter((e) => e.id !== ISCHIOS)
  const visees = cat.muscles.filter((m) => m.id === muscle || muscleVise(m, p)).map((m) => m.id)
  const avant = travailParMuscle(s, parId)
  const oublies = visees.filter((m) => !avant[m])
  if (muscle ? avant[muscle] : oublies.length === 0) return null
  const zoneDe = new Map(cat.muscles.map((m) => [m.id, m.zone]))
  const pris = new Set([...s.echauffement, ...s.corps, ...s.retourAuCalme].map((b) => b.exerciceId))
  const dureeAvant = dureeSeance(s)
  const changementsAvant = changementsDePoids(s).length
  let meilleure: Seance | null = null
  let note = -Infinity
  s.corps.forEach((bloc, index) => {
    const actuel = parId.get(bloc.exerciceId)!
    if (actuel.categorie === 'Cardio') return
    const voisin = (d: number) => {
      const b = s.corps[index + d] ?? (d < 0 ? s.echauffement.at(-1) : s.retourAuCalme[0])
      return b && parId.get(b.exerciceId)
    }
    const reglage = reglageEn(s, index)
    for (const e of pool) {
      if (pris.has(e.id) || categorieSlot(e.categorie) !== categorieSlot(actuel.categorie)) continue
      if (![...e.musclesPrincipaux, ...e.musclesSecondaires].some((m) => (muscle ? m === muscle : oublies.includes(m)))) continue
      if (!admissible(e, { precedent: voisin(-1), suivant: voisin(1), premierCardio: false, stricte: false, reglage })) continue
      const base = ajusterDosage(e, p.niveau, 'corps', reglage)
      // le nombre de séries qui garde la même durée
      const ecart = (n: number) => Math.abs(dureeBloc({ ...base, series: n }) - dureeBloc(bloc))
      const series = [2, 3, 4, 5].reduce((a, b) => (ecart(b) < ecart(a) ? b : a))
      const corps = [...s.corps]
      corps[index] = { ...base, series }
      const essaye = { ...s, corps }
      const apres = travailParMuscle(essaye, parId)
      if (visees.some((m) => avant[m] && !apres[m])) continue
      if (changementsDePoids(essaye).length > changementsAvant || Math.abs(dureeSeance(essaye) - dureeAvant) > 120) continue
      const n = noter(essaye, cat, { parId, zoneDe }) + (muscle && e.musclesPrincipaux.includes(muscle) ? 1 : 0)
      if (n > note) [meilleure, note] = [essaye, n]
    }
  })
  return meilleure
}

/**
 * Pourquoi aucun exercice possible ne travaille ce muscle : ce qui le permettrait.
 * Rien si un exercice est déjà possible.
 */
export function pourDebloquer(muscle: string, p: Parametres, cat: Catalogue): { niveau?: Niveau; materiel?: string[]; courbatures?: boolean } | null {
  const utiles = cat.exercices.filter((e) => e.categorie !== 'Mobilité' && [...e.musclesPrincipaux, ...e.musclesSecondaires].includes(muscle))
  if (utiles.some((e) => possible(e, p, cat))) return null
  if (utiles.some((e) => possible(e, { ...p, courbatures: undefined }, cat))) return { courbatures: true }
  const niveau = NIVEAUX.find((n) => utiles.some((e) => possible(e, { ...p, niveau: n }, cat)))
  // le moins de matériel possible, et le plus simple (banc plat plutôt qu'inclinable)
  const simple = new Map(cat.materiels.map((m) => [m.id, !m.remplace]))
  const cout = (l: string[]) => l.reduce((t, m) => t + (simple.get(m) ? 1 : 1.5), 0)
  const parMateriel = utiles
    .filter((e) => rangNiveau(e.niveau) <= rangNiveau(p.niveau) && epargne(e, p.courbatures))
    .map((e) => e.materiel.filter((m) => !estFaisable({ ...e, materiel: [m] }, p.monMateriel, cat.materiels)))
    .sort((a, b) => cout(a) - cout(b))
  return { niveau, materiel: parMateriel[0] }
}
