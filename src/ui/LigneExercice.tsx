import { exerciceParId } from '../data'
import type { Bloc } from '../logic/generateur'
import Icone from './Icone'
import { dosageBloc, notesBloc } from './textes'
import Vignette from './Vignette'

/** Un exercice de la séance : image, dose, réglages. Toucher l'image montre le mouvement. */
export default function LigneExercice({ bloc, ouvrir, remplacer, role, coche, cocher }: {
  bloc: Bloc
  ouvrir: (id: string) => void
  remplacer?: () => void
  /** pourquoi cet exercice est là */
  role?: string
  /** séance faite à son rythme : l'exercice est-il fait ? */
  coche?: boolean
  cocher?: () => void
}) {
  const ex = exerciceParId.get(bloc.exerciceId)!
  const notes = notesBloc(bloc, ex)
  return (
    <li className={`avec-bouton${coche ? ' fait' : ''}`}>
      <button className="ligne" onClick={() => ouvrir(ex.id)} aria-label={`Voir le mouvement : ${ex.nom}`}>
        <Vignette id={ex.id} />
        <span>
          <strong>{ex.nom}</strong>
          <span className="discret">{dosageBloc(bloc)}</span>
          {notes.map((n) => <span key={n} className="note">{n}</span>)}
          {role && <span className="discret">{role}</span>}
        </span>
      </button>
      {cocher && <button className="rond a-faire" onClick={cocher} aria-pressed={!!coche} aria-label={`${ex.nom} : fait`}><Icone nom="coche" /></button>}
      {remplacer && <button className="rond" onClick={remplacer} aria-label={`Remplacer ${ex.nom}`}><Icone nom="echange" /></button>}
    </li>
  )
}
