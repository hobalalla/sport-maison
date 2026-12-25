import { catalogue } from '../data'
import { estJour, jourDe } from '../logic/dates'
import type { Seance } from '../logic/generateur'
import { compte, ORDRE_TYPES, trier, typesSeance, type Activite } from '../logic/journal'
import { retirerSeance } from '../logic/programmePompes'
import { CLE as CLE_EFFORTS, retirerAvis } from './efforts'
import { chargerPompes, CLE as CLE_POMPES, enregistrerPompes } from './pompes'
import { chargerReglages } from './reglages'
import { cleEnCours, effacerEnCours, enCoursOublie, estPerime, type Genre } from './seances'

// Toutes les séances faites, gardées seulement sur cet appareil (voir sauvegarde.ts pour en faire une copie).
const CLE = 'sport-maison.journal.v1'

const correcte = (a: Activite | null): a is Activite =>
  !!a && typeof a.id === 'string' && estJour(a.jour) && Array.isArray(a.types) && a.types.every((t) => ORDRE_TYPES.includes(t))

export function chargerJournal(): Activite[] {
  try {
    const j = JSON.parse(localStorage.getItem(CLE) ?? '[]') as Activite[]
    return Array.isArray(j) ? trier(j.filter(correcte)) : []
  } catch {
    return []
  }
}

/** Renvoie faux si l'appareil refuse d'enregistrer. */
function ecrire(j: Activite[]): boolean {
  try {
    localStorage.setItem(CLE, JSON.stringify(trier(j)))
    // demande au navigateur de ne pas effacer ces données quand il manque de place
    void navigator.storage?.persist?.().catch(() => {})
    return true
  } catch {
    return false
  }
}

/** Ajoute une séance, ou remplace celle qui porte le même numéro. */
export const garderActivite = (a: Activite): boolean => ecrire([...chargerJournal().filter((x) => x.id !== a.id), a])

/** Une séance de l'appli. Le numéro du passage évite de la compter deux fois. */
export function garderSeance(genre: Genre, seance: Seance, faits: number[], minutes: number, passage: string, date = Date.now()): boolean {
  if (chargerJournal().some((a) => a.id === passage)) return true
  const tous = [...seance.echauffement, ...seance.corps]
  return garderActivite({
    id: passage,
    jour: jourDe(date),
    ajout: date,
    source: genre === 'pompes' ? 'pompes' : 'appli',
    types: typesSeance(seance.parametres),
    minutes: Math.max(1, Math.round(minutes)),
    exercices: [...faits].sort((a, b) => a - b).map((n) => tous[n - 1].exerciceId),
    prevus: tous.length,
  })
}

/** Séance quittée en route : elle compte si au moins la moitié est faite. Sans `force`, seulement si on ne peut plus la reprendre. */
export function solderEnCours(genre: Genre, force = false): void {
  const e = enCoursOublie(genre)
  if (!e || (!force && !estPerime(e))) return
  if (compte(e.faits.length, e.seance.echauffement.length + e.seance.corps.length))
    garderSeance(genre, e.seance, e.faits, e.actif / 60, e.passage ?? `ancienne-${e.date}`, e.date)
  effacerEnCours(genre)
}

/** Supprime une séance, avec ce qu'elle avait changé (pompes, doses). Renvoie de quoi tout remettre comme avant. */
export function supprimerActivite(id: string): () => void {
  const cles = [CLE, CLE_POMPES, CLE_EFFORTS, cleEnCours('pompes')]
  const avant = cles.map((c) => localStorage.getItem(c))
  const journal = chargerJournal()
  const a = journal.find((x) => x.id === id)
  ecrire(journal.filter((x) => x.id !== id))
  const pompes = a?.pompes && chargerPompes()
  if (a?.pompes && pompes) enregistrerPompes(retirerSeance(pompes, a.pompes.date, a.pompes.avant, chargerReglages().monMateriel, catalogue))
  retirerAvis(id)
  if (enCoursOublie('pompes')?.passage === id) effacerEnCours('pompes')
  return () => cles.forEach((c, i) => (avant[i] === null ? localStorage.removeItem(c) : localStorage.setItem(c, avant[i])))
}
