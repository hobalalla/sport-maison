import { useState } from 'react'
import { catalogue } from '../data'
import { PALIER_OBJECTIF, PALIERS } from '../data/programmePompes'
import { jourDe, jourTexte, lundiDe, plusJours, type Jour } from '../logic/dates'
import { dernieresSemaines, ORDRE_TYPES, TYPES, type Activite } from '../logic/journal'
import { paliersPossibles } from '../logic/programmePompes'
import { chargerJournal, garderActivite, supprimerActivite } from '../storage/journal'
import { chargerObjectifs, enregistrerObjectifs, type Objectifs } from '../storage/objectifs'
import { chargerPompes } from '../storage/pompes'
import { chargerReglages } from '../storage/reglages'
import BarresSemaines from './BarresSemaines'
import CopieDonnees from './CopieDonnees'
import Feuille from './Feuille'
import FormulaireSeance from './FormulaireSeance'
import Icone from './Icone'
import ObjectifMarches from './ObjectifMarches'
import { heures, nombre } from './textes'
import { lien } from './useRoute'

const RYTHMES = [0, 1, 2, 3, 4, 5, 6]
/** toujours affichés, même à zéro */
const PRINCIPAUX = ['haut', 'cardio']

/** Avancement vers les 10 vraies pompes : c'est le programme pompes qui compte. */
function ObjectifPompes() {
  const [etat] = useState(chargerPompes)
  const paliers = paliersPossibles(chargerReglages().monMateriel, catalogue)
  const but = paliers.findIndex((p) => p.index === PALIER_OBJECTIF)
  const rang = etat ? paliers.filter((p) => p.index < etat.palier).length : -1
  const [s, r] = etat ? PALIERS[etat.palier].marches[etat.marche] : []
  return (
    <a className="objectif lien-objectif" href={lien.pompes}>
      <span className="haut-objectif"><span>10 vraies pompes d'affilée<small>{etat ? `Palier ${rang + 1} : ${PALIERS[etat.palier].titre.toLowerCase()}, ${s} × ${r}` : 'Choisis ton point de départ'}</small></span><Icone nom={rang > but ? 'coche' : 'suite'} taille={20} /></span>
      <span className="segments" role="img" aria-label={etat ? `${Math.min(rang, but + 1)} paliers passés sur ${but + 1}` : 'Pas encore commencé'}>
        {paliers.slice(0, but + 1).map((p, i) => <i key={p.index} className={i < rang ? 'fait' : i === rang ? 'ici' : ''} />)}
      </span>
    </a>
  )
}

const titre = (a: Activite) => (a.source === 'pompes' ? 'Séance pompes' : a.types.map((t, i) => (i ? TYPES[t].toLowerCase() : TYPES[t])).join(' et '))
const detail = (a: Activite) =>
  [a.minutes && heures(a.minutes), a.marches && `${nombre(a.marches)} marches`, a.exercices && `${a.exercices.length} exercice${a.exercices.length > 1 ? 's' : ''}`].filter(Boolean).join(', ')

