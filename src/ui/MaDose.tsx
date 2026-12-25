import { useState } from 'react'
import { exerciceParId } from '../data'
import type { Exercice } from '../data/types'
import { annonce, blocDe, CRAN_MAX, CRAN_MIN, doser, seNote } from '../logic/effort'
import { chargerEfforts, enregistrerEffort } from '../storage/efforts'
import Icone from './Icone'
import { dosageBloc, freine } from './textes'

/** La dose personnelle : elle suit les réponses données pendant les séances, et se règle aussi à la main. */
export default function MaDose({ ex }: { ex: Exercice }) {
  const [suivi, setSuivi] = useState(() => chargerEfforts()[ex.id])
  const [suite, setSuite] = useState<string>()
  if (!seNote(ex)) return null
  const cran = suivi?.cran ?? 0
  const b = doser({ ...blocDe(ex), ...(ex.charge ? { charge: ex.charge } : {}) }, ex, cran)
  const regler = (vers: number) => {
    setSuite(suivi ? annonce(ex, cran, vers, (id) => exerciceParId.get(id)?.nom) : undefined)
    setSuivi(enregistrerEffort(ex.id, { cran: vers, biens: 0 })[ex.id])
  }
  return (
    <div className="ma-dose">
      <div>
        <span className="discret">{suivi ? 'Ma dose' : 'Ma dose de départ'}</span>
        <strong>{dosageBloc(b)}</strong>
        {b.plusLourd && <span className="note">Un peu plus lourd que d'habitude</span>}
        {freine(b, ex) && <span className="note">Descends en {b.tempo! - 1} secondes</span>}
      </div>
      <div className="plus-moins">
        <button className="rond" disabled={cran <= CRAN_MIN} onClick={() => regler(cran - 1)} aria-label="Dose plus facile"><Icone nom="moins" /></button>
        <button className="rond" disabled={cran >= CRAN_MAX} onClick={() => regler(cran + 1)} aria-label="Dose plus dure"><Icone nom="plus" /></button>
      </div>
      {suite && suivi && <p className="discret" role="status">{suite}</p>}
      {ex.exigeant && !suivi && (
        <p>
          <span className="discret">Demande déjà de la force : l'appli le proposera quand la version plus facile sera acquise.</span>
          <button className="puce" onClick={() => regler(0)}>Je sais déjà le faire</button>
        </p>
      )}
    </div>
  )
}
