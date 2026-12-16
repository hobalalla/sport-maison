import { useEffect, useMemo, useState } from 'react'
import { exercices, materielParId, materiels, muscleParId, muscles } from '../data'
import { CATEGORIES, NIVEAUX, ZONES, type Zone } from '../data/types'
import { FILTRES_VIDES, filtrer, type Filtres } from '../logic/filtres'
import { chargerReglages, enregistrerReglages } from '../storage/reglages'
import { lien } from './useRoute'

function Puces<T extends string>(props: {
  libelle: string
  valeurs: readonly T[]
  choix: T | null
  onChoix: (v: T | null) => void
}) {
  return (
    <div className="groupe-filtre" role="group" aria-label={props.libelle}>
      <span className="libelle">{props.libelle}</span>
      <div className="puces">
        <button className={props.choix === null ? 'puce on' : 'puce'} onClick={() => props.onChoix(null)}>
          Tous
        </button>
        {props.valeurs.map((v) => (
          <button key={v} className={props.choix === v ? 'puce on' : 'puce'} onClick={() => props.onChoix(v)}>
            {v}
          </button>
        ))}
      </div>
    </div>
  )
}

export function materielTexte(ids: string[], optionnel: string[]): string {
  const noms = ids.map((m) => materielParId.get(m)?.nom ?? m)
  const opt = optionnel.map((m) => (materielParId.get(m)?.nom ?? m).toLowerCase())
  if (noms.length === 0) return opt.length ? `Aucun ou ${opt.join(', ')}` : 'Sans matériel'
  return noms.join(', ') + (opt.length ? ` (+ ${opt.join(', ')} possible)` : '')
}

export default function Catalogue() {
  const [f, setF] = useState<Filtres>(chargerReglages)
  useEffect(() => enregistrerReglages(f), [f])
  const maj = (p: Partial<Filtres>) => setF((ancien) => ({ ...ancien, ...p }))

  const liste = useMemo(() => filtrer(exercices, f, materiels, muscles), [f])
  const aCocher = materiels.filter((m) => m.disponibleV1 && !m.toujoursDisponible)
  const zones = Object.keys(ZONES) as Zone[]
  const nbFiltres = [f.categorie, f.niveau, f.muscle].filter(Boolean).length
  const filtresActifs = nbFiltres > 0 || f.recherche

  return (
    <section>
      <div className="mon-materiel">
        <span className="libelle">Mon matériel</span>
        <div className="puces">
          {aCocher.map((m) => {
            const coche = f.monMateriel.includes(m.id)
            return (
              <label key={m.id} className={coche ? 'puce case on' : 'puce case'}>
                <input
                  type="checkbox"
                  checked={coche}
                  onChange={() =>
                    maj({ monMateriel: coche ? f.monMateriel.filter((x) => x !== m.id) : [...f.monMateriel, m.id] })
                  }
                />
                {coche ? '✓ ' : ''}
                {m.nom}
              </label>
            )
          })}
        </div>
        <p className="aide">Mur et chaise sont toujours comptés comme disponibles. Banc, kettlebell et élastiques arrivent bientôt.</p>
      </div>

      <input
        type="search"
        className="recherche"
        placeholder="Rechercher un exercice"
        value={f.recherche}
        onChange={(e) => maj({ recherche: e.target.value })}
        aria-label="Rechercher un exercice"
      />

      <details className="filtres">
        <summary>Filtres{nbFiltres > 0 ? ` (${nbFiltres} actif${nbFiltres > 1 ? 's' : ''})` : ''}</summary>
        <Puces libelle="Catégorie" valeurs={CATEGORIES} choix={f.categorie} onChoix={(v) => maj({ categorie: v })} />
        <Puces libelle="Niveau" valeurs={NIVEAUX} choix={f.niveau} onChoix={(v) => maj({ niveau: v })} />
        <div className="groupe-filtre">
          <label className="libelle" htmlFor="filtre-muscle">Muscles</label>
          <select id="filtre-muscle" value={f.muscle ?? ''} onChange={(e) => maj({ muscle: e.target.value || null })}>
            <option value="">Tous les muscles</option>
            {zones.map((z) => (
              <optgroup key={z} label={ZONES[z]}>
                <option value={`zone:${z}`}>{ZONES[z]} (tout)</option>
                {muscles
                  .filter((m) => m.zone === z)
                  .map((m) => (
                    <option key={m.id} value={m.id}>{m.nom}</option>
                  ))}
              </optgroup>
            ))}
          </select>
        </div>
      </details>

      <div className="resume">
        <strong>{liste.length} exercice{liste.length > 1 ? 's' : ''}</strong>
        {filtresActifs && (
          <button className="lien-bouton" onClick={() => setF({ ...FILTRES_VIDES, monMateriel: f.monMateriel })}>
            Effacer les filtres
          </button>
        )}
      </div>

      <ul className="cartes">
        {liste.map((ex) => (
          <li key={ex.id}>
            <a className="carte" href={lien.exercice(ex.id)}>
              <h2>{ex.nom}</h2>
              <div className="etiquettes">
                <span className={`etiquette cat-${ex.categorie.replace(/\s/g, '').toLowerCase()}`}>{ex.categorie}</span>
                <span className="etiquette">{ex.niveau}</span>
                {ex.adapte && <span className="etiquette adapte">Adapté</span>}
              </div>
              <p className="muscles">{ex.musclesPrincipaux.map((m) => muscleParId.get(m)?.nom ?? m).join(', ')}</p>
              <p className="materiel">{materielTexte(ex.materiel, ex.materielOptionnel)}</p>
            </a>
          </li>
        ))}
      </ul>
      {liste.length === 0 && <p className="vide">Aucun exercice ne correspond. Essaie d'effacer les filtres ou de cocher plus de matériel.</p>}
    </section>
  )
}
