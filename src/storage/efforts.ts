import type { Efforts, Suivi } from '../logic/effort'

// Ce que la personne a répondu pour chaque exercice (dose qui monte ou descend), gardé seulement sur cet appareil.
export const CLE = 'sport-maison.efforts.v1'

export function chargerEfforts(): Efforts {
  try {
    const e = JSON.parse(localStorage.getItem(CLE) ?? '{}') as Efforts
    return Object.fromEntries(Object.entries(e ?? {}).filter(([, s]) => Number.isFinite(s?.cran)))
  } catch {
    return {}
  }
}

export function enregistrerEffort(id: string, s: Suivi | null): Efforts {
  const { [id]: _, ...e } = chargerEfforts()
  const suite = s ? { ...e, [id]: s } : e
  try {
    localStorage.setItem(CLE, JSON.stringify(suite))
  } catch {
    // navigation privée ou stockage plein : l'appli marche quand même
  }
  return suite
}

/** Une séance supprimée ne compte plus : les réponses données pendant cette séance s'annulent. */
export function retirerAvis(seance: string): void {
  for (const [id, s] of Object.entries(chargerEfforts()))
    if (s.seance === seance) enregistrerEffort(id, s.avant && (s.avant.cran || s.avant.biens) ? { ...s.avant } : null)
}
