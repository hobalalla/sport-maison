const blocs = [
  { titre: 'Catalogue', texte: 'Tous les exercices, filtrés selon ton matériel.' },
  { titre: 'Fiches', texte: 'Consignes, erreurs fréquentes et animation 3D.' },
  { titre: 'Séance', texte: 'Une séance générée et guidée, avec minuteur et voix.' },
]

export default function App() {
  return (
    <main className="accueil">
      <h1>Sport maison</h1>
      <p className="sous-titre">Haltères, tapis ou rien du tout : on bouge à la maison.</p>
      <ul className="blocs">
        {blocs.map((b) => (
          <li key={b.titre}>
            <h2>{b.titre}</h2>
            <p>{b.texte}</p>
            <span className="bientot">Bientôt</span>
          </li>
        ))}
      </ul>
      <p className="version">Version 0.1 · étape 1 : mise en place</p>
    </main>
  )
}
