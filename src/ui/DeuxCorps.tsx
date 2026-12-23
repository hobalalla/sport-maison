import { useRef, type MouseEvent } from 'react'
import zonesJson from '../data/corps-zones.json'

type Cote = 'face' | 'dos'
const zones = zonesJson as { largeur: number; hauteur: number } & Record<Cote, Record<string, string>>
const COTES: [Cote, string][] = [['face', 'Face'], ['dos', 'Dos']]
// le dessin sans ses marges : le corps est plus grand à l'écran
const CADRE = '18 14 264 516'

interface Props {
  /** classe de couleur de chaque muscle : « legere » (orange), « forte » (rouge) ; absent : gris */
  couleurs: Record<string, string | undefined>
  onZone?: (muscle: string) => void
  /** muscle entouré */
  choisi?: string | null
}

function Corps({ cote, couleurs, onZone, choisi }: Props & { cote: Cote }) {
  const svg = useRef<SVGSVGElement>(null)

  // un doigt est large : si on touche à côté, on prend la zone la plus proche
  const toucher = (e: MouseEvent) => {
    const s = svg.current
    const matrice = s?.getScreenCTM()
    if (!s || !matrice || !onZone) return
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrice.inverse())
    const chemins = [...s.querySelectorAll<SVGPathElement>('path[data-muscle]')]
    const rayon = Math.max(16, 16 / matrice.a) // au moins 16 pixels à l'écran
    for (let r = 0; r <= rayon; r += 3) {
      const pas = r === 0 ? 1 : 16
      for (let k = 0; k < pas; k++) {
        const a = (k * 2 * Math.PI) / pas
        const point = new DOMPoint(p.x + r * Math.cos(a), p.y + r * Math.sin(a))
        const trouve = chemins.find((c) => c.isPointInFill(point))
        if (trouve) return onZone(trouve.dataset.muscle!)
      }
    }
  }

  return (
    <svg ref={svg} className={`corps corps-${cote}`} viewBox={CADRE} aria-hidden="true" onClick={onZone && toucher}>
      <image href={`${import.meta.env.BASE_URL}corps/${cote}.webp`} width={zones.largeur} height={zones.hauteur} />
      {Object.entries(zones[cote]).map(([m, d]) => (
        <path key={m} data-muscle={m} d={d} className={`zone ${couleurs[m] ?? ''} ${m === choisi ? 'choisi' : ''}`} />
      ))}
    </svg>
  )
}

/** Le corps de face et de dos, côte à côte. Chaque muscle se touche aussi dans une liste : le dessin est un raccourci. */
export default function DeuxCorps({ mini, ...props }: Props & { mini?: boolean }) {
  return (
    <div className={mini ? 'mini-corps' : 'deux-corps'}>
      {COTES.map(([c, nom]) => (
        <figure key={c}>
          <Corps cote={c} {...props} />
          {!mini && <figcaption>{nom}</figcaption>}
        </figure>
      ))}
    </div>
  )
}
