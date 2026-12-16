import { lazy, Suspense } from 'react'
import { exerciceParId } from '../data'
import type { Statut, Variante } from '../data/types'
import { lien } from './useRoute'
import { dosageTexte, materielTexte, nomMuscle } from './textes'

// La 3D (Three.js) n'est chargée que sur les fiches qui en ont besoin
const Animation3D = lazy(() => import('./Animation3D'))

function BlocVariante({ titre, v }: { titre: string; v: Variante | null }) {
  if (!v) return null
  if ('id' in v) {
    const cible = exerciceParId.get(v.id)
    return (
      <a className="variante cliquable" href={lien.exercice(v.id)}>
        <span className="libelle">{titre}</span>
        <strong>{cible?.nom ?? v.id} →</strong>
      </a>
    )
  }
  return (
    <div className="variante">
      <span className="libelle">{titre}</span>
      <p>{v.texte}</p>
    </div>
  )
}

function Badge({ quoi, statut }: { quoi: string; statut: Statut }) {
  return <span className={statut === 'validée' ? 'statut ok' : 'statut'}>{quoi} : {statut}</span>
}

export default function Fiche({ id }: { id: string }) {
  const ex = exerciceParId.get(id)
  if (!ex) {
    return (
      <section>
        <p>Cet exercice n'existe pas.</p>
        <a href={lien.catalogue}>← Retour au catalogue</a>
      </section>
    )
  }
  return (
    <article className="fiche">
      <a className="retour" href={lien.catalogue}>← Exercices</a>
      <h1>{ex.nom}</h1>
      <div className="etiquettes">
        <span className={`etiquette cat-${ex.categorie.replace(/\s/g, '').toLowerCase()}`}>{ex.categorie}</span>
        <span className="etiquette">{ex.niveau}</span>
        {ex.adapte && <span className="etiquette adapte">Adapté au sol en attendant le banc</span>}
        {ex.impact && <span className="etiquette">Avec sauts</span>}
      </div>

      {ex.animation ? (
        <Suspense fallback={<div className="anim-absente">Chargement de la 3D…</div>}>
          <Animation3D anim={ex.animation} principaux={ex.musclesPrincipaux} />
        </Suspense>
      ) : (
        <div className="anim-absente">Animation 3D à venir</div>
      )}

      <dl className="infos">
        <div><dt>Muscles principaux</dt><dd>{ex.musclesPrincipaux.map(nomMuscle).join(', ')}</dd></div>
        {ex.musclesSecondaires.length > 0 && (
          <div><dt>Muscles secondaires</dt><dd>{ex.musclesSecondaires.map(nomMuscle).join(', ')}</dd></div>
        )}
        <div><dt>Matériel</dt><dd>{materielTexte(ex.materiel, ex.materielOptionnel)}</dd></div>
        <div><dt>Conseillé pour débuter</dt><dd>{dosageTexte(ex.dosageDebutant)}</dd></div>
      </dl>

      <h2>Position de départ</h2>
      <p>{ex.depart}</p>

      <h2>Exécution</h2>
      <ol className="etapes">
        {ex.execution.map((e, i) => <li key={i}>{e}</li>)}
      </ol>

      <h2>Respiration</h2>
      <p>{ex.respiration}</p>

      <h2>Points d'attention</h2>
      <ul className="erreurs">
        {ex.erreurs.map((e, i) => <li key={i}>{e}</li>)}
      </ul>

      <h2>Variantes</h2>
      <div className="variantes">
        <BlocVariante titre="Plus facile" v={ex.plusFacile} />
        <BlocVariante titre="Plus dur" v={ex.plusDur} />
        {!ex.plusFacile && <p className="aide">Pas de variante plus facile : c'est déjà la version la plus simple.</p>}
      </div>

      <div className="statuts">
        <Badge quoi="Consignes" statut={ex.statutTextes} />
        <Badge quoi="Animation" statut={ex.statutAnimation} />
      </div>
    </article>
  )
}
