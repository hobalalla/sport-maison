import { useEffect, useMemo, useState } from 'react'
import { exercices, materiels, muscles } from '../data'
import { CATEGORIES, NIVEAUX, ZONES, type Zone } from '../data/types'
import { FILTRES_VIDES, filtrer, type Filtres } from '../logic/filtres'
import { chargerReglages, enregistrerReglages } from '../storage/reglages'
import { lien } from './useRoute'
import Vignette from './Vignette'
import { materielTexte, nomMuscle } from './textes'

function Puces<T extends string>(props: {
  libelle: string
  valeurs: readonly T[]
  choix: readonly T[]
  onChoix: (v: T[]) => void
  /** plusieurs réponses à la fois */
  multi?: boolean
}) {
  return (
    <div className="groupe-filtre" role="group" aria-label={props.libelle}>
      <span className="libelle">{props.libelle}</span>
      <div className="puces">
        <button className={props.choix.length === 0 ? 'puce on' : 'puce'} aria-pressed={props.choix.length === 0} onClick={() => props.onChoix([])}>
          Tous
        </button>
        {props.valeurs.map((v) => {
          const on = props.choix.includes(v)
          const suite = on ? props.choix.filter((x) => x !== v) : props.multi ? [...props.choix, v] : [v]
          return (
            <button key={v} className={on ? 'puce on' : 'puce'} aria-pressed={on} onClick={() => props.onChoix(suite)}>
              {v}
            </button>
          )
        })}
      </div>
    </div>
  )
}

export default function Catalogue() {
  const [f, setF] = useState<Filtres>(chargerReglages)
  useEffect(() => enregistrerReglages(f), [f])
  const maj = (p: Partial<Filtres>) => setF((ancien) => ({ ...ancien, ...p }))

  const liste = useMemo(() => filtrer(exercices, f, materiels, muscles), [f])
  const aCocher = materiels.filter((m) => m.disponibleV1 && !m.toujoursDisponible)
  const zones = Object.keys(ZONES) as Zone[]
  const nbFiltres = [f.categorie, f.niveaux.length, f.muscle].filter(Boolean).length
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
        <p className="aide">Mur et chaise sont toujours comptés comme disponibles. Un banc inclinable sert aussi de banc plat.</p>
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
        <Puces libelle="Catégorie" valeurs={CATEGORIES} choix={f.categorie ? [f.categorie] : []} onChoix={([v]) => maj({ categorie: v ?? null })} />
        <Puces libelle="Niveau" valeurs={NIVEAUX} multi choix={f.niveaux} onChoix={(v) => maj({ niveaux: v })} />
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
              <Vignette id={ex.id} />
              <h2>{ex.nom}</h2>
              <div className="etiquettes">
                <span className={`etiquette cat-${ex.categorie.replace(/\s/g, '').toLowerCase()}`}>{ex.categorie}</span>
                <span className="etiquette">{ex.niveau}</span>
                {ex.adapte && <span className="etiquette adapte">Sans banc</span>}
              </div>
              <p className="muscles">{ex.musclesPrincipaux.map(nomMuscle).join(', ')}</p>
              <p className="materiel">{materielTexte(ex.materiel, ex.materielOptionnel)}</p>
            </a>
          </li>
        ))}
      </ul>
      {liste.length === 0 && <p className="vide">Aucun exercice ne correspond. Essaie d'effacer les filtres ou de cocher plus de matériel.</p>}
    </section>
  )
}
