import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { exerciceParId, exercices, materiels, muscles } from '../data'
import { NIVEAUX, type Niveau } from '../data/types'
import {
  DUREES, ENVIES, ZONES_SEANCE, changementsDePoids, chargeDepart, dureeBloc, dureeCorps, dureeSeance, generer, possible,
  type Parametres, type Seance, type Section,
} from '../logic/generateur'
import { PALIERS } from '../data/programmePompes'
import { chargerPompes } from '../storage/pompes'
import { chargerReglages, enregistrerMateriel } from '../storage/reglages'
import { chargerPreferences, enregistrerPreferences } from '../storage/preferencesSeance'
import { CHANGEMENTS, changementsPossibles, DUREE_REGLAGE } from '../logic/charges'
import { memes } from '../logic/courbatures'
import { chargerCourbatures, enregistrerCourbatures } from '../storage/courbaturesDuJour'
import { chargerEnCours, effacerEnCours } from '../storage/seances'
import Apercu from './Apercu'
import CarteTravail from './CarteTravail'
import ChoixRemplacant from './ChoixRemplacant'
import CorpsCourbatures from './CorpsCourbatures'
import { lien } from './useRoute'
import Vignette from './Vignette'
import { bancTexte, dosageBloc, NOM_REGLAGE, poidsBloc } from './textes'

const catalogue = { exercices, materiels, muscles }

function Choix<T extends string | number>(props: {
  libelle: string
  valeurs: readonly T[]
  choix: T
  onChoix: (v: T) => void
  format?: (v: T) => string
}) {
  return (
    <div className="groupe-filtre" role="group" aria-label={props.libelle}>
      <span className="libelle">{props.libelle}</span>
      <div className="puces">
        {props.valeurs.map((v) => (
          <button key={String(v)} className={props.choix === v ? 'puce on' : 'puce'} onClick={() => props.onChoix(v)}>
            {props.format ? props.format(v) : String(v)}
          </button>
        ))}
      </div>
    </div>
  )
}

/** Ajoute ou retire un niveau, en gardant toujours au moins un choix, du plus simple au plus dur. */
const basculerNiveau = (niveaux: Niveau[], n: Niveau): Niveau[] => {
  const suite = NIVEAUX.filter((x) => (x === n ? !niveaux.includes(x) : niveaux.includes(x)))
  return suite.length ? suite : niveaux
}

const TITRES: Record<Section, string> = {
  echauffement: 'Échauffement',
  corps: 'Corps de séance',
}

export const minutes = (sec: number) => `${Math.round(sec / 60)} min`

