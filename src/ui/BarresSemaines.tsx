import { jourTexte, type Jour } from '../logic/dates'
import type { Semaine } from '../logic/journal'

/** Les 8 dernières semaines : une barre par semaine, on en touche une pour la voir en détail. */
export default function BarresSemaines({ semaines, choisie, choisir, rythme }: {
  semaines: Semaine[]
  choisie: Jour
  choisir: (lundi: Jour) => void
  /** séances par semaine voulues : ligne en pointillés */
  rythme?: number
}) {
  const max = Math.max(4, rythme ?? 0, ...semaines.map((s) => s.seances.length))
  return (
    <div className="barres">
      {rythme && <p className="repere" style={{ bottom: `calc(var(--pied) + (100% - var(--pied) - var(--tete)) * ${rythme / max})` }}><span>mon rythme : {rythme}</span></p>}
      {semaines.map((s, i) => {
        const n = s.seances.length
        const actuelle = i === semaines.length - 1
        return (
          <button key={s.lundi} aria-pressed={s.lundi === choisie} onClick={() => choisir(s.lundi)}
            aria-label={`${actuelle ? 'Cette semaine' : `Semaine du ${jourTexte(s.lundi, { day: 'numeric', month: 'long' })}`} : ${n === 0 ? 'aucune séance' : `${n} séance${n > 1 ? 's' : ''}`}`}>
            <span className="colonne"><b>{n || ''}</b><i style={{ height: `calc((100% - var(--tete)) * ${n / max})` }} /></span>
            <small>{jourTexte(s.lundi, { day: 'numeric', month: 'numeric' })}</small>
          </button>
        )
      })}
    </div>
  )
}
