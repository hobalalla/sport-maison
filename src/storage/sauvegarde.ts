// Copie de tout ce que l'appli garde sur l'appareil, dans un fichier à mettre en lieu sûr.
const PREFIXE = 'sport-maison.'
const CLE_DATE = 'sport-maison.sauvegarde.v1'

export interface Sauvegarde {
  appli: 'sport-maison'
  version: 1
  date: string
  donnees: Record<string, string>
}

const cles = () => Object.keys(localStorage).filter((c) => c.startsWith(PREFIXE))

export function creerSauvegarde(maintenant = new Date()): Sauvegarde {
  return {
    appli: 'sport-maison', version: 1, date: maintenant.toISOString(),
    donnees: Object.fromEntries(cles().filter((c) => c !== CLE_DATE).map((c) => [c, localStorage.getItem(c)!])),
  }
}
export const derniereSauvegarde = () => localStorage.getItem(CLE_DATE)
export function noterSauvegarde(date: string): void {
  try {
    localStorage.setItem(CLE_DATE, date)
  } catch {
    // rien : on ne saura simplement pas quand
  }
}

/** Lit un fichier de sauvegarde. Renvoie null si ce n'en est pas un. */
export function lireSauvegarde(texte: string): Sauvegarde | null {
  try {
    const s = JSON.parse(texte) as Sauvegarde
    if (s?.appli !== 'sport-maison' || s.version !== 1 || typeof s.donnees !== 'object' || !s.donnees || Number.isNaN(Date.parse(s.date))) return null
    const donnees = Object.fromEntries(
      Object.entries(s.donnees).filter(([c, v]) => {
        if (!c.startsWith(PREFIXE) || typeof v !== 'string') return false
        JSON.parse(v) // une valeur abîmée fait refuser tout le fichier
        return true
      }),
    )
    return Object.keys(donnees).length ? { appli: 'sport-maison', version: 1, date: s.date, donnees } : null
  } catch {
    return null
  }
}

/** Remplace tout ce qui est sur l'appareil. En cas d'échec, remet ce qu'il y avait. */
export function restaurer(s: Sauvegarde): boolean {
  const avant = creerSauvegarde().donnees
  const poser = (d: Record<string, string>) => {
    cles().forEach((c) => localStorage.removeItem(c))
    for (const [c, v] of Object.entries(d)) localStorage.setItem(c, v)
  }
  try {
    poser(s.donnees)
    return true
  } catch {
    poser(avant)
    return false
  }
}
