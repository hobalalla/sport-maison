import type { Exercice, Muscle } from '../data/types'
import type { Catalogue, Parametres, Seance } from './generateur'

// Une série compte 1 pour un muscle principal, une demie pour un muscle qui aide.
// Le cardio travaille surtout le souffle : il compte moitié moins. C'est une estimation.
const AIDE = 0.5
const CARDIO = 0.5
/** À partir de 3 séries, le muscle est bien travaillé. */
export const SEUIL_BIEN = 3

export type NiveauTravail = 'peu' | 'bien'

function valeur(e: Exercice, p: Parametres): number {
  if (e.categorie === 'Cardio') return CARDIO
  // les étirements ne musclent pas ; dans une séance de mobilité, ils sont le but
  if (e.categorie === 'Mobilité') return p.envie === 'Mobilité' ? 1 : 0
  return 1
}

/** Nombre de séries par muscle dans le corps de séance (échauffement et étirements non comptés). */
export function travailParMuscle(s: Seance, parId: Map<string, Exercice>): Record<string, number> {
  const out: Record<string, number> = {}
  for (const b of s.corps) {
    const e = parId.get(b.exerciceId)!
    const v = b.series * valeur(e, s.parametres)
    if (v === 0) continue
    for (const m of e.musclesPrincipaux) out[m] = (out[m] ?? 0) + v
    for (const m of e.musclesSecondaires) out[m] = (out[m] ?? 0) + v * AIDE
  }
  return out
}

export const niveauTravail = (series: number | undefined): NiveauTravail | undefined =>
  !series ? undefined : series >= SEUIL_BIEN ? 'bien' : 'peu'

/** Les exercices du corps de séance qui font travailler ce muscle. */
export function exercicesPour(muscle: string, s: Seance, parId: Map<string, Exercice>) {
  return s.corps
    .map((bloc) => ({ bloc, ex: parId.get(bloc.exerciceId)! }))
    .filter(({ ex }) => valeur(ex, s.parametres) > 0)
    .map((x) => ({ ...x, principal: x.ex.musclesPrincipaux.includes(muscle) }))
    .filter(({ ex, principal }) => principal || ex.musclesSecondaires.includes(muscle))
    .sort((a, b) => Number(b.principal) - Number(a.principal))
}

/** Le muscle est-il dans la zone demandée, et pas courbaturé ? */
export function muscleVise(m: Muscle, p: Parametres): boolean {
  if (p.courbatures?.[m.id]) return false
  return p.zone === 'Corps entier' || m.zone === (p.zone === 'Haut du corps' ? 'haut' : 'bas')
}

/** Plus la note est haute, plus la séance couvre les muscles visés. */
export function qualiteCouverture(s: Seance, cat: Catalogue, parId: Map<string, Exercice>): number {
  const t = travailParMuscle(s, parId)
  let n = 0
  for (const m of cat.muscles) {
    const x = t[m.id]
    if (x && muscleVise(m, s.parametres) && !s.parametres.menager?.includes(m.id)) n += 1 + Math.min(x, SEUIL_BIEN) / SEUIL_BIEN
  }
  return n
}
