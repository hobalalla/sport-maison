import { lien, useRoute } from './useRoute'
import Catalogue from './Catalogue'

export default function App() {
  const route = useRoute()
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
        {route.page === 'exercice' && <p>Fiche à venir.</p>}
        {route.page === 'seance' && <p>Séance à venir.</p>}
      </main>
    </>
  )
}
