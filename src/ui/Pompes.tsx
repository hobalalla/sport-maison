import { useMemo, useState, type ReactNode } from 'react'
import { exerciceParId, exercices, materiels, muscles } from '../data'
import { PALIER_OBJECTIF, PALIERS } from '../data/programmePompes'
import { chargeDepart, dureeSeance } from '../logic/generateur'
import {
  apresSeance, courbaturesGenantes, demarrer, marcheDuJour, paliersPossibles, prochaineSeance, seancePompes,
  type EtatPompes, type Marche, type Ressenti, type SeancePompes,
} from '../logic/programmePompes'
import { chargerCourbatures } from '../storage/courbaturesDuJour'
import { chargerPompes, enregistrerPompes } from '../storage/pompes'
import { chargerReglages } from '../storage/reglages'
import { chargerEnCours, effacerEnCours } from '../storage/seances'
import Apercu from './Apercu'
import SeanceGuidee from './SeanceGuidee'
import { bancTexte, dosageBloc, NOM_REGLAGE, nomCourt, poidsBloc } from './textes'
import { lien } from './useRoute'
import Vignette from './Vignette'

const catalogue = { exercices, materiels, muscles }
const RESSENTI: Record<Ressenti, string> = { facile: 'facile', dur: 'réussi, mais dur', rate: 'pas réussi' }

const objectif = ({ palier, marche }: Marche) => {
  const [s, r] = PALIERS[palier].marches[marche]
  return `${s} × ${r}`
}
const nomExercice = (palier: number) => exerciceParId.get(PALIERS[palier].exercice)!.nom
const jour = (t: number | string) => new Date(t).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })

function ChoixPalier({ actuel, choisir }: { actuel?: number; choisir: (palier: number) => void }) {
  const [paliers] = useState(() => paliersPossibles(chargerReglages().monMateriel, catalogue))
  return (
    <ul className="choix-palier">
      {paliers.map((p) => (
        <li key={p.index}>
          <button onClick={() => choisir(p.index)} aria-pressed={p.index === actuel}>
            <Vignette id={p.exercice} />
            <span><strong>{p.repere}</strong><span className="aide">Palier {p.numero} : {p.titre}</span></span>
          </button>
        </li>
      ))}
    </ul>
  )
}

function Escalier({ e, monMateriel }: { e: EtatPompes; monMateriel: string[] }) {
  return (
    <ol className="escalier" aria-label="Mes paliers">
      {paliersPossibles(monMateriel, catalogue).map((p) => {
        const etat = p.index < e.palier ? 'fait' : p.index === e.palier ? 'ici' : ''
        return (
          <li key={p.index} className={etat} aria-current={etat === 'ici' ? 'step' : undefined}>
            <span className="numero">{etat === 'fait' ? '✓' : p.numero}</span>
            <span className="titre-palier">{p.titre}{p.index === PALIER_OBJECTIF && ' 🎯'}</span>
            {etat === 'ici' && (
              <span className="marches">
                {p.marches.map(([s, r], i) => (
                  <span key={i} className={i < e.marche ? 'fait' : i === e.marche ? 'ici' : ''}>{s}×{r}</span>
                ))}
              </span>
            )}
          </li>
        )
      })}
    </ol>
  )
}

