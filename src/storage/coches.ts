// Séance faite à son rythme : exercices déjà cochés, pour les retrouver si le téléphone ferme la page.
const CLE = 'sport-maison.coches.v1'

export function chargerCoches(seance: string | undefined): number[] | null {
  try {
    const c = JSON.parse(localStorage.getItem(CLE) ?? 'null') as { seance?: string; faits: number[] } | null
    return c && c.seance === seance && Array.isArray(c.faits) ? c.faits : null
  } catch {
    return null
  }
}
export function enregistrerCoches(seance: string | undefined, faits: number[] | null): void {
  try {
    if (faits) localStorage.setItem(CLE, JSON.stringify({ seance, faits }))
    else localStorage.removeItem(CLE)
  } catch {
    // rien : on coche quand même
  }
}
