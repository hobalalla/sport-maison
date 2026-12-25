import { useEffect, useState } from 'react'
import { exerciceParId } from '../data'
import type { Faute } from '../data/fautes'
import { animation3DPrete, chargerAnimation3D } from './prechargement'
import Vignette from './Vignette'

/**
 * complet : fiche exercice ; compact : pendant l'effort ; apercu3d : petite fenêtre ;
 * lecture : consignes entières sous le mannequin ralenti, la ligne du moment s'éclaire
 */
export type ModeAnimation = 'complet' | 'compact' | 'apercu3d' | 'lecture'

/** Le mouvement animé ; l'image fixe le remplace le temps que la 3D arrive (ou si elle n'arrive pas). */
export default function Mouvement({ id, mode = 'complet', fautes, faute, choisirFaute }: {
  id: string
  mode?: ModeAnimation
  /** erreurs que l'on peut montrer sur le mannequin, et celle qui est affichée */
  fautes?: Faute[]
  faute?: Faute | null
  choisirFaute?: (f: Faute | null) => void
}) {
  const [module, setModule] = useState(animation3DPrete)
  useEffect(() => {
    if (module) return
    let la = true
    chargerAnimation3D().then((m) => la && setModule(m)).catch(() => {})
    return () => { la = false }
  }, [module])
  if (module) return <module.default key={id} id={id} mode={mode} fautes={fautes} faute={faute} choisirFaute={choisirFaute} />
  return (
    <div className={`anim3d ${mode}`}>
      <div className="scene3d"><Vignette id={id} className="affiche3d" /></div>
      {mode === 'lecture' && <ol className="consignes">{exerciceParId.get(id)!.execution.map((t) => <li key={t}>{t}</li>)}</ol>}
    </div>
  )
}
