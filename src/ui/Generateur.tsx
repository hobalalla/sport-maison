import { useEffect, useMemo, useState } from 'react'
import { exerciceParId, exercices, materiels, muscles } from '../data'
import { NIVEAUX } from '../data/types'
import {
  DUREES, ENVIES, ZONES_SEANCE, dureeBloc, dureeSeance, generer, possible, remplacer,
  type Parametres, type Seance, type Section,
} from '../logic/generateur'
import { chargerReglages, enregistrerMateriel } from '../storage/reglages'
import { chargerPreferences, enregistrerPreferences } from '../storage/preferencesSeance'
import { memes } from '../logic/courbatures'
import { chargerCourbatures, enregistrerCourbatures } from '../storage/courbaturesDuJour'
import Apercu from './Apercu'
import CorpsCourbatures from './CorpsCourbatures'
import { lien } from './useRoute'
import Vignette from './Vignette'
import { dosageBloc } from './textes'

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

const TITRES: Record<Section, string> = {
  echauffement: 'Échauffement',
  corps: 'Corps de séance',
  retourAuCalme: 'Retour au calme',
}

export const minutes = (sec: number) => `${Math.round(sec / 60)} min`

export default function Generateur({ seance, setSeance }: { seance: Seance | null; setSeance: (s: Seance | null) => void }) {
  const [prefs, setPrefs] = useState(chargerPreferences)
  const [monMateriel, setMonMateriel] = useState(() => chargerReglages().monMateriel)
  const [courbatures, setCourbatures] = useState(chargerCourbatures)
  const [apercu, setApercu] = useState<string | null>(null)
  useEffect(() => enregistrerCourbatures(courbatures), [courbatures])
  useEffect(() => enregistrerPreferences(prefs), [prefs])
  useEffect(() => enregistrerMateriel(monMateriel), [monMateriel])

  const parametres: Parametres = { ...prefs.parametres, monMateriel, courbatures }
  const maj = (p: Partial<Parametres>) => setPrefs({ ...prefs, parametres: { ...prefs.parametres, ...p } })
  const lancerGeneration = () => setSeance(generer(parametres, catalogue))
  const { niveau } = prefs.parametres
  const [restants, total] = useMemo(() => {
    const sans = exercices.filter((e) => possible(e, { niveau, monMateriel }, catalogue))
    return [sans.filter((e) => possible(e, { niveau, monMateriel, courbatures }, catalogue)).length, sans.length]
  }, [niveau, monMateriel, courbatures])
  const aRegenerer = seance && !memes(seance.parametres.courbatures, courbatures)
  const vide = seance && seance.echauffement.length + seance.corps.length + seance.retourAuCalme.length === 0
  const courte = seance && !vide && dureeSeance(seance) < seance.parametres.duree * 60 * 0.8
  const aCocher = materiels.filter((m) => m.disponibleV1 && !m.toujoursDisponible)

  return (
    <section className="generateur">
      <h1>Ma séance</h1>
      <Choix libelle="Durée" valeurs={DUREES} choix={prefs.parametres.duree} onChoix={(v) => maj({ duree: v })} format={(v) => `${v} min`} />
      <Choix libelle="Envie" valeurs={ENVIES} choix={prefs.parametres.envie} onChoix={(v) => maj({ envie: v })} />
      <Choix libelle="Zone" valeurs={ZONES_SEANCE} choix={prefs.parametres.zone} onChoix={(v) => maj({ zone: v })} />
      <Choix libelle="Niveau" valeurs={NIVEAUX} choix={prefs.parametres.niveau} onChoix={(v) => maj({ niveau: v })} />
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

      <CorpsCourbatures courbatures={courbatures} setCourbatures={setCourbatures} restants={restants} total={total} />

      <button className="bouton-principal" onClick={lancerGeneration}>
        {seance ? 'Régénérer la séance' : 'Générer ma séance'}
      </button>

      {seance && (
        <div className="plan">
          {aRegenerer && <p className="alerte" role="status">Tes courbatures ont changé : régénère la séance pour en tenir compte.</p>}
          {vide && <p className="alerte">Aucun exercice possible avec ces courbatures. Repose-toi aujourd'hui, ou retire une zone.</p>}
          {courte && <p className="alerte">Séance plus courte que demandé : peu d'exercices épargnent ces muscles. Essaie une autre zone ou une autre envie.</p>}
          <p className="resume-seance">
            Environ <strong>{minutes(dureeSeance(seance))}</strong> · {seance.parametres.envie} · {seance.parametres.zone} · {seance.parametres.niveau}
          </p>
          {(['echauffement', 'corps', 'retourAuCalme'] as Section[]).map((section) => (
            <div key={section}>
              <h2>
                {TITRES[section]}{' '}
                <span className="duree-section">{minutes(seance[section].reduce((t, b) => t + dureeBloc(b, section), 0))}</span>
              </h2>
              <ol className="liste-plan">
                {seance[section].length === 0 && !vide && <li className="section-vide">Rien ici aujourd'hui, à cause des courbatures.</li>}
                {seance[section].map((b, i) => {
                  const ex = exerciceParId.get(b.exerciceId)!
                  return (
                    <li key={`${b.exerciceId}-${i}`}>
                      <button className="ouvrir-apercu" onClick={() => setApercu(ex.id)} aria-label={`Voir le mouvement : ${ex.nom}`}>
                        <Vignette id={ex.id} />
                        <span className="nom-plan">{ex.nom}</span>
                        <span className="dosage-plan">{dosageBloc(b)}</span>
                      </button>
                      <button
                        className="puce petite"
                        onClick={() => setSeance(remplacer(seance, section, i, catalogue))}
                        aria-label={`Remplacer ${ex.nom}`}
                      >
                        ⇄<span className="mot"> Remplacer</span>
                      </button>
                    </li>
                  )
                })}
              </ol>
            </div>
          ))}
          {!vide && <a className="bouton-principal lancer" href={lien.guidee}>▶ Lancer la séance</a>}
          <p className="aide">Les réglages et le matériel coché sont gardés sur cet appareil. La séance elle-même n'est pas enregistrée.</p>
        </div>
      )}
      {apercu && <Apercu id={apercu} fermer={() => setApercu(null)} />}
    </section>
  )
}
