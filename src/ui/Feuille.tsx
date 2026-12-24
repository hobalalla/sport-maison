import { useEffect, useRef, type ReactNode } from 'react'
import Icone from './Icone'

/** Panneau qui monte du bas de l'écran. Se ferme en touchant à côté, avec la croix ou le bouton retour. */
export default function Feuille({ titre, fermer, pied, haute, children }: {
  titre: string
  fermer: () => void
  /** boutons toujours visibles en bas du panneau */
  pied?: ReactNode
  /** occupe presque tout l'écran, quel que soit son contenu */
  haute?: boolean
  children: ReactNode
}) {
  const fenetre = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = fenetre.current!
    if (!d.open) d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog
      ref={fenetre}
      className={haute ? 'feuille haute' : 'feuille'}
      aria-label={titre}
      onCancel={(e) => { e.preventDefault(); fermer() }}
      onClick={(e) => e.target === fenetre.current && fermer()}
    >
      <div className="dans-feuille">
        <div className="haut-feuille">
          <h2>{titre}</h2>
          <button className="rond" onClick={fermer} aria-label="Fermer"><Icone nom="croix" /></button>
        </div>
        <div className="defile">{children}</div>
        {pied && <div className="pied-feuille">{pied}</div>}
      </div>
    </dialog>
  )
}
