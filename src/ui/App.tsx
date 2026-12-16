import { useState } from 'react'
import { lien, useRoute } from './useRoute'
import Catalogue from './Catalogue'
import Fiche from './Fiche'
import Generateur from './Generateur'
import SeanceGuidee from './SeanceGuidee'
import type { Seance } from '../logic/generateur'

export default function App() {
  const route = useRoute()
  // la séance générée reste en mémoire tant que la page est ouverte (rien n'est enregistré)
  const [seance, setSeance] = useState<Seance | null>(null)
  if (route.page === 'guidee') return <SeanceGuidee seance={seance} />
  return (
    <>
      <header className="entete">
        <a href={lien.catalogue} className="logo">Sport maison</a>
        <nav>
          <a href={lien.catalogue} className={route.page !== 'seance' ? 'actif' : ''}>Exercices</a>
          <a href={lien.seance} className={route.page === 'seance' ? 'actif' : ''}>Séance</a>
        </nav>
      </header>
      <main className="page">
        {route.page === 'catalogue' && <Catalogue />}
        {route.page === 'exercice' && <Fiche key={route.id} id={route.id} />}
        {route.page === 'seance' && <Generateur seance={seance} setSeance={setSeance} />}
      </main>
    </>
  )
}
