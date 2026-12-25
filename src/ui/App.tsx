import { useEffect, useState } from 'react'
import { solderEnCours } from '../storage/journal'
import { chargerDerniereSeance, enregistrerDerniereSeance } from '../storage/seances'
import Catalogue from './Catalogue'
import Fiche from './Fiche'
import Icone, { type NomIcone } from './Icone'
import Plan from './Plan'
import Pompes, { PompesGuidees } from './Pompes'
import PreparerSeance from './PreparerSeance'
import SeanceGuidee from './SeanceGuidee'
import Semaine from './Semaine'
import { lien, useRoute, type Route } from './useRoute'

// une séance oubliée en route la veille compte quand même si elle était assez avancée
solderEnCours('libre')
solderEnCours('pompes')

const ONGLETS: { nom: string; icone: NomIcone; adresse: string; pages: Route['page'][] }[] = [
  { nom: 'Séance', icone: 'chrono', adresse: lien.seance, pages: ['seance', 'plan'] },
  { nom: 'Ma semaine', icone: 'semaine', adresse: lien.semaine, pages: ['semaine'] },
  { nom: 'Pompes', icone: 'escalier', adresse: lien.pompes, pages: ['pompes'] },
  { nom: 'Exercices', icone: 'liste', adresse: lien.catalogue, pages: ['catalogue', 'exercice'] },
]

export default function App() {
  const route = useRoute()
  // la dernière séance préparée est gardée sur l'appareil : on la retrouve même si la page se recharge
  const [seance, setSeance] = useState(chargerDerniereSeance)
  useEffect(() => enregistrerDerniereSeance(seance), [seance])
  if (route.page === 'guidee') return <SeanceGuidee seance={seance} changer={setSeance} />
  if (route.page === 'pompes-guidee') return <PompesGuidees />
  return (
    <>
      <main className="ecran" key={route.page === 'exercice' ? route.id : route.page}>
        {route.page === 'seance' && <PreparerSeance seance={seance} setSeance={setSeance} />}
        {route.page === 'plan' && <Plan seance={seance} setSeance={setSeance} />}
        {route.page === 'semaine' && <Semaine />}
        {route.page === 'pompes' && <Pompes />}
        {route.page === 'catalogue' && <Catalogue />}
        {route.page === 'exercice' && <Fiche key={route.id} id={route.id} />}
      </main>
      <nav className="navigation" aria-label="Menu principal">
        {ONGLETS.map((o) => (
          <a key={o.nom} href={o.adresse} aria-current={o.pages.includes(route.page) ? 'page' : undefined}>
            <span><Icone nom={o.icone} /></span>
            {o.nom}
          </a>
        ))}
      </nav>
    </>
  )
}