export default function Pompes() {
  const [etat, setEtat] = useState(chargerPompes)
  const [maintenant] = useState(() => Date.now())
  const [monMateriel] = useState(() => chargerReglages().monMateriel)
  const [apercu, setApercu] = useState<string | null>(null)
  const [enCours] = useState(() => chargerEnCours<SeancePompes>('pompes'))
  const garder = (e: EtatPompes) => {
    enregistrerPompes(e)
    setEtat(e)
    window.scrollTo(0, 0)
  }
  const duJour = etat && marcheDuJour(etat, maintenant, monMateriel, catalogue)
  const [palier, marche] = [duJour?.palier, duJour?.marche]
  const seance = useMemo(
    () => (palier === undefined || marche === undefined ? null : seancePompes({ palier, marche }, monMateriel, catalogue)),
    [palier, marche, monMateriel],
  )

  if (!etat || !duJour || !seance) {
    return (
      <section className="pompes">
        <a className="retour" href={lien.seance}>← Séance</a>
        <h1>Objectif pompes</h1>
        <p>Une séance d'environ 20 minutes, à refaire 2 ou 3 fois par semaine. Elle devient plus dure à ton rythme, jusqu'à 10 vraies pompes d'affilée.</p>
        <h2>Où en es-tu ?</h2>
        <p className="aide">Plus on descend dans la liste, plus c'est dur. Choisis la dernière phrase vraie pour toi ; en cas de doute, prends celle d'avant : tu monteras vite.</p>
        <ChoixPalier choisir={(p) => garder(demarrer(p))} />
      </section>
    )
  }

  const numeroPalier = paliersPossibles(monMateriel, catalogue).find((p) => p.index === duJour.palier)!.numero
  const attendre = prochaineSeance(etat, maintenant)
  const genants = courbaturesGenantes(duJour.palier, chargerCourbatures(), catalogue)
  const charge = chargeDepart(seance)
  const roles: Record<string, string> = { [seance.numeroPrincipal]: "L'exercice du jour", [seance.numeroPrincipal + 1]: 'Pour le dos, l\'équilibre des épaules' }
  let numero = 0
  const partie = (titre: string, blocs: typeof seance.corps) => (
    <>
      <h2>{titre}</h2>
      <ol className="liste-plan">
        {blocs.map((b) => {
          const n = ++numero
          const ex = exerciceParId.get(b.exerciceId)!
          return (
            <li key={n} className={n === seance.numeroPrincipal ? 'principal' : ''}>
              <button className="ouvrir-apercu" onClick={() => setApercu(ex.id)} aria-label={`Voir le mouvement : ${ex.nom}`}>
                <Vignette id={ex.id} />
                <span className="nom-plan">{ex.nom}</span>
                <span className="dosage-plan">
                  {dosageBloc(b)}
                  {poidsBloc(b) && <span className="poids-plan">{poidsBloc(b)}</span>}
                  {bancTexte(ex) && <span className="banc-plan">{bancTexte(ex)}</span>}
                  {roles[n] && <span className="role-plan">{roles[n]}</span>}
                </span>
              </button>
            </li>
          )
        })}
      </ol>
    </>
  )

  return (
    <section className="pompes">
      <a className="retour" href={lien.seance}>← Séance</a>
      <h1>Objectif pompes</h1>
      {enCours && (
        <a className="reprendre" href={lien.pompesGo}>
          {enCours.fini ? 'Dis comment s\'est passée ta séance' : 'Reprendre la séance commencée'} <span aria-hidden="true">›</span>
        </a>
      )}
      {duJour.pause > 0 && <p className="alerte">Ta dernière séance date de {duJour.pause} jours : on reprend un peu plus bas, pour repartir en douceur.</p>}
      {attendre && <p className="alerte">Tes muscles récupèrent encore. Prochaine séance conseillée : <strong>{new Date(attendre).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</strong>.</p>}
      {genants.length > 0 && <p className="alerte">Tu as indiqué des courbatures ({genants.map(nomCourt).join(', ')}). Attends qu'elles passent avant cette séance.</p>}

      <div className="objectif-jour">
        <span className="libelle">Aujourd'hui · palier {numeroPalier}, marche {duJour.marche + 1} sur {PALIERS[duJour.palier].marches.length}</span>
        <p className="gros"><strong>{objectif(duJour)}</strong> {nomExercice(duJour.palier).toLowerCase()}</p>
        <p className="aide">Environ {Math.round(dureeSeance(seance) / 60)} min, échauffement compris.</p>
        <a className="bouton-principal lancer" href={lien.pompesGo}>▶ Lancer la séance</a>
      </div>
      {charge && <p className="depart-halteres">Avant de commencer : mets tes haltères en <strong>{NOM_REGLAGE[charge]}</strong>. Aucun changement ensuite.</p>}

      <h2>Mes paliers</h2>
      <Escalier e={{ ...etat, palier: duJour.palier, marche: duJour.marche }} monMateriel={monMateriel} />
      <p className="aide">Après chaque séance, tu dis si c'était facile, dur ou pas réussi : la suivante s'adapte.</p>

      {partie('Échauffement', seance.echauffement)}
      {partie('La séance', seance.corps)}

      {etat.journal.length > 0 && (
        <>
          <h2>Mes séances ({etat.journal.length})</h2>
          <ul className="journal">
            {etat.journal.slice(-6).reverse().map((j) => (
              <li key={j.date}><span>{jour(j.date)}</span><span>{objectif(j)} {nomExercice(j.palier).toLowerCase()}</span><span className="aide">{RESSENTI[j.ressenti]}</span></li>
            ))}
          </ul>
        </>
      )}
      <details className="changer-palier">
        <summary>Changer de palier</summary>
        <ChoixPalier actuel={etat.palier} choisir={(p) => garder({ ...etat, palier: p, marche: 0, durs: 0, rates: 0 })} />
      </details>
      <p className="aide">
        Laisse un jour de repos entre deux séances. Arrête si tu ressens une douleur vive ou dans une articulation, et demande un avis médical si elle revient.
        Ton avancement est gardé seulement sur cet appareil.
      </p>
      {apercu && <Apercu id={apercu} fermer={() => setApercu(null)} />}
    </section>
  )
}

/** La question de fin de séance, qui décide de la suite. */
function Bilan({ faite }: { faite: Marche }) {
  const [resultat, setResultat] = useState<{ avant: EtatPompes; apres: EtatPompes; garde: boolean } | null>(null)
  const repondre = (r: Ressenti) => {
    const avant = resultat?.avant ?? chargerPompes() ?? demarrer(faite.palier)
    const apres = apresSeance(avant, r, faite, Date.now(), chargerReglages().monMateriel, catalogue)
    setResultat({ avant, apres, garde: enregistrerPompes(apres) })
    effacerEnCours('pompes')
  }
  const boutons: [Ressenti, string][] = [
    ['facile', 'Réussi, et j\'en avais encore'],
    ['dur', 'Réussi, mais c\'était dur'],
    ['rate', 'Pas toutes les répétitions'],
  ]
  const choisi = resultat?.apres.journal.at(-1)?.ressenti
  let suite = ''
  if (resultat) {
    const { apres } = resultat
    const mieux = apres.palier > faite.palier || (apres.palier === faite.palier && apres.marche > faite.marche)
    const pareil = apres.palier === faite.palier && apres.marche === faite.marche
    suite = apres.palier > faite.palier ? `Nouveau palier : ${PALIERS[apres.palier].titre} !`
      : mieux ? 'Bravo, tu montes d\'une marche.'
      : !pareil ? 'On redescend d\'une marche pour repartir sur de bonnes bases.'
      : choisi === 'facile' ? 'Tu es tout en haut : continue pour garder ton niveau.'
      : 'On refait la même pour bien l\'installer.'
  }
  const objectifAtteint = resultat && faite.palier === PALIER_OBJECTIF && resultat.apres.palier > PALIER_OBJECTIF
  return (
    <div className="bilan-pompes">
      <h2>{objectif(faite)} {nomExercice(faite.palier).toLowerCase()} : alors ?</h2>
      <div className="reponses">
        {boutons.map(([r, texte]) => (
          <button key={r} className={choisi === r ? 'puce on' : 'puce'} aria-pressed={choisi === r} onClick={() => repondre(r)}>{texte}</button>
        ))}
      </div>
      {resultat && (
        <div role="status">
          {objectifAtteint && <p className="gros">🎯 Objectif atteint : 10 pompes d'affilée !</p>}
          <p>{suite}</p>
          <p>La prochaine fois : <strong>{objectif(resultat.apres)} {nomExercice(resultat.apres.palier).toLowerCase()}</strong>, dans 2 jours au plus tôt.</p>
          {!resultat.garde && <p className="alerte">Ton appareil refuse d'enregistrer l'avancement (navigation privée ?).</p>}
        </div>
      )}
    </div>
  )
}

/** La séance du jour, guidée. Elle reste la même jusqu'à la fin, même quand l'avancement change. */
export function PompesGuidees() {
  const [seance] = useState(() => {
    const e = chargerPompes()
    const { monMateriel } = chargerReglages()
    const duJour = e && marcheDuJour(e, Date.now(), monMateriel, catalogue)
    // séance interrompue ou bilan pas encore donné : on la retrouve telle quelle
    const enCours = chargerEnCours<SeancePompes>('pompes')
    const faite = enCours?.seance.marcheFaite
    if (enCours && (enCours.fini || (faite?.palier === duJour?.palier && faite?.marche === duJour?.marche))) return enCours.seance
    return duJour && seancePompes(duJour, monMateriel, catalogue)
  })
  const fin = (faits: Set<number>): ReactNode =>
    seance && (faits.has(seance.numeroPrincipal)
      ? <Bilan faite={seance.marcheFaite} />
      : <p className="aide">Les pompes du jour n'ont pas été faites : ton avancement ne change pas.</p>)
  return <SeanceGuidee genre="pompes" seance={seance} retour={lien.pompes} fin={fin} />
}
