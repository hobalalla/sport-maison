import { useEffect, useMemo, useState } from 'react'
import { exercices, materiels, muscles } from '../data'
import { CATEGORIES, TECHNIQUES, ZONES, type Zone } from '../data/types'
import { FILTRES_VIDES, filtrer, type Filtres } from '../logic/filtres'
import { chargerReglages, enregistrerReglages } from '../storage/reglages'
import ChoixMateriel, { materielResume } from './ChoixMateriel'
import Feuille from './Feuille'
import Icone from './Icone'
import { nomMuscle, techniqueTexte } from './textes'
import { lien } from './useRoute'
import Vignette from './Vignette'

export default function Catalogue() {
  const [f, setF] = useState<Filtres>(chargerReglages)
  const [ouvert, setOuvert] = useState<'filtres' | 'materiel' | null>(null)
  useEffect(() => enregistrerReglages(f), [f])
  const maj = (p: Partial<Filtres>) => setF((ancien) => ({ ...ancien, ...p }))

  const liste = useMemo(() => filtrer(exercices, f, materiels, muscles), [f])
  const zones = Object.keys(ZONES) as Zone[]
  const nbFiltres = f.techniques.length + (f.muscle ? 1 : 0)
  const compte = `${liste.length} exercice${liste.length > 1 ? 's' : ''}`
  const effacer = () => setF({ ...FILTRES_VIDES, monMateriel: f.monMateriel })

  return (
    <section className="catalogue">
      <header className="tete">
        <h1>Exercices</h1>
        <div className="chercher">
          <label className="recherche">
            <Icone nom="loupe" />
            <input type="search" placeholder="Rechercher" value={f.recherche} onChange={(e) => maj({ recherche: e.target.value })} aria-label="Rechercher un exercice" />
          </label>
          <button className="bouton-leger" onClick={() => setOuvert('filtres')} aria-haspopup="dialog"><Icone nom="filtre" />Filtres{nbFiltres > 0 && <b className="pastille">{nbFiltres}</b>}</button>
        </div>
        <div className="puces defilantes" role="group" aria-label="Catégorie">
          <button className="puce" aria-pressed={!f.categorie} onClick={() => maj({ categorie: null })}>Tous</button>
          {CATEGORIES.map((c) => (
            <button key={c} className="puce" aria-pressed={f.categorie === c} onClick={() => maj({ categorie: f.categorie === c ? null : c })}>{c}</button>
          ))}
        </div>
      </header>
      <div className="panneau">
        <button className="rangee" onClick={() => setOuvert('materiel')} aria-haspopup="dialog">
          <Icone nom="haltere" /><span>{materielResume(f.monMateriel)}</span><Icone nom="suite" taille={18} />
        </button>
        <div className="resume">
          <strong>{compte}</strong>
          {(nbFiltres > 0 || f.categorie || f.recherche) && <button className="bouton-leger" onClick={effacer}>Effacer les filtres</button>}
        </div>
        <ul className="lignes grille">
          {liste.map((ex) => (
            <li key={ex.id}>
              <a className="ligne" href={lien.exercice(ex.id)}>
                <Vignette id={ex.id} />
                <span>
                  <strong>{ex.nom}</strong>
                  <span className="discret">{ex.musclesPrincipaux.map(nomMuscle).join(', ')}</span>
                  <span className="note">{techniqueTexte(ex)}</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
        {liste.length === 0 && <p className="discret centre">Aucun exercice ne correspond. Efface les filtres ou coche plus de matériel.</p>}
      </div>

      {ouvert === 'materiel' && (
        <Feuille titre="Mon matériel" fermer={() => setOuvert(null)} pied={<button className="bouton" onClick={() => setOuvert(null)}>Voir les {compte}</button>}>
          <ChoixMateriel monMateriel={f.monMateriel} setMonMateriel={(monMateriel) => maj({ monMateriel })} />
        </Feuille>
      )}
      {ouvert === 'filtres' && (
        <Feuille titre="Filtres" fermer={() => setOuvert(null)} pied={<button className="bouton" onClick={() => setOuvert(null)}>Voir les {compte}</button>}>
          <h3>Technique du mouvement (une ou plusieurs)</h3>
          <div className="puces">
            {TECHNIQUES.map((n) => {
              const on = f.techniques.includes(n)
              return <button key={n} className="puce" aria-pressed={on} onClick={() => maj({ techniques: on ? f.techniques.filter((x) => x !== n) : [...f.techniques, n] })}>{n}</button>
            })}
          </div>
          <h3><label htmlFor="filtre-muscle">Muscles</label></h3>
          <select id="filtre-muscle" value={f.muscle ?? ''} onChange={(e) => maj({ muscle: e.target.value || null })}>
            <option value="">Tous les muscles</option>
            {zones.map((z) => (
              <optgroup key={z} label={ZONES[z]}>
                <option value={`zone:${z}`}>{ZONES[z]} (tout)</option>
                {muscles.filter((m) => m.zone === z).map((m) => <option key={m.id} value={m.id}>{m.nom}</option>)}
              </optgroup>
            ))}
          </select>
        </Feuille>
      )}
    </section>
  )
}
