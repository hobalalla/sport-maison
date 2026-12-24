import { useEffect, useMemo, useRef, useState } from 'react'
import { exerciceParId, exercices, materiels, muscles } from '../data'
import type { Exercice } from '../data/types'
import { alternatives, remplacerPar, type Seance, type Section } from '../logic/generateur'
import Mouvement from './Mouvement'
import { bancTexte, dosageBloc, nomCourt } from './textes'
import Vignette from './Vignette'

const catalogue = { exercices, materiels, muscles }
/** Propositions visibles tout de suite. */
const PREMIERES = 5

/** Fenêtre pour choisir soi-même l'exercice qui en remplace un autre, avec son mouvement animé. */
export default function ChoixRemplacant({ seance, section, index, choisir, fermer }: {
  seance: Seance
  section: Section
  index: number
  choisir: (s: Seance) => void
  fermer: () => void
}) {
  const fenetre = useRef<HTMLDialogElement>(null)
  const actuel = exerciceParId.get(seance[section][index].exerciceId)!
  const { proches, autres } = useMemo(() => alternatives(seance, section, index, catalogue), [seance, section, index])
  const [choix, setChoix] = useState<string | undefined>(proches[0]?.id ?? autres[0]?.id)
  const [tout, setTout] = useState(proches.length === 0)
  useEffect(() => {
    const d = fenetre.current!
    if (!d.open) d.showModal()
    return () => d.close()
  }, [])

  const ligne = (e: Exercice) => (
    <li key={e.id}>
      <button className="ligne-choix" aria-pressed={e.id === choix} onClick={() => setChoix(e.id)}>
        <Vignette id={e.id} />
        <span>
          <strong>{e.nom}</strong>
          <span className="aide">{e.musclesPrincipaux.map(nomCourt).join(', ')} · {e.niveau.toLowerCase()}{bancTexte(e) ? ` · ${bancTexte(e)!.toLowerCase()}` : ''}</span>
        </span>
      </button>
    </li>
  )
  const apres = choix ? remplacerPar(seance, section, index, choix, catalogue) : null
  const elu = choix ? exerciceParId.get(choix)! : null

  return (
    <dialog ref={fenetre} className="apercu choix-remplacant" aria-label={`Remplacer ${actuel.nom}`} onCancel={fermer} onClick={(e) => e.target === fenetre.current && fermer()}>
      <div className="dans-choix">
        <div className="haut-apercu">
          <h2>À la place de : {actuel.nom}</h2>
          <button className="rond" onClick={fermer} aria-label="Fermer sans rien changer">✕</button>
        </div>
        <div className="defile">
          {choix && <Mouvement key={choix} id={choix} mode="compact" />}
          {!choix && <p className="alerte">Aucun autre exercice possible ici, avec ton matériel et tes courbatures.</p>}
          {proches.length > 0 && (
            <>
              <h3>{actuel.categorie === 'Cardio' ? 'Même type d\'effort' : 'Mêmes muscles'} : {actuel.musclesPrincipaux.map(nomCourt).join(', ').toLowerCase()}</h3>
              <ul className="liste-choix">{(tout ? proches : proches.slice(0, PREMIERES)).map(ligne)}</ul>
            </>
          )}
          {tout && autres.length > 0 && (
            <>
              <h3>Autres exercices possibles</h3>
              <ul className="liste-choix">{autres.map(ligne)}</ul>
            </>
          )}
          {!tout && proches.length + autres.length > PREMIERES && (
            <button className="puce" onClick={() => setTout(true)}>Voir les {proches.length + autres.length} exercices possibles</button>
          )}
        </div>
        {apres && elu && (
          <button className="bouton-principal" onClick={() => { choisir(apres); fermer() }}>
            <span>Prendre cet exercice<small>{elu.nom}, {dosageBloc(apres[section][index])}</small></span>
          </button>
        )}
      </div>
    </dialog>
  )
}
