import { jourDe, jourTexte, plusJours, type Jour } from '../logic/dates'

const PROCHES = ['Aujourd\'hui', 'Hier', 'Avant-hier']

/** Le jour de la séance : un appui pour les derniers jours, le calendrier pour les autres. */
export default function ChoixJour({ jour, choisir }: { jour: Jour; choisir: (j: Jour) => void }) {
  const aujourdhui = jourDe()
  const proches = PROCHES.map((nom, i) => ({ nom, j: plusJours(aujourdhui, -i) }))
  const autre = !proches.some((p) => p.j === jour)
  return (
    <div className="puces" role="group" aria-label="Jour de la séance">
      {proches.map((p) => <button key={p.j} className="puce" aria-pressed={p.j === jour} onClick={() => choisir(p.j)}>{p.nom}</button>)}
      <label className={`puce date${autre ? ' choisie' : ''}`}>
        {autre ? jourTexte(jour, { weekday: 'short', day: 'numeric', month: 'short' }) : 'Autre jour'}
        <input type="date" value={jour} max={aujourdhui} aria-label="Autre jour" onClick={(e) => e.currentTarget.showPicker?.()} onChange={(e) => e.target.value && e.target.value <= aujourdhui && choisir(e.target.value)} />
      </label>
    </div>
  )
}