/** Tableau de bord : ce qui a été fait, sans jamais compter ce qui ne l'a pas été. */
export default function Semaine() {
  const aujourdhui = jourDe()
  const [journal, setJournal] = useState(chargerJournal)
  const [objectifs, setObjectifs] = useState(chargerObjectifs)
  const [lundi, setLundi] = useState<Jour>(() => lundiDe(aujourdhui))
  const [ouvert, setOuvert] = useState<{ quoi: 'seance'; a?: Activite; jour?: Jour; marches?: boolean } | { quoi: 'rythme' | 'copie' } | null>(null)
  const [message, setMessage] = useState<{ texte: string; annuler?: () => void } | null>(null)
  const [version, setVersion] = useState(0) // pour relire l'avancement des pompes après une suppression

  const regler = (o: Objectifs) => { enregistrerObjectifs(o); setObjectifs(o) }
  const relire = () => { setJournal(chargerJournal()); setVersion((v) => v + 1) }
  const fermer = () => setOuvert(null)
  const garder = (a: Activite) => {
    const bien = garderActivite(a)
    relire()
    fermer()
    setLundi(lundiDe(a.jour))
    setMessage(bien ? null : { texte: 'Ton appareil refuse d\'enregistrer (navigation privée ?).' })
  }
  const supprimer = (a: Activite) => {
    const remettre = supprimerActivite(a.id)
    relire()
    fermer()
    setMessage({ texte: 'Séance supprimée.', annuler: () => { remettre(); relire(); setMessage(null) } })
  }

  const semaines = dernieresSemaines(journal, aujourdhui)
  const actuelle = semaines[semaines.length - 1]
  const vue = semaines.find((s) => s.lundi === lundi) ?? dernieresSemaines(journal, lundi, 1)[0]
  const n = vue.seances.length
  const types = ORDRE_TYPES.filter((t) => vue.parType[t] > 0 || PRINCIPAUX.includes(t))
  const total = [vue.minutes > 0 && heures(vue.minutes), vue.marches > 0 && `${nombre(vue.marches)} marches`].filter(Boolean).join(', ')

  return (
    <section className="semaine">
      <header className="tete">
        <h1>Ma semaine</h1>
        <div className="total">
          <strong>{n}</strong>
          <p>{n > 1 ? 'séances' : 'séance'}{objectifs.semaine && n <= objectifs.semaine ? ` sur ${objectifs.semaine}` : ''}<span className="discret">{total || (vue === actuelle ? 'cette semaine' : `du ${jourTexte(vue.lundi, { day: 'numeric', month: 'long' })}`)}</span></p>
          {vue.lundi === actuelle.lundi
            ? <button className="bouton-leger" onClick={() => setOuvert({ quoi: 'rythme' })}>Mon rythme</button>
            : <button className="bouton-leger" onClick={() => setLundi(actuelle.lundi)}>Cette semaine</button>}
        </div>
        <ol className="jours">
          {Array.from({ length: 7 }, (_, i) => plusJours(vue.lundi, i)).map((j) => {
            const nb = vue.seances.filter((a) => a.jour === j).length
            return (
              <li key={j}>
                <button disabled={j > aujourdhui} className={j === aujourdhui ? 'ici' : ''} onClick={() => setOuvert({ quoi: 'seance', jour: j })}
                  aria-label={`${jourTexte(j)}, ${nb ? `${nb} séance${nb > 1 ? 's' : ''}` : 'aucune séance'}. Ajouter une séance`}>
                  <span>{jourTexte(j, { weekday: 'short' }).slice(0, 1).toUpperCase()}</span>
                  <b>{jourTexte(j, { day: 'numeric' })}</b>
                  <span className="points">{Array.from({ length: Math.min(3, nb) }, (_, k) => <i key={k} />)}</span>
                </button>
              </li>
            )
          })}
        </ol>
      </header>
      <div className="panneau">
        <ObjectifMarches objectif={objectifs.marches} journal={journal} changer={(marches) => regler({ ...objectifs, marches })} ajouter={() => setOuvert({ quoi: 'seance', marches: true })} />
        <ObjectifPompes key={version} />

        <h2>{vue === actuelle ? 'Cette semaine' : `Semaine du ${jourTexte(vue.lundi, { day: 'numeric', month: 'long' })}`}</h2>
        <ul className="types">
          {types.map((t) => <li key={t}><strong>{vue.parType[t]}</strong><span>{TYPES[t]}</span></li>)}
        </ul>
        {vue.seances.length > 0 ? (
          <ul className="seances">
            {vue.seances.map((a) => (
              <li key={a.id}>
                <button onClick={() => setOuvert({ quoi: 'seance', a })} aria-haspopup="dialog">
                  <span className="jour">{jourTexte(a.jour, { weekday: 'short' }).replace('.', '')}</span>
                  <span>{titre(a)}<small>{detail(a) || (a.source === 'declaree' ? 'Ajoutée à la main' : '')}</small></span>
                  <Icone nom="suite" taille={18} />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="discret">Les séances faites avec l'appli arrivent ici toutes seules. Ajoute celles de la salle ou tes marches à la main.</p>
        )}

        <h2>8 dernières semaines <span className="discret">en séances</span></h2>
        <BarresSemaines semaines={semaines} choisie={vue.lundi} choisir={(l) => { setLundi(l); window.scrollTo({ top: 0, behavior: 'smooth' }) }} rythme={objectifs.semaine} />

        <div className="rangees">
          <button className="rangee" onClick={() => setOuvert({ quoi: 'copie' })} aria-haspopup="dialog"><Icone nom="copie" /><span>Sauvegarder mes données</span><Icone nom="suite" taille={18} /></button>
        </div>
        <a className="discret credits" href={`${import.meta.env.BASE_URL}licences.txt`} target="_blank" rel="noreferrer">Crédits du mannequin 3D</a>
      </div>
      <div className="action">
        {message && <p className="message" role="status">{message.texte}{message.annuler && <button onClick={message.annuler}>Annuler</button>}</p>}
        <button className="bouton" onClick={() => setOuvert({ quoi: 'seance' })}><Icone nom="plus" />Ajouter une séance</button>
      </div>

      {ouvert?.quoi === 'seance' && (
        <FormulaireSeance initiale={ouvert.a} jour={ouvert.jour} marches={ouvert.marches} enregistrer={garder} supprimer={ouvert.a && (() => supprimer(ouvert.a!))} fermer={fermer} />
      )}
      {ouvert?.quoi === 'rythme' && (
        <Feuille titre="Mon rythme" fermer={fermer}>
          <p className="discret">Le nombre de séances que tu aimerais faire par semaine. C'est un repère, rien de plus.</p>
          <div className="puces">
            {RYTHMES.map((r) => (
              <button key={r} className="puce" aria-pressed={(objectifs.semaine ?? 0) === r} onClick={() => { regler({ ...objectifs, semaine: r || undefined }); fermer() }}>{r === 0 ? 'Pas de rythme' : r}</button>
            ))}
          </div>
        </Feuille>
      )}
      {ouvert?.quoi === 'copie' && <CopieDonnees fermer={fermer} />}
    </section>
  )
}
