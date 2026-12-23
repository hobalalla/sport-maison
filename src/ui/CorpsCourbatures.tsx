import { useRef, useState, type MouseEvent } from 'react'
import { muscles } from '../data'
import zonesJson from '../data/corps-zones.json'
import { ZONES, type Zone } from '../data/types'
import { suivante, type Courbatures } from '../logic/courbatures'
import { nomMuscle } from './textes'

type Cote = 'face' | 'dos'
const zones = zonesJson as { largeur: number; hauteur: number } & Record<Cote, Record<string, string>>
const COTES: [Cote, string][] = [['face', 'Face'], ['dos', 'Dos']]
const NIVEAU = { legere: 'légère', forte: 'forte' } as const

/** Le corps vu d'un côté ; les zones choisies sont colorées. */
function Corps({ cote, courbatures, onZone }: { cote: Cote; courbatures: Courbatures; onZone?: (muscle: string) => void }) {
  const svg = useRef<SVGSVGElement>(null)

  // un doigt est large : si on touche à côté, on prend la zone la plus proche
  const toucher = (e: MouseEvent) => {
    const s = svg.current
    const matrice = s?.getScreenCTM()
    if (!s || !matrice || !onZone) return
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrice.inverse())
    const chemins = [...s.querySelectorAll<SVGPathElement>('path[data-muscle]')]
    for (let r = 0; r <= 20; r += 4) {
      const pas = r === 0 ? 1 : 12
      for (let k = 0; k < pas; k++) {
        const a = (k * 2 * Math.PI) / pas
        const point = new DOMPoint(p.x + r * Math.cos(a), p.y + r * Math.sin(a))
        const trouve = chemins.find((c) => c.isPointInFill(point))
        if (trouve) return onZone(trouve.dataset.muscle!)
      }
    }
  }

  return (
    <div className={`corps corps-${cote}`}>
      <img src={`${import.meta.env.BASE_URL}corps/${cote}.webp`} alt="" width={zones.largeur} height={zones.hauteur} draggable={false} />
      <svg ref={svg} viewBox={`0 0 ${zones.largeur} ${zones.hauteur}`} aria-hidden="true" onClick={toucher}>
        {Object.entries(zones[cote]).map(([m, d]) => (
          <path key={m} data-muscle={m} d={d} className={courbatures[m] ? `zone ${courbatures[m]}` : 'zone'} />
        ))}
      </svg>
    </div>
  )
}

export default function CorpsCourbatures({ courbatures, setCourbatures, restants, total }: {
  courbatures: Courbatures
  setCourbatures: (c: Courbatures) => void
  restants: number
  total: number
}) {
  const [ouvert, setOuvert] = useState(false)
  const [cote, setCote] = useState<Cote>('face')
  const choisis = Object.entries(courbatures)
  const basculer = (m: string) => setCourbatures(suivante(courbatures, m))

  return (
    <div className="courbatures">
      <button className="tete-courbatures" aria-expanded={ouvert} onClick={() => setOuvert(!ouvert)}>
        <span className="mini-corps">
          <Corps cote="face" courbatures={courbatures} />
          <Corps cote="dos" courbatures={courbatures} />
        </span>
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
          <div className="puces cotes" role="group" aria-label="Côté du corps">
            {COTES.map(([c, nom]) => {
              const n = choisis.filter(([m]) => zones[c][m]).length
              return (
                <button key={c} className={c === cote ? 'puce on' : 'puce'} aria-pressed={c === cote} onClick={() => setCote(c)}>
                  {nom}{n > 0 ? ` (${n})` : ''}
                </button>
              )
            })}
          </div>
          <div className={`deux-corps voir-${cote}`}>
            {COTES.map(([c]) => <Corps key={c} cote={c} courbatures={courbatures} onZone={basculer} />)}
          </div>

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
