import { useEffect, useRef } from 'react'
import { exerciceParId } from '../data'
import Mouvement from './Mouvement'
import { bancTexte, nomMuscle } from './textes'
import { lien } from './useRoute'

/** Fenêtre qui montre le mouvement animé sans quitter la séance en préparation. */
export default function Apercu({ id, fermer }: { id: string; fermer: () => void }) {
  const ex = exerciceParId.get(id)!
  const fenetre = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = fenetre.current!
    if (!d.open) d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog ref={fenetre} className="apercu" aria-label={ex.nom} onCancel={fermer} onClick={(e) => e.target === fenetre.current && fermer()}>
      <div className="dans-apercu">
        <div className="haut-apercu">
          <h2>{ex.nom}</h2>
          <button className="rond" onClick={fermer} aria-label="Fermer l'aperçu">✕</button>
        </div>
        <Mouvement key={id} id={id} mode="apercu3d" />
        <p className="muscles">
          <strong>{ex.musclesPrincipaux.map(nomMuscle).join(', ')}</strong>
          {ex.musclesSecondaires.length > 0 && <> · aussi {ex.musclesSecondaires.map(nomMuscle).join(', ').toLowerCase()}</>}
        </p>
        {bancTexte(ex) && <p className="banc-plan">{bancTexte(ex)}</p>}
        <a className="puce lien-fiche" href={lien.exercice(id)}>Voir la fiche complète</a>
      </div>
    </dialog>
  )
}
