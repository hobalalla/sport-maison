import type { Categorie, Exercice, Materiel, Muscle, Technique, Zone } from '../data/types'

export interface Filtres {
  recherche: string
  categorie: Categorie | null
  /** une ou plusieurs techniques ; vide : toutes */
  techniques: Technique[]
  /** un muscle précis (id) ou une zone entière (« zone:haut ») */
  muscle: string | null
  /** ids du matériel coché dans « Mon matériel » */
  monMateriel: string[]
}

export const FILTRES_VIDES: Filtres = {
  recherche: '',
  categorie: null,
  techniques: [],
  muscle: null,
  monMateriel: ['halteres', 'tapis'],
}

/** Minuscules et sans accents, pour que « elevation » trouve « Élévations ». */
export function normaliser(texte: string): string {
  return texte.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
}

/** L'exercice est faisable si tout son matériel obligatoire est coché ou toujours disponible. */
export function estFaisable(ex: Exercice, monMateriel: string[], materiels: Materiel[]): boolean {
  if (ex.materiel.length === 0) return true
  const dispo = new Set(monMateriel)
  for (const m of materiels) {
    if (m.toujoursDisponible) dispo.add(m.id)
    if (monMateriel.includes(m.id)) m.remplace?.forEach((r) => dispo.add(r))
  }
  return ex.materiel.every((m) => dispo.has(m))
}

export function correspondAuMuscle(ex: Exercice, choix: string, muscles: Muscle[]): boolean {
  if (choix.startsWith('zone:')) {
    const zone = choix.slice(5) as Zone
    const idsZone = new Set(muscles.filter((m) => m.zone === zone).map((m) => m.id))
    return ex.musclesPrincipaux.some((m) => idsZone.has(m))
  }
  return ex.musclesPrincipaux.includes(choix)
}

export function filtrer(
  exercices: Exercice[],
  f: Filtres,
  materiels: Materiel[],
  muscles: Muscle[],
): Exercice[] {
  const q = normaliser(f.recherche)
  return exercices.filter(
    (ex) =>
      estFaisable(ex, f.monMateriel, materiels) &&
      (!f.categorie || ex.categorie === f.categorie) &&
      (f.techniques.length === 0 || f.techniques.includes(ex.technique)) &&
      (!f.muscle || correspondAuMuscle(ex, f.muscle, muscles)) &&
      (!q || normaliser(ex.nom).includes(q)),
  )
}