export default function Generateur({ seance, setSeance }: { seance: Seance | null; setSeance: (s: Seance | null) => void }) {
  const [prefs, setPrefs] = useState(chargerPreferences)
  const [monMateriel, setMonMateriel] = useState(() => chargerReglages().monMateriel)
  const [courbatures, setCourbatures] = useState(chargerCourbatures)
  const [pompes] = useState(chargerPompes)
  const [apercu, setApercu] = useState<string | null>(null)
  const [aRemplacer, setARemplacer] = useState<{ section: Section; index: number } | null>(null)
  const [enCours, setEnCours] = useState(() => chargerEnCours('libre'))
  useEffect(() => enregistrerCourbatures(courbatures), [courbatures])
  useEffect(() => enregistrerPreferences(prefs), [prefs])
  useEffect(() => enregistrerMateriel(monMateriel), [monMateriel])

  const parametres: Parametres = { ...prefs.parametres, monMateriel, courbatures }
  const maj = (p: Partial<Parametres>) => setPrefs({ ...prefs, parametres: { ...prefs.parametres, ...p } })
  const plan = useRef<HTMLDivElement>(null)
  const lancerGeneration = () => {
    setSeance(generer(parametres, catalogue))
    requestAnimationFrame(() => plan.current?.scrollIntoView({ behavior: 'smooth' }))
  }
  const { niveaux } = prefs.parametres
  const [restants, total] = useMemo(() => {
    const sans = exercices.filter((e) => possible(e, { niveaux, monMateriel }, catalogue))
    return [sans.filter((e) => possible(e, { niveaux, monMateriel, courbatures }, catalogue)).length, sans.length]
  }, [niveaux, monMateriel, courbatures])
  const aRegenerer = seance && !memes(seance.parametres.courbatures, courbatures)
  const vide = seance && seance.echauffement.length + seance.corps.length === 0
  const courte = seance && !vide && dureeSeance(seance) < seance.parametres.duree * 60 * 0.8
  const complete = seance?.corps.some((b) => !seance.parametres.niveaux.includes(exerciceParId.get(b.exerciceId)!.niveau))
  const { duree, changements = 1 } = prefs.parametres
  const maxPossible = changementsPossibles(changements, duree)
  const reglages = seance ? changementsDePoids(seance) : []
  const depart = seance && chargeDepart(seance)
  const aCocher = materiels.filter((m) => m.disponibleV1 && !m.toujoursDisponible)

  return (
    <section className="generateur">
      <h1>Ma séance</h1>
      {enCours && !enCours.fini && (
        <div className="bandeau-reprendre">
          <a className="reprendre" href={lien.guidee} onClick={() => setSeance(enCours.seance)}>
            Reprendre la séance commencée <span aria-hidden="true">›</span>
          </a>
          <button className="lien-bouton" onClick={() => { effacerEnCours('libre'); setEnCours(null) }}>Abandonner</button>
        </div>
      )}
      <a className="carte-pompes" href={lien.pompes}>
        <Vignette id="pompes-classiques" />
        <span>
          <strong>Objectif pompes</strong>
          <span className="aide">{pompes ? `Mon palier : ${PALIERS[pompes.palier].titre}` : 'Un programme pour arriver à 10 pompes d\'affilée'}</span>
        </span>
        <span aria-hidden="true">›</span>
      </a>
      <Choix libelle="Durée" valeurs={DUREES} choix={prefs.parametres.duree} onChoix={(v) => maj({ duree: v })} format={(v) => `${v} min`} />
      <Choix libelle="Envie" valeurs={ENVIES} choix={prefs.parametres.envie} onChoix={(v) => maj({ envie: v })} />
      <Choix libelle="Zone" valeurs={ZONES_SEANCE} choix={prefs.parametres.zone} onChoix={(v) => maj({ zone: v })} />
      <div className="groupe-filtre" role="group" aria-label="Niveaux">
        <span className="libelle">Niveaux (un ou plusieurs)</span>
        <div className="puces">
          {NIVEAUX.map((n) => {
            const on = niveaux.includes(n)
            return (
              <button key={n} className={on ? 'puce on' : 'puce'} aria-pressed={on} onClick={() => maj({ niveaux: basculerNiveau(niveaux, n) })}>
                {on ? '✓ ' : ''}{n}
              </button>
            )
          })}
        </div>
      </div>
      <div className="groupe-filtre">
        <span className="libelle">Mon matériel</span>
        <div className="puces">
          {aCocher.map((m) => {
            const coche = monMateriel.includes(m.id)
            return (
              <button
                key={m.id}
                className={coche ? 'puce on' : 'puce'}
                aria-pressed={coche}
                onClick={() => setMonMateriel(coche ? monMateriel.filter((x) => x !== m.id) : [...monMateriel, m.id])}
              >
                {coche ? '✓ ' : ''}{m.nom}
              </button>
            )
          })}
        </div>
      </div>

      {monMateriel.includes('halteres') && (
        <div className="bloc-halteres">
          <Choix
            libelle="Changer le poids des haltères"
            valeurs={CHANGEMENTS}
            choix={changements}
            onChoix={(v) => maj({ changements: v })}
            format={(v) => (v === 0 ? 'Jamais' : v === 'libre' ? 'Peu importe' : `${v} fois max`)}
          />
          <p className="aide">
            {maxPossible !== changements
              ? `En ${duree} min, il n'y a le temps que pour ${maxPossible === 0 ? 'un seul réglage, fait avant de commencer' : `${maxPossible} changement au maximum`}.`
              : changements === 'libre'
                ? "Pour des haltères rapides à régler, ou si tu en as plusieurs paires."
                : 'Les exercices sont rangés du plus lourd au plus léger. Le premier réglage se fait avant de commencer.'}
          </p>
          <details className="explication-poids">
            <summary>Lourd, moyen, léger : quel poids mettre ?</summary>
            <p className="aide">Choisis un poids où les deux dernières répétitions sont difficiles, mais toujours propres.</p>
            <p className="aide"><strong>Lourd</strong> : squat, rowing, développé couché, marche avec haltères.</p>
            <p className="aide"><strong>Moyen</strong> : biceps, triceps, développé des épaules.</p>
            <p className="aide"><strong>Léger</strong> : élévations, oiseau, écarté.</p>
          </details>
        </div>
      )}

      <CorpsCourbatures courbatures={courbatures} setCourbatures={setCourbatures} restants={restants} total={total} />

      <button className="bouton-principal" onClick={lancerGeneration}>
        {seance ? 'Régénérer la séance' : 'Générer ma séance'}
      </button>

      {seance && (
        <div className="plan" ref={plan}>
          {aRegenerer && <p className="alerte" role="status">Tes courbatures ont changé : régénère la séance pour en tenir compte.</p>}
          {vide && <p className="alerte">Aucun exercice possible avec ces courbatures. Repose-toi aujourd'hui, ou retire une zone.</p>}
          {complete && <p className="alerte">Pas assez d'exercices {seance.parametres.niveaux.join(' ou ').toLowerCase()} avec ton matériel : j'ai complété avec des plus simples.</p>}
          {courte && <p className="alerte">Séance plus courte que demandé : peu d'exercices épargnent ces muscles. Essaie une autre zone ou une autre envie.</p>}
          <p className="resume-seance">
            Environ <strong>{minutes(dureeSeance(seance))}</strong> · {seance.parametres.envie} · {seance.parametres.zone} · {seance.parametres.niveaux.join(', ')}
          </p>
          {seance.corps.length > 0 && <CarteTravail seance={seance} setSeance={setSeance} ouvrir={setApercu} />}
          {depart && (
            <p className="depart-halteres">
              Avant de commencer : mets tes haltères en <strong>{NOM_REGLAGE[depart]}</strong>.{' '}
              {reglages.length === 0 ? 'Aucun changement ensuite.' : `Ensuite, ${reglages.length} changement${reglages.length > 1 ? 's' : ''}.`}
            </p>
          )}
          {(['echauffement', 'corps'] as Section[]).map((section) => (
            <div key={section}>
              <h2>
                {TITRES[section]}{' '}
                <span className="duree-section">{minutes(section === 'corps' ? dureeCorps(seance) : seance[section].reduce((t, b) => t + dureeBloc(b, section), 0))}</span>
              </h2>
              <ol className="liste-plan">
                {seance[section].length === 0 && !vide && <li className="section-vide">Rien ici aujourd'hui, à cause des courbatures.</li>}
                {seance[section].map((b, i) => {
                  const ex = exerciceParId.get(b.exerciceId)!
                  const reglage = section === 'corps' && reglages.find((r) => r.index === i)
                  return (
                    <Fragment key={`${b.exerciceId}-${i}`}>
                    {reglage && (
                      <li className="reglage">
                        Change tes haltères : passe en <strong>{NOM_REGLAGE[reglage.charge]}</strong> (environ {minutes(DUREE_REGLAGE)})
                      </li>
                    )}
                    <li>
                      <button className="ouvrir-apercu" onClick={() => setApercu(ex.id)} aria-label={`Voir le mouvement : ${ex.nom}`}>
                        <Vignette id={ex.id} />
                        <span className="nom-plan">{ex.nom}</span>
                        <span className="dosage-plan">{dosageBloc(b)}{poidsBloc(b) && <span className="poids-plan">{poidsBloc(b)}</span>}{bancTexte(ex) && <span className="banc-plan">{bancTexte(ex)}</span>}</span>
                      </button>
                      <button
                        className="puce petite"
                        onClick={() => setARemplacer({ section, index: i })}
                        aria-label={`Remplacer ${ex.nom}`}
                      >
                        ⇄<span className="mot"> Remplacer</span>
                      </button>
                    </li>
                    </Fragment>
                  )
                })}
              </ol>
            </div>
          ))}
          {!vide && <a className="bouton-principal lancer" href={lien.guidee}>▶ Lancer la séance</a>}
          <p className="aide">Ta séance et tes réglages sont gardés sur cet appareil.</p>
        </div>
      )}
      {aRemplacer && seance && <ChoixRemplacant seance={seance} {...aRemplacer} choisir={setSeance} fermer={() => setARemplacer(null)} />}
      {apercu && <Apercu id={apercu} fermer={() => setApercu(null)} />}
    </section>
  )
}
