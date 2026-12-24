import { materiels } from '../data'
import { CHANGEMENTS, changementsPossibles, type Changements } from '../logic/charges'
import Icone from './Icone'

const aCocher = materiels.filter((m) => m.disponibleV1 && !m.toujoursDisponible)
const NOM_CHANGEMENTS = (v: Changements) => (v === 0 ? 'Jamais' : v === 'libre' ? 'Peu importe' : `${v} fois au plus`)

/** « Haltères, tapis », pour le résumé des réglages. */
export function materielResume(monMateriel: string[]): string {
  const noms = aCocher.filter((m) => monMateriel.includes(m.id)).map((m, i) => (i ? m.nom.toLowerCase() : m.nom))
  return noms.length ? noms.join(', ') : 'Sans matériel'
}

/** Cases à cocher du matériel ; avec les haltères, combien de fois changer leur poids. */
export default function ChoixMateriel({ monMateriel, setMonMateriel, haltere }: {
  monMateriel: string[]
  setMonMateriel: (m: string[]) => void
  haltere?: { duree: number; changements: Changements; setChangements: (c: Changements) => void }
}) {
  const max = haltere && changementsPossibles(haltere.changements, haltere.duree)
  return (
    <>
      <div className="options">
        {aCocher.map((m) => {
          const coche = monMateriel.includes(m.id)
          return (
            <button key={m.id} className="option" aria-pressed={coche} onClick={() => setMonMateriel(coche ? monMateriel.filter((x) => x !== m.id) : [...monMateriel, m.id])}>
              {m.nom}{coche && <Icone nom="coche" />}
            </button>
          )
        })}
      </div>
      <p className="discret">Le mur et la chaise comptent toujours. Un banc inclinable sert aussi de banc plat.</p>
      {haltere && monMateriel.includes('halteres') && (
        <>
          <h3>Changer le poids des haltères pendant la séance</h3>
          <div className="puces">
            {CHANGEMENTS.map((v) => (
              <button key={String(v)} className="puce" aria-pressed={v === haltere.changements} onClick={() => haltere.setChangements(v)}>{NOM_CHANGEMENTS(v)}</button>
            ))}
          </div>
          <p className="discret">
            {max !== haltere.changements
              ? `En ${haltere.duree} min, il n'y a le temps que pour ${max === 0 ? 'un seul réglage, fait avant de commencer' : `${max} changement au maximum`}.`
              : max === 'libre'
                ? 'Pour des haltères rapides à régler, ou si tu en as plusieurs paires.'
                : 'Les exercices vont du plus lourd au plus léger. Le premier réglage se fait avant de commencer.'}
          </p>
          <details>
            <summary>Lourd, moyen, léger : quel poids mettre ?</summary>
            <p className="discret">Choisis un poids où les deux dernières répétitions sont difficiles, mais toujours propres.</p>
            <p className="discret"><strong>Lourd</strong> : squat, rowing, développé couché, marche avec haltères.</p>
            <p className="discret"><strong>Moyen</strong> : biceps, triceps, développé des épaules.</p>
            <p className="discret"><strong>Léger</strong> : élévations, oiseau, écarté.</p>
          </details>
        </>
      )}
    </>
  )
}
