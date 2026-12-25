import type { Charge, Exercice, Materiel, Muscle, Technique } from '../data/types'
import { TECHNIQUES } from '../data/types'
import { adapte, chargeEn, DUREE_REGLAGE, jouable, suitesDeCharges, type Changements } from './charges'
import { muscleVise, qualiteCouverture, travailParMuscle } from './travail'
import { epargne, type Courbatures } from './courbatures'
import { aSaPortee, blocDe, doser, elan, type Crans, type Intensite } from './effort'
import { estFaisable } from './filtres'

export const DUREES = [10, 20, 30, 45] as const
export const ENVIES = ['Muscu', 'Cardio', 'Mixte', 'Mobilité'] as const
export const ZONES_SEANCE = ['Haut du corps', 'Bas du corps', 'Corps entier'] as const

export interface Parametres {
  duree: (typeof DUREES)[number]
  envie: (typeof ENVIES)[number]
  zone: (typeof ZONES_SEANCE)[number]
  /** techniques voulues, une ou plusieurs */
  techniques: Technique[]
  /** forme du jour : joue sur les répétitions et le repos (absent : normale) */
  intensite?: Intensite
  /** dose personnelle de chaque exercice déjà noté (voir effort.ts) */
  crans?: Crans
  /** muscles qui ont travaillé hier : on les choisit moins (voir journal.ts) */
  menager?: string[]
  monMateriel: string[]
  /** muscles à laisser tranquilles aujourd'hui */
  courbatures?: Courbatures
  /** nombre maximum de changements de poids des haltères (absent ou « libre » : aucun ordre imposé) */
  changements?: Changements
}

export type Section = 'echauffement' | 'corps'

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
  /** la personne maîtrise ce poids : un peu plus lourd que d'habitude */
  plusLourd?: boolean
}

