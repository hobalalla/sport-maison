import { useMemo, useState } from 'react'
import { catalogue, exerciceParId } from '../data'
import type { Exercice } from '../data/types'
import { alternatives, remplacerPar, type Seance, type Section } from '../logic/generateur'
import Feuille from './Feuille'
import Mouvement from './Mouvement'
import { bancTexte, dosageBloc, nomCourt, techniqueTexte } from './textes'
import Vignette from './Vignette'

/** Propositions visibles tout de suite. */
const PREMIERES = 5

/** Choisir soi-même l'exercice qui en remplace un autre, avec son mouvement animé. */
export default function ChoixRemplacant({ seance, section, index, choisir, fermer }: {
  seance: Seance
  section: Section
  index: number
  choisir: (s: Seance) => void
  fermer: () => void
}) {
  const actuel = exerciceParId.get(seance[section][index].exerciceId)!
  const { proches, autres } = useMemo(() => alternatives(seance, section, index, catalogue), [seance, section, index])
  const [choix, setChoix] = useState<string | undefined>(proches[0]?.id ?? autres[0]?.id)
  const [tout, setTout] = useState(proches.length === 0)

  const ligne = (e: Exercice) => (
    <li key={e.id}>
      <button className="ligne" aria-pressed={e.id === choix} onClick={() => setChoix(e.id)}>
        <Vignette id={e.id} />
        <span>
          <strong>{e.nom}</strong>
          <span className="discret">{e.musclesPrincipaux.map(nomCourt).join(', ')}. {techniqueTexte(e)}</span>
          {bancTexte(e) && <span className="note">{bancTexte(e)}</span>}
        </span>
      </button>
    </li>
  )
  const apres = choix ? remplacerPar(seance, section, index, choix, catalogue) : null
  const elu = choix ? exerciceParId.get(choix)! : null

  return (
    <Feuille
      titre={`Remplacer : ${actuel.nom}`}
      haute
      fermer={fermer}
      pied={apres && elu && (
        <button className="bouton" onClick={() => { choisir(apres); fermer() }}>
          <span>Prendre cet exercice<small>{elu.nom}, {dosageBloc(apres[section][index])}</small></span>
        </button>
      )}
    >
      {choix && <Mouvement key={choix} id={choix} mode="apercu3d" />}
      {choix && <p className="essentiel">{exerciceParId.get(choix)!.essentiel}</p>}
      {!choix && <p className="alerte">Aucun autre exercice possible ici, avec ton matériel et tes courbatures.</p>}
      {proches.length > 0 && (
        <>
          <h3>{actuel.categorie === 'Cardio' ? 'Pour le souffle aussi' : `Pour les mêmes muscles : ${actuel.musclesPrincipaux.map(nomCourt).join(', ').toLowerCase()}`}</h3>
          <ul className="lignes">{(tout ? proches : proches.slice(0, PREMIERES)).map(ligne)}</ul>
        </>
      )}
      {tout && autres.length > 0 && (
        <>
          <h3>{section === 'echauffement' ? 'Autres échauffements' : 'Pour d\'autres muscles'}</h3>
          <ul className="lignes">{autres.map(ligne)}</ul>
        </>
      )}
      {!tout && proches.length + autres.length > PREMIERES && (
        <button className="bouton second" onClick={() => setTout(true)}>Voir les {proches.length + autres.length} exercices possibles</button>
      )}
    </Feuille>
  )
}
