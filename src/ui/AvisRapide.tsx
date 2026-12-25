import { AVIS, type Avis } from '../logic/effort'

/** « Trop facile, bien, trop dur » : un seul appui, jamais obligatoire. */
export default function AvisRapide({ nom, avis, choisir, suite }: {
  /** exercice concerné, quand ce n'est pas celui affiché */
  nom?: string
  avis?: Avis
  choisir: (a: Avis) => void
  /** ce qui changera la prochaine fois */
  suite?: string
}) {
  return (
    <div className="avis" role="group" aria-label={`C'était comment${nom ? `, ${nom}` : ''} ?`}>
      <p className="discret" role="status">{suite ?? (nom ? `${nom} : c'était comment ?` : 'C\'était comment ?')}</p>
      <div>
        {(Object.keys(AVIS) as Avis[]).map((a) => (
          <button key={a} className="puce" aria-pressed={a === avis} onClick={() => choisir(a)}>{AVIS[a]}</button>
        ))}
      </div>
    </div>
  )
}
