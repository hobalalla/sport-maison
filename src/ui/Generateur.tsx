import { useEffect, useState } from 'react'
import { exerciceParId, exercices, materiels, muscles } from '../data'
import { NIVEAUX } from '../data/types'
import {
  DUREES, ENVIES, ZONES_SEANCE, dureeBloc, dureeSeance, generer, remplacer,
  type Parametres, type Seance, type Section,
} from '../logic/generateur'
import { chargerReglages, enregistrerMateriel } from '../storage/reglages'
import { chargerPreferences, enregistrerPreferences } from '../storage/preferencesSeance'
import { lien } from './useRoute'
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
  useEffect(() => enregistrerPreferences(prefs), [prefs])
  useEffect(() => enregistrerMateriel(monMateriel), [monMateriel])

  const parametres: Parametres = { ...prefs.parametres, monMateriel }
  const maj = (p: Partial<Parametres>) => setPrefs({ ...prefs, parametres: { ...prefs.parametres, ...p } })
  const lancerGeneration = () => setSeance(generer(parametres, catalogue))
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

      <button className="bouton-principal" onClick={lancerGeneration}>
        {seance ? 'Régénérer la séance' : 'Générer ma séance'}
      </button>

      {seance && (
        <div className="plan">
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
                {seance[section].map((b, i) => {
                  const ex = exerciceParId.get(b.exerciceId)!
                  return (
                    <li key={`${b.exerciceId}-${i}`}>
                      <a href={lien.exercice(ex.id)} className="nom-plan">{ex.nom}</a>
                      <span className="dosage-plan">{dosageBloc(b)}</span>
                      <button
                        className="puce petite"
                        onClick={() => setSeance(remplacer(seance, section, i, catalogue))}
                        aria-label={`Remplacer ${ex.nom}`}
                      >
                        ⇄ Remplacer
                      </button>
                    </li>
                  )
                })}
              </ol>
            </div>
          ))}
          <a className="bouton-principal lancer" href={lien.guidee}>▶ Lancer la séance</a>
          <p className="aide">Les réglages et le matériel coché sont gardés sur cet appareil. La séance elle-même n'est pas enregistrée.</p>
        </div>
      )}
    </section>
  )
}
