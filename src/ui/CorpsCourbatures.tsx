import { useState } from 'react'
import { muscles } from '../data'
import { ZONES, type Zone } from '../data/types'
import { suivante, type Courbatures } from '../logic/courbatures'
import DeuxCorps from './DeuxCorps'
import { nomMuscle } from './textes'

const NIVEAU = { legere: 'légère', forte: 'forte' } as const

export default function CorpsCourbatures({ courbatures, setCourbatures, restants, total }: {
  courbatures: Courbatures
  setCourbatures: (c: Courbatures) => void
  restants: number
  total: number
}) {
  const [ouvert, setOuvert] = useState(false)
  const choisis = Object.entries(courbatures)
  const basculer = (m: string) => setCourbatures(suivante(courbatures, m))

  return (
    <div className="courbatures">
      <button className="tete-courbatures" aria-expanded={ouvert} onClick={() => setOuvert(!ouvert)}>
        <DeuxCorps mini couleurs={courbatures} />
        <span>
          <strong>Des courbatures aujourd'hui ?</strong>
          <span className="aide">
            {choisis.length === 0 ? "Touche ici pour choisir les muscles à laisser tranquilles." : choisis.map(([m]) => nomMuscle(m)).join(', ')}
          </span>
        </span>
        <span aria-hidden="true">{ouvert ? '▴' : '▾'}</span>
      </button>

      {ouvert && (
        <div className="choix-courbatures">
          <p className="aide">
            Touche un muscle : <b className="point legere" /> légère, une deuxième fois : <b className="point forte" /> forte, une troisième fois : rien.
          </p>
          <DeuxCorps couleurs={courbatures} onZone={basculer} />
          <p className="compte" aria-live="polite">
            <strong>{restants}</strong> exercice{restants > 1 ? 's' : ''} possible{restants > 1 ? 's' : ''} sur {total}
          </p>
          {choisis.length > 0 && (
            <div className="puces">
              {choisis.map(([m, n]) => (
                <button key={m} className={`puce choisie ${n}`} onClick={() => { const { [m]: _, ...reste } = courbatures; setCourbatures(reste) }} aria-label={`Retirer ${nomMuscle(m)}`}>
                  {nomMuscle(m)} · {NIVEAU[n]} ✕
                </button>
              ))}
              <button className="lien-bouton" onClick={() => setCourbatures({})}>Tout effacer</button>
            </div>
          )}
          <p className="aide">
            Légère : on évite les exercices où ce muscle fait le gros du travail. Forte : on évite aussi ceux où il aide. Une douleur vive ou dans une articulation n'est pas une courbature : repose-toi et demande un avis médical.
          </p>
          <details>
            <summary>Choisir dans une liste</summary>
            {(Object.keys(ZONES) as Zone[]).map((z) => (
              <div key={z} className="groupe-filtre">
                <span className="libelle">{ZONES[z]}</span>
                <div className="puces">
                  {muscles.filter((m) => m.zone === z).map((m) => {
                    const n = courbatures[m.id]
                    return (
                      <button key={m.id} className={n ? `puce choisie ${n}` : 'puce'} aria-pressed={!!n} onClick={() => basculer(m.id)}>
                        {m.nom}{n ? ` · ${NIVEAU[n]}` : ''}
                      </button>
                    )
                  })}
                </div>
              </div>
            ))}
          </details>
        </div>
      )}
    </div>
  )
}
