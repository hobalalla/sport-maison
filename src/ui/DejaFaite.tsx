import { useState } from 'react'
import { exerciceParId } from '../data'
import { jourDe } from '../logic/dates'
import { dureeSeance, type Seance } from '../logic/generateur'
import { typesSeance } from '../logic/journal'
import { garderActivite } from '../storage/journal'
import ChoixJour from './ChoixJour'
import { nouveauNumero } from './creerSeance'
import Feuille from './Feuille'
import { lien } from './useRoute'

/** Séance faite à son rythme, sans le minuteur : on confirme le jour et on décoche ce qui n'a pas été fait. */
export default function DejaFaite({ seance, coches, fermer, fini }: {
  seance: Seance
  /** exercices déjà cochés au fur et à mesure (vide : tous) */
  coches: number[]
  fermer: () => void
  fini: () => void
}) {
  const tous = [...seance.echauffement, ...seance.corps]
  const [jour, setJour] = useState(jourDe)
  const [faits, setFaits] = useState(() => new Set(coches.length ? coches : tous.map((_, i) => i + 1)))
  const [refus, setRefus] = useState(false)
  const basculer = (n: number) => {
    const s = new Set(faits)
    if (!s.delete(n)) s.add(n)
    setFaits(s)
  }
  const enregistrer = () => {
    const bien = garderActivite({
      id: nouveauNumero(),
      jour,
      ajout: Date.now(),
      source: 'appli',
      types: typesSeance(seance.parametres),
      minutes: Math.max(1, Math.round((dureeSeance(seance) / 60) * (faits.size / tous.length))),
      exercices: tous.flatMap((b, i) => (faits.has(i + 1) ? [b.exerciceId] : [])),
      prevus: tous.length,
    })
    if (!bien) return setRefus(true)
    fini()
    window.location.hash = lien.semaine
  }
  return (
    <Feuille titre="Je l'ai faite" fermer={fermer} pied={<button className="bouton" disabled={faits.size === 0} onClick={enregistrer}>Ajouter à ma semaine</button>}>
      <h3>Quel jour ?</h3>
      <ChoixJour jour={jour} choisir={setJour} />
      <h3>Ce que tu as fait <span className="discret">{faits.size} sur {tous.length}</span></h3>
      <ul className="a-cocher">
        {tous.map((b, i) => (
          <li key={i}><label><input type="checkbox" checked={faits.has(i + 1)} onChange={() => basculer(i + 1)} />{exerciceParId.get(b.exerciceId)!.nom}</label></li>
        ))}
      </ul>
      {refus && <p className="alerte" role="alert">Ton appareil refuse d'enregistrer (navigation privée ?).</p>}
    </Feuille>
  )
}
