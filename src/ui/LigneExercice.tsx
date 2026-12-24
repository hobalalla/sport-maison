import { exerciceParId } from '../data'
import type { Bloc } from '../logic/generateur'
import Icone from './Icone'
import { bancTexte, dosageBloc, poidsBloc } from './textes'
import Vignette from './Vignette'

/** Un exercice de la séance : image, dose, réglages. Toucher l'image montre le mouvement. */
export default function LigneExercice({ bloc, ouvrir, remplacer, role }: {
  bloc: Bloc
  ouvrir: (id: string) => void
  remplacer?: () => void
  /** pourquoi cet exercice est là */
  role?: string
}) {
  const ex = exerciceParId.get(bloc.exerciceId)!
  const notes = [poidsBloc(bloc), bancTexte(ex)].filter(Boolean)
  return (
    <li className="avec-bouton">
      <button className="ligne" onClick={() => ouvrir(ex.id)} aria-label={`Voir le mouvement : ${ex.nom}`}>
        <Vignette id={ex.id} />
        <span>
          <strong>{ex.nom}</strong>
          <span className="discret">{dosageBloc(bloc)}</span>
          {notes.map((n) => <span key={n} className="note">{n}</span>)}
          {role && <span className="discret">{role}</span>}
        </span>
      </button>
      {remplacer && <button className="rond" onClick={remplacer} aria-label={`Remplacer ${ex.nom}`}><Icone nom="echange" /></button>}
    </li>
  )
}
