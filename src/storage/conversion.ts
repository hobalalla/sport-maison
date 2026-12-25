import { TECHNIQUES, type Technique } from '../data/types'

// Avant, un exercice avait un « niveau » ; il a maintenant une technique, et l'effort est personnel (logic/effort.ts).
const ANCIENS: Record<string, Technique> = { Débutant: 'Simple', Intermédiaire: 'À apprendre', Avancé: 'Technique' }

/** Reprend les réglages enregistrés avant le changement : « niveau » (un seul) puis « niveaux » (plusieurs). */
export function convertirNiveaux<T extends object>(garde: T): Omit<T, 'niveau' | 'niveaux'> & { techniques?: Technique[] } {
  const { niveau, niveaux, ...reste } = garde as T & { niveau?: string | null; niveaux?: string[] }
  const anciens = niveaux ?? (niveau ? [niveau] : undefined)
  const techniques = anciens?.map((n) => ANCIENS[n]).filter((t) => TECHNIQUES.includes(t))
  return { ...(techniques ? { techniques } : {}), ...reste } as Omit<T, 'niveau' | 'niveaux'> & { techniques?: Technique[] }
}