export interface Seance {
  /** une séance préparée = un numéro (pour ne pas la compter deux fois) */
  id?: string
  parametres: Parametres
  echauffement: Bloc[]
  corps: Bloc[]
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
/** Pause entre deux exercices d'échauffement. */
export const TRANSITION_DOUCE = 15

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
  return s.echauffement.reduce((t, b) => t + dureeBloc(b, 'echauffement'), 0) + dureeCorps(s)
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

const rang = (t: Technique) => TECHNIQUES.indexOf(t)
/** La plus exigeante des techniques choisies : on ne propose jamais plus technique. */
const rangMax = (techniques: Technique[]) => Math.max(...techniques.map(rang))

const POUSSER = new Set(['pectoraux', 'triceps', 'epaules-avant'])
const TIRER = new Set(['dorsaux', 'biceps', 'haut-du-dos', 'epaules-arriere'])

interface Fiche {
  type: 'pousser' | 'tirer' | null
  /** muscles principaux, un bit par muscle : deux exercices se comparent en une opération */
  masque: number
}
const bits = new Map<string, number>()
const fiches = new WeakMap<Exercice, Fiche>()

/** Ce que le générateur demande sans arrêt à propos d'un exercice, calculé une seule fois. */
function fiche(ex: Exercice): Fiche {
  let f = fiches.get(ex)
  if (!f) {
    const p = ex.musclesPrincipaux.filter((m) => POUSSER.has(m)).length
    const t = ex.musclesPrincipaux.filter((m) => TIRER.has(m)).length
    let masque = 0
    for (const m of ex.musclesPrincipaux) {
      if (!bits.has(m)) bits.set(m, 1 << bits.size)
      masque |= bits.get(m)!
    }
    f = { type: p > t ? 'pousser' : t > p ? 'tirer' : null, masque }
    fiches.set(ex, f)
  }
  return f
}

/** « pousser », « tirer » ou rien, d'après les muscles principaux. */
export const typeMouvement = (ex: Exercice) => fiche(ex).type

export const partageMuscle = (a: Exercice, b: Exercice) => (fiche(a).masque & fiche(b).masque) !== 0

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

function ajusterDosage(ex: Exercice, p: Parametres, section: Section, reglage?: Charge): Bloc {
  const b = blocDe(ex)
  if (section !== 'corps') {
    b.series = 1
    b.repos = 0
    if (b.secondes) b.secondes = ex.categorie === 'Cardio' ? 60 : 30
    if (b.repetitions) b.repetitions = Math.min(b.repetitions, 10)
    return b
  }
  if (ex.charge) {
    b.charge = reglage ?? ex.charge
    if (adapte(ex, reglage)) {
      b.adapte = true
      if (b.repetitions) b.repetitions += 4
      if (b.secondes) b.secondes += 15
    }
  }
  return doser(b, ex, p.crans?.[ex.id], p.intensite)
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

/** Matériel disponible, jamais plus technique que ce qui est choisi, muscles courbaturés épargnés : vrai pour toute la séance. */
export function possible(e: Exercice, p: Pick<Parametres, 'monMateriel' | 'techniques' | 'courbatures'>, cat: Catalogue): boolean {
  return estFaisable(e, p.monMateriel, cat.materiels) && rang(e.technique) <= rangMax(p.techniques) && epargne(e, p.courbatures)
}

/** Nombre d'exercices différents qu'il faut dans chaque catégorie pour ne pas tourner en rond. */
const minimum = (duree: number, categorie: string) => (duree <= 10 ? 2 : duree <= 20 ? 3 : 4) * (categorie === 'Muscu' ? 1.5 : 1)

/**
 * Les exercices du corps de séance, aux techniques choisies et à la portée de la personne. S'il y en a trop peu
 * dans une catégorie, on ajoute ceux de la technique juste en dessous (jamais au-dessus).
 */
export function candidatsCorps(p: Parametres, cat: Catalogue): Exercice[] {
  const categories = new Set(MOTIFS[p.envie])
  const zoneDe = new Map(cat.muscles.map((m) => [m.id, m.zone]))
  const tous = cat.exercices.filter(
    (e) =>
      possible(e, p, cat) && aSaPortee(e, p, cat) && categories.has(categorieSlot(e.categorie)) && correspondZone(e, p.zone, zoneDe) &&
      (p.envie === 'Mobilité' || !pourEtirer(e)),
  )
  const gardes = new Set(tous.filter((e) => p.techniques.includes(e.technique)))
  for (const c of categories) {
    const deLaCategorie = tous.filter((e) => categorieSlot(e.categorie) === c)
    for (let r = rangMax(p.techniques); r >= 0; r--) {
      const deja = deLaCategorie.filter((e) => gardes.has(e))
      // le premier cardio se fait sans saut : il en faut au moins un
      if (deja.length >= minimum(p.duree, c) && (c !== 'Cardio' || deja.some((e) => !e.impact))) break
      for (const e of deLaCategorie) if (rang(e.technique) === r) gardes.add(e)
    }
  }
  return tous.filter((e) => gardes.has(e))
}

/** Choisit dans le premier groupe possible, en relâchant les règles le plus tard possible. */
function choisir(
  groupes: Exercice[][],
  c: Contexte,
  p: Parametres,
  rnd: () => number,
  dejaPris: Set<string>,
  envieDe: (e: Exercice) => number,
): { e: Exercice; stricte: boolean } | undefined {
  const tp = c.precedent && typeMouvement(c.precedent)
  const zp = p.zone === 'Corps entier' && c.precedent && c.zoneDe ? zonePrincipale(c.precedent, c.zoneDe) : undefined
  const poids = (e: Exercice) => {
    let w = envieDe(e)
    const te = typeMouvement(e)
    if (adapte(e, c.reglage)) w *= 0.4 // on préfère un exercice fait pour ce poids
    if (tp && te && tp !== te) w *= 4 // pousser puis tirer
    if (tp && te && tp === te) w *= 0.3
    // corps entier : on alterne haut et bas du corps
    if (zp && zp === zonePrincipale(e, c.zoneDe!)) w *= 0.2
    return w
  }
  // on garde d'abord la bonne catégorie (quitte à reprendre un exercice déjà fait), puis on élargit
  for (const stricte of [true, false]) {
    const ctx = { ...c, stricte }
    for (const pool of groupes) {
      const permis = pool.filter((e) => admissible(e, ctx))
      const neufs = permis.filter((e) => !dejaPris.has(e.id))
      const e = tirer(neufs.length ? neufs : permis, poids, rnd)
      if (e) return { e, stricte }
    }
  }
  return undefined
}

function budgetEchauffement(duree: number) {
  return duree <= 10 ? 180 : duree <= 20 ? 210 : 300
}

const pourEchauffement = (e: Exercice) =>
  !e.impact && !e.exigeant && e.technique === 'Simple' && (e.categorie === 'Cardio' || (e.categorie === 'Mobilité' && e.mode === 'repetitions'))
/** Étirement tenu : réservé aux séances de mobilité. */
const pourEtirer = (e: Exercice) => e.categorie === 'Mobilité' && e.mode === 'duree'

function faireEchauffement(pool: Exercice[], budget: number, p: Parametres, rnd: () => number): Bloc[] {
  const blocs: Bloc[] = []
  const pris = new Set<string>()
  let total = 0
  // on alterne cardio doux et mobilité
  let veutCardio = true
  while (total < budget - 20) {
    const restants = pool.filter((e) => !pris.has(e.id))
    if (restants.length === 0) break
    const preferes = restants.filter((e) => (e.categorie === 'Cardio') === veutCardio)
    const e = tirer(preferes.length ? preferes : restants, () => 1, rnd)!
    const b = ajusterDosage(e, p, 'echauffement')
    const nouveau = total + dureeBloc(b, 'echauffement')
    pris.add(e.id)
    // on dépasse un peu plutôt que de faire un échauffement trop court
    if (nouveau > budget + 15 && !(total < 150 && nouveau <= 330)) continue
    blocs.push(b)
    total = nouveau
    veutCardio = !veutCardio
  }
  return blocs
}

interface Preparation {
  parId: Map<string, Exercice>
  zoneDe: Map<string, Muscle['zone']>
  echauffement: Exercice[]
  pool: Exercice[]
  secours: Exercice[]
  /** chances d'être tiré au sort */
  envieDe: (e: Exercice) => number
  /** durée de l'exercice avec deux séries */
  dureeMini: (e: Exercice, reglage?: Charge) => number
}

function preparer(p: Parametres, cat: Catalogue): Preparation {
  const zoneDe = new Map(cat.muscles.map((m) => [m.id, m.zone]))
  const faisables = cat.exercices.filter((e) => possible(e, p, cat))
  const pool = candidatsCorps(p, cat)
  // autant de chances pour chaque technique choisie, même si elle compte peu d'exercices
  const nb = new Map(TECHNIQUES.map((t) => [t, pool.filter((e) => e.technique === t).length]))
  const menage = (e: Exercice) => (e.categorie !== 'Mobilité' && e.musclesPrincipaux.some((m) => p.menager?.includes(m)) ? 0.15 : 1)
  const envies = new Map(cat.exercices.map((e) => [e.id, (p.techniques.includes(e.technique) ? 10 / Math.max(5, nb.get(e.technique)!) : 0.1) * elan(e, p, cat) * menage(e)]))
  const durees = new Map<string, number>()
  return {
    dureeMini: (e, reglage) => {
      const cle = e.id + (e.charge && reglage ? reglage : '')
      let d = durees.get(cle)
      if (d === undefined) {
        const b = ajusterDosage(e, p, 'corps', reglage)
        durees.set(cle, (d = dureeBloc({ ...b, series: Math.min(2, b.series) })))
      }
      return d
    },
    parId: new Map(cat.exercices.map((e) => [e.id, e])),
    zoneDe,
    echauffement: faisables.filter(pourEchauffement),
    pool,
    // en dernier recours (peu de matériel) : tout exercice faisable de la bonne zone
    secours: faisables.filter((e) => aSaPortee(e, p, cat) && (p.envie === 'Mobilité' || e.categorie !== 'Mobilité') && correspondZone(e, p.zone, zoneDe)),
    envieDe: (e) => envies.get(e.id)!,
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
  // une séance mixte doit avoir les deux : du souffle et du muscle
  if (s.parametres.envie === 'Mixte')
    for (const c of ['Cardio', 'Muscu']) if (!exs.some((e) => categorieSlot(e.categorie) === c)) n -= 5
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
  const { parId, zoneDe, pool, secours, envieDe } = prep

  const echauffement = faireEchauffement(prep.echauffement, budgetEchauffement(p.duree), p, rnd)
  const budget = p.duree * 60 - echauffement.reduce((t, b) => t + dureeBloc(b, 'echauffement'), 0)

  const motif = MOTIFS[p.envie]
  const corps: Bloc[] = []
  const pris = new Set<string>(echauffement.map((b) => b.exerciceId))
  let total = 0
  let precedent: Exercice | undefined = echauffement.length
    ? parId.get(echauffement[echauffement.length - 1].exerciceId)
    : undefined
  let premierCardio = true
  /** Ce qu'il faut en plus pour changer le poids des haltères avant cet exercice. */
  const surcoutDe = (charge: Charge | undefined, reglage: Charge | undefined) => {
    const reglee = corps.findLast((x) => x.charge)?.charge
    return reglage && charge && reglee && charge !== reglee ? DUREE_REGLAGE - transition(corps[corps.length - 1]) : 0
  }
  for (let i = 0; total < budget - 45 && i < 60; i++) {
    const voulu = motif[corps.length % motif.length]
    // du plus lourd au plus léger : chaque poids a sa part de la séance
    const reglage = suite.length ? suite[Math.min(suite.length - 1, Math.floor((total / budget) * suite.length))] : undefined
    const ctx: Contexte = { precedent, premierCardio, stricte: true, zoneDe, reglage }
    // seulement ce qui tient, avec deux séries, dans le temps qui reste
    const surcout = surcoutDe(reglage, reglage)
    const tient = (x: Exercice) => prep.dureeMini(x, reglage) + (x.charge ? surcout : 0) <= budget - total + 45
    const possibles = pool.filter(tient)
    const deCategorie = possibles.filter((x) => categorieSlot(x.categorie) === voulu)
    // séance mixte : le premier cardio et la première muscu passent avant l'alternance des muscles
    const absent = p.envie === 'Mixte' && !corps.some((b) => categorieSlot(parId.get(b.exerciceId)!.categorie) === voulu)
    const trouve =
      (absent ? choisir([deCategorie], ctx, p, rnd, pris, envieDe) : undefined) ??
      choisir([deCategorie, possibles], ctx, p, rnd, pris, envieDe) ??
      // rien ne convient, même sans compter le temps : on élargit
      (pool.some((x) => admissible(x, { ...ctx, stricte: false })) ? undefined : choisir([secours.filter(tient)], ctx, p, rnd, pris, envieDe))
    if (!trouve) break
    // en muscu, mieux vaut une série de plus que deux exercices qui sollicitent les mêmes muscles
    // (tant que des séries en plus suffisent à remplir le temps)
    const enPlus = corps.reduce((t, b) => t + Math.max(0, SERIES_MAX - b.series) * (dureeEffort(b) + b.repos), 0)
    if (!trouve.stricte && !absent && enPlus >= budget - total - 60 && (p.envie === 'Muscu' || p.envie === 'Mixte')) break
    const e = trouve.e
    const b = ajusterDosage(e, p, 'corps', reglage)
    // changer de poids prend du temps
    const reglageHalteres = surcoutDe(b.charge, reglage)
    const reste = budget - total - reglageHalteres
    while (dureeBloc(b) > reste + 45 && b.series > 2) b.series--
    corps.push(b)
    pris.add(e.id)
    total += dureeBloc(b) + reglageHalteres
    precedent = e
    if (e.categorie === 'Cardio') premierCardio = false
  }
  // s'il manque du temps (peu d'exercices possibles avec ce matériel), on complète
  let manque = budget - total
  for (let tour = 0; manque > 60 && tour < 30; tour++) {
    if (corps.length > 0) {
      const serie = (b: Bloc) => dureeEffort(b) + b.repos
      const libres = corps.map((_, i) => corps[(tour + i) % corps.length]).filter((b) => b.series < SERIES_MAX)
      // chacun son tour, sans dépasser ; sinon, la série qui tombe le plus près
      const b =
        libres.find((b) => serie(b) <= manque + 30) ??
        libres.sort((a, b) => serie(a) - serie(b)).find((b) => serie(b) < 2 * manque)
      if (!b) break
      b.series++
      manque -= serie(b)
    } else {
      // pas d'exercice possible dans le corps : échauffement plus long
      const tenues = echauffement.filter((b) => b.secondes && b.secondes < 90)
      if (tenues.length === 0) break
      for (const b of tenues) {
        if (manque <= 30) break
        b.secondes! += 15
        manque -= 15 * (b.parCote ? 2 : 1)
      }
    }
  }

  return { parametres: p, echauffement, corps }
}

/** À quel point `e` fait le même travail que `actuel` : 0 si aucun muscle en commun. */
export function ressemblance(e: Exercice, actuel: Exercice): number {
  let n = 0
  for (const m of actuel.musclesPrincipaux) n += e.musclesPrincipaux.includes(m) ? 3 : e.musclesSecondaires.includes(m) ? 1 : 0
  for (const m of actuel.musclesSecondaires) n += e.musclesPrincipaux.includes(m) ? 0.5 : e.musclesSecondaires.includes(m) ? 0.5 : 0
  // un cardio remplace un cardio, quels que soient les muscles
  if (e.categorie === 'Cardio' && actuel.categorie === 'Cardio') n += 3
  if (n === 0) return 0
  // moins de muscles étrangers à l'exercice d'origine
  n -= 0.5 * e.musclesPrincipaux.filter((m) => !actuel.musclesPrincipaux.includes(m)).length
  if (categorieSlot(e.categorie) === categorieSlot(actuel.categorie)) n += 1
  return Math.max(0.1, n)
}

export interface Alternatives {
  /** font travailler les mêmes muscles, du plus proche au moins proche */
  proches: Exercice[]
  /** les autres exercices possibles à cet endroit de la séance */
  autres: Exercice[]
}

/** Les exercices qui peuvent prendre la place de l'exercice `index`, sans casser les règles de la séance. */
export function alternatives(s: Seance, section: Section, index: number, cat: Catalogue): Alternatives {
  const p = s.parametres
  const parId = new Map(cat.exercices.map((e) => [e.id, e]))
  const actuel = parId.get(s[section][index].exerciceId)!
  const sequence = [...s.echauffement, ...s.corps].map((b) => parId.get(b.exerciceId)!)
  const position = (section === 'corps' ? s.echauffement.length : 0) + index
  const reglage = section === 'corps' ? reglageEn(s, index) : undefined
  const premierCardio =
    section === 'corps' && !s.corps.slice(0, index).some((b) => parId.get(b.exerciceId)!.categorie === 'Cardio')
  const pris = new Set(sequence.map((e) => e.id))
  const ok = cat.exercices.filter(
    (e) =>
      !pris.has(e.id) && possible(e, p, cat) &&
      (section === 'echauffement' ? pourEchauffement(e) : p.envie === 'Mobilité' || !pourEtirer(e)) &&
      admissible(e, { precedent: sequence[position - 1], suivant: sequence[position + 1], premierCardio, stricte: false, reglage }),
  )
  const note = (e: Exercice) => {
    const r = ressemblance(e, actuel)
    if (r === 0) return 0
    return r + (p.techniques.includes(e.technique) ? 1 : 0) - (adapte(e, reglage) ? 0.5 : 0) - (aSaPortee(e, p, cat) ? 0 : 2)
  }
  const notes = new Map(ok.map((e) => [e.id, note(e)]))
  const tries = [...ok].sort((a, b) => notes.get(b.id)! - notes.get(a.id)! || a.nom.localeCompare(b.nom, 'fr'))
  // « mêmes muscles » : au moins un muscle principal en commun (à l'échauffement et en cardio, tout se vaut)
  const proche = (e: Exercice) =>
    partageMuscle(e, actuel) || (e.categorie === 'Cardio' && actuel.categorie === 'Cardio')
  return { proches: tries.filter(proche), autres: tries.filter((e) => !proche(e)) }
}

/** Met l'exercice choisi à la place de l'exercice `index`, avec le même nombre de séries. */
export function remplacerPar(s: Seance, section: Section, index: number, id: string, cat: Catalogue): Seance {
  const e = cat.exercices.find((x) => x.id === id)!
  const nouveau = ajusterDosage(e, s.parametres, section, section === 'corps' ? reglageEn(s, index) : undefined)
  if (section === 'corps') nouveau.series = s.corps[index].series
  const copie = [...s[section]]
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
  const pool = candidatsCorps(p, cat)
  const visees = cat.muscles.filter((m) => m.id === muscle || muscleVise(m, p)).map((m) => m.id)
  const avant = travailParMuscle(s, parId)
  const oublies = visees.filter((m) => !avant[m])
  if (muscle ? avant[muscle] : oublies.length === 0) return null
  const zoneDe = new Map(cat.muscles.map((m) => [m.id, m.zone]))
  const pris = new Set([...s.echauffement, ...s.corps].map((b) => b.exerciceId))
  const dureeAvant = dureeSeance(s)
  const changementsAvant = changementsDePoids(s).length
  let meilleure: Seance | null = null
  let note = -Infinity
  s.corps.forEach((bloc, index) => {
    const actuel = parId.get(bloc.exerciceId)!
    if (actuel.categorie === 'Cardio') return
    const voisin = (d: number) => {
      const b = s.corps[index + d] ?? (d < 0 ? s.echauffement.at(-1) : undefined)
      return b && parId.get(b.exerciceId)
    }
    const reglage = reglageEn(s, index)
    for (const e of pool) {
      if (pris.has(e.id) || categorieSlot(e.categorie) !== categorieSlot(actuel.categorie)) continue
      if (![...e.musclesPrincipaux, ...e.musclesSecondaires].some((m) => (muscle ? m === muscle : oublies.includes(m)))) continue
      if (!admissible(e, { precedent: voisin(-1), suivant: voisin(1), premierCardio: false, stricte: false, reglage })) continue
      const base = ajusterDosage(e, p, 'corps', reglage)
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
export function pourDebloquer(muscle: string, p: Parametres, cat: Catalogue): { technique?: Technique; materiel?: string[]; courbatures?: boolean } | null {
  const utiles = cat.exercices.filter((e) => e.categorie !== 'Mobilité' && [...e.musclesPrincipaux, ...e.musclesSecondaires].includes(muscle))
  const permis = (e: Exercice, q: Parametres) => possible(e, q, cat) && q.techniques.includes(e.technique)
  if (utiles.some((e) => permis(e, p))) return null
  if (utiles.some((e) => permis(e, { ...p, courbatures: undefined }))) return { courbatures: true }
  const technique = TECHNIQUES.find((t) => !p.techniques.includes(t) && utiles.some((e) => permis(e, { ...p, techniques: [...p.techniques, t] })))
  // le moins de matériel possible, et le plus simple (banc plat plutôt qu'inclinable)
  const simple = new Map(cat.materiels.map((m) => [m.id, !m.remplace]))
  const cout = (l: string[]) => l.reduce((t, m) => t + (simple.get(m) ? 1 : 1.5), 0)
  const parMateriel = utiles
    .filter((e) => p.techniques.includes(e.technique) && epargne(e, p.courbatures))
    .map((e) => e.materiel.filter((m) => !estFaisable({ ...e, materiel: [m] }, p.monMateriel, cat.materiels)))
    .sort((a, b) => cout(a) - cout(b))
  return { technique, materiel: parMateriel[0] }
}
