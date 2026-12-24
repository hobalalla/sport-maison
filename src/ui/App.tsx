import { useEffect, useState } from 'react'
import { lien, useRoute } from './useRoute'
import Catalogue from './Catalogue'
import Fiche from './Fiche'
import Generateur from './Generateur'
import Pompes, { PompesGuidees } from './Pompes'
import SeanceGuidee from './SeanceGuidee'
import { chargerDerniereSeance, enregistrerDerniereSeance } from '../storage/seances'

export default function App() {
  const route = useRoute()
  // la dernière séance préparée est gardée sur l'appareil : on la retrouve même si la page se recharge
  const [seance, setSeance] = useState(chargerDerniereSeance)
  useEffect(() => enregistrerDerniereSeance(seance), [seance])
  if (route.page === 'guidee') return <SeanceGuidee seance={seance} changer={setSeance} />
  if (route.page === 'pompes-guidee') return <PompesGuidees />
  const ongletSeance = route.page === 'seance' || route.page === 'pompes'
  return (
    <>
      <header className="entete">
        <a href={lien.catalogue} className="logo">Sport maison</a>
        <nav>
          <a href={lien.catalogue} className={!ongletSeance ? 'actif' : ''}>Exercices</a>
          <a href={lien.seance} className={ongletSeance ? 'actif' : ''}>Séance</a>
        </nav>
      </header>
      <main className="page">
        {route.page === 'catalogue' && <Catalogue />}
        {route.page === 'exercice' && <Fiche key={route.id} id={route.id} />}
        {route.page === 'pompes' && <Pompes />}
        {route.page === 'seance' && <Generateur seance={seance} setSeance={setSeance} />}
      </main>
    </>
  )
}
