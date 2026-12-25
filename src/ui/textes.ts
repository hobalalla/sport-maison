import { materielParId, muscleParId } from '../data'
import type { Dosage, Exercice, Technique } from '../data/types'
import { cranBanc } from '../logic/banc'
import type { Bloc } from '../logic/generateur'

export const minutes = (sec: number) => `${Math.round(sec / 60)} min`
/** 50 min, 1 h, 2 h 05 */
export const heures = (min: number) => (min < 60 ? `${min} min` : `${Math.floor(min / 60)} h${min % 60 ? ` ${String(min % 60).padStart(2, '0')}` : ''}`)
export const nombre = (n: number) => n.toLocaleString('fr-FR')

export const nomMuscle = (id: string) => muscleParId.get(id)?.nom ?? id
/** sans la précision entre parenthèses */
export const nomCourt = (id: string) => nomMuscle(id).replace(/ \(.*\)$/, '')

export function materielTexte(ids: string[], optionnel: string[]): string {
  const noms = ids.map((m) => materielParId.get(m)?.nom ?? m)
  const opt = optionnel.map((m) => (materielParId.get(m)?.nom ?? m).toLowerCase())
  if (noms.length === 0) return opt.length ? `Aucun ou ${opt.join(', ')}` : 'Sans matériel'
  return noms.join(', ') + (opt.length ? ` (+ ${opt.join(', ')} possible)` : '')
}

export function dosageTexte(d: Dosage): string {
  const effort = d.repetitions ? `${d.repetitions} répétitions` : `${d.secondes} s`
  return `${d.series} × ${effort}${d.parCote ? ' par côté' : ''}, repos ${d.repos} s`
}

export function dosageBloc(b: { series: number; repetitions?: number; secondes?: number; repos: number; parCote: boolean }): string {
  const effort = b.secondes ? `${b.secondes} s` : `${b.repetitions} rép.`
  const series = b.series > 1 ? `${b.series} × ` : ''
  const repos = b.series > 1 ? ` · repos ${b.repos} s` : ''
  return `${series}${effort}${b.parCote ? ' par côté' : ''}${repos}`
}

export const NOM_REGLAGE = { lourd: 'lourd', moyen: 'moyen', leger: 'léger' } as const
export const NOM_CHARGE = { lourd: 'lourds', moyen: 'moyens', leger: 'légers' } as const

/** « haltères lourds », avec le conseil quand ils sont plus légers que l'idéal ou que la personne a progressé. */
export function poidsBloc(b: Bloc): string | null {
  if (!b.charge) return null
  return `Haltères ${NOM_CHARGE[b.charge]}${b.plusLourd ? ', un peu plus que d\'habitude' : b.adapte && b.repetitions ? ' · descends lentement' : ''}`
}

/** Descente freinée : seulement quand la personne a progressé sur un exercice qui se fait d'habitude à vitesse normale. */
export const freine = (b: Bloc, ex: Exercice) => !!b.tempo && !ex.dosageDebutant.tempo

/** Tout ce qu'il faut savoir avant de commencer l'exercice. */
export const notesBloc = (b: Bloc, ex: Exercice): string[] =>
  [poidsBloc(b), freine(b, ex) && `Descends en ${b.tempo! - 1} secondes`, bancTexte(ex)].filter((x): x is string => !!x)

export const NOM_TECHNIQUE: Record<Technique, string> = { Simple: 'Mouvement simple', 'À apprendre': 'Mouvement à apprendre', Technique: 'Mouvement technique' }
export const DETAIL_TECHNIQUE: Record<Technique, string> = {
  Simple: 'On comprend le geste tout de suite',
  'À apprendre': 'Lis bien les consignes, commence léger',
  Technique: 'Plusieurs gestes à enchaîner, à maîtriser avant de forcer',
}
/** « Simple », « À apprendre, demande de la force »… */
export const techniqueTexte = (ex: Exercice) => `${ex.technique}${ex.exigeant ? ', demande de la force' : ''}`

/** « Banc : cran 5 » ou « Banc : cran 9 (à plat) » ; null si l'exercice se fait sans banc. */
export function bancTexte(ex: Exercice): string | null {
  const cran = cranBanc(ex)
  return cran === null ? null : `Banc : cran ${cran}${ex.dossier === undefined ? ' (à plat)' : ''}`
}
