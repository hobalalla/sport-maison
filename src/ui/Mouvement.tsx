import { useEffect, useState } from 'react'
import { animation3DPrete, chargerAnimation3D } from './prechargement'
import Vignette from './Vignette'

export type ModeAnimation = 'complet' | 'compact' | 'apercu3d'

/** Le mouvement animé ; l'image fixe le remplace le temps que la 3D arrive (ou si elle n'arrive pas). */
export default function Mouvement({ id, mode = 'complet' }: { id: string; mode?: ModeAnimation }) {
  const [module, setModule] = useState(animation3DPrete)
  useEffect(() => {
    if (module) return
    let la = true
    chargerAnimation3D().then((m) => la && setModule(m)).catch(() => {})
    return () => { la = false }
  }, [module])
  if (module) return <module.default key={id} id={id} mode={mode} />
  return (
    <div className={`anim3d ${mode}`}>
      <div className="scene3d"><Vignette id={id} className="affiche3d" /></div>
    </div>
  )
}
