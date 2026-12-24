import { exerciceParId } from '../data'
import type { Statut, Variante } from '../data/types'
import { lien } from './useRoute'
import Icone from './Icone'
import Mouvement from './Mouvement'
import { bancTexte, dosageTexte, materielTexte, NOM_CHARGE, nomMuscle } from './textes'

function BlocVariante({ titre, v }: { titre: string; v: Variante | null }) {
  if (!v) return null
  if ('id' in v) {
    const cible = exerciceParId.get(v.id)
    return (
      <a className="variante cliquable" href={lien.exercice(v.id)}>
        <span className="discret">{titre}</span>
        <strong>{cible?.nom ?? v.id}</strong>
        <Icone nom="suite" taille={18} />
      </a>
    )
  }
  return (
    <div className="variante">
      <span className="discret">{titre}</span>
      <p>{v.texte}</p>
    </div>
  )
}

function Badge({ quoi, statut }: { quoi: string; statut: Statut }) {
  return <span className={statut === 'validée' ? 'statut ok' : 'statut'}>{quoi} : {statut}</span>
}

/** Page d'avant (séance ou liste) ; la liste si on arrive directement ici. */
function revenir() {
  if (history.length > 1) history.back()
  else window.location.hash = lien.catalogue
}

export default function Fiche({ id }: { id: string }) {
  const ex = exerciceParId.get(id)
  if (!ex) {
    return (
      <section className="page-vide">
        <p>Cet exercice n'existe pas.</p>
        <a className="bouton" href={lien.catalogue}>Voir les exercices</a>
      </section>
    )
  }
  return (
    <article className="fiche">
      <header className="heros heros-3d">
        <div className="outils">
          <button className="rond" onClick={revenir} aria-label="Revenir"><Icone nom="retour" /></button>
        </div>
        <h1>{ex.nom}</h1>
        <p className="sous-titre">{ex.categorie}, {ex.niveau.toLowerCase()}{ex.impact ? ', avec sauts' : ''}{ex.adapte ? ', version sans banc' : ''}</p>
        <Mouvement key={ex.id} id={ex.id} />
      </header>
      <div className="panneau">
        <p className="a-retenir"><Icone nom="coche" /><span>{ex.essentiel}</span></p>
        <dl className="infos">
          <div><dt>Muscles principaux</dt><dd>{ex.musclesPrincipaux.map(nomMuscle).join(', ')}</dd></div>
          {ex.musclesSecondaires.length > 0 && (
            <div><dt>Muscles qui aident</dt><dd>{ex.musclesSecondaires.map(nomMuscle).join(', ')}</dd></div>
          )}
          <div><dt>Matériel</dt><dd>{materielTexte(ex.materiel, ex.materielOptionnel)}</dd></div>
          {bancTexte(ex) && (
            <div>
              <dt>Réglage du banc</dt>
              <dd>{bancTexte(ex)!.replace('Banc : c', 'C')} <span className="discret">sur 9, en comptant depuis le dossier le plus droit</span></dd>
            </div>
          )}
          {ex.charge && <div><dt>Poids conseillé</dt><dd>Haltères {NOM_CHARGE[ex.charge]}</dd></div>}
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
        </div>

        <div className="statuts">
          <Badge quoi="Consignes" statut={ex.statutTextes} />
          <Badge quoi="Animation" statut={ex.statutAnimation} />
        </div>
      </div>
    </article>
  )
}
