import { dureeEffort, TRANSITION, TRANSITION_DOUCE, type Bloc, type Seance, type Section } from './generateur'

export const PREPARATION = 10

export interface Position {
  bloc: Bloc
  section: Section
  /** numéro de l'exercice dans la séance (à partir de 1) */
  numero: number
  serie: number
}

export type Etape =
  | { type: 'preparation'; secondes: number; prochain: Position }
  | ({ type: 'effort'; /** absent : exercice en répétitions, validé d'un appui */ secondes?: number } & Position)
  | { type: 'repos'; secondes: number; prochain: Position; nouvelExercice: boolean }

/** Transforme une séance en suite d'étapes : préparation, effort, repos, effort… */
export function etapes(s: Seance): Etape[] {
  const liste: { bloc: Bloc; section: Section }[] = [
    ...s.echauffement.map((bloc) => ({ bloc, section: 'echauffement' as const })),
    ...s.corps.map((bloc) => ({ bloc, section: 'corps' as const })),
    ...s.retourAuCalme.map((bloc) => ({ bloc, section: 'retourAuCalme' as const })),
  ]
  const out: Etape[] = []
  if (liste.length === 0) return out
  out.push({ type: 'preparation', secondes: PREPARATION, prochain: { ...liste[0], numero: 1, serie: 1 } })
  liste.forEach(({ bloc, section }, i) => {
    for (let serie = 1; serie <= bloc.series; serie++) {
      out.push({
        type: 'effort',
        bloc,
        section,
        numero: i + 1,
        serie,
        secondes: bloc.secondes ? dureeEffort(bloc) : undefined,
      })
      const derniere = serie === bloc.series
      if (!derniere) {
        out.push({ type: 'repos', secondes: bloc.repos, prochain: { bloc, section, numero: i + 1, serie: serie + 1 }, nouvelExercice: false })
      } else if (i < liste.length - 1) {
        const suivant = liste[i + 1]
        const secondes = section === 'corps' ? Math.max(bloc.repos, TRANSITION) : TRANSITION_DOUCE
        out.push({ type: 'repos', secondes, prochain: { ...suivant, numero: i + 2, serie: 1 }, nouvelExercice: true })
      }
    }
  })
  return out
}

export const nombreExercices = (s: Seance) => s.echauffement.length + s.corps.length + s.retourAuCalme.length
