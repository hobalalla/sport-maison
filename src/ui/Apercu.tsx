import { exerciceParId } from '../data'
import Feuille from './Feuille'
import Mouvement from './Mouvement'
import { bancTexte, nomMuscle } from './textes'
import { lien } from './useRoute'

/** Le mouvement animé, sans quitter la séance en préparation. */
export default function Apercu({ id, fermer }: { id: string; fermer: () => void }) {
  const ex = exerciceParId.get(id)!
  return (
    <Feuille titre={ex.nom} fermer={fermer} pied={<a className="bouton second" href={lien.exercice(id)}>Voir la fiche complète</a>}>
      <Mouvement key={id} id={id} mode="apercu3d" />
      <p>
        <strong>{ex.musclesPrincipaux.map(nomMuscle).join(', ')}</strong>
        {ex.musclesSecondaires.length > 0 && <span className="discret">, avec l'aide de : {ex.musclesSecondaires.map(nomMuscle).join(', ').toLowerCase()}</span>}
      </p>
      {bancTexte(ex) && <p className="note">{bancTexte(ex)}</p>}
    </Feuille>
  )
}
