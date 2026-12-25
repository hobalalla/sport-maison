import { Fragment, useMemo, useState } from 'react'
import { exerciceParId, muscles } from '../data'
import { DUREE_REGLAGE } from '../logic/charges'
import { memes } from '../logic/courbatures'
import { nombreExercices } from '../logic/deroule'
import { changementsDePoids, chargeDepart, dureeBloc, dureeCorps, dureeSeance, type Seance, type Section } from '../logic/generateur'
import { muscleVise, niveauTravail, travailParMuscle } from '../logic/travail'
import { chargerCoches, enregistrerCoches } from '../storage/coches'
import { chargerCourbatures } from '../storage/courbaturesDuJour'
import { chargerPreferences } from '../storage/preferencesSeance'
import { chargerReglages } from '../storage/reglages'
import Apercu from './Apercu'
import { creerSeance } from './creerSeance'
import CarteTravail, { COULEUR } from './CarteTravail'
import ChoixRemplacant from './ChoixRemplacant'
import DejaFaite from './DejaFaite'
import DeuxCorps from './DeuxCorps'
import Feuille from './Feuille'
import Icone from './Icone'
import LigneExercice from './LigneExercice'
import { minutes, NOM_REGLAGE } from './textes'
import { lien } from './useRoute'

const TITRES: Record<Section, string> = { echauffement: 'Échauffement', corps: 'La séance' }

/** La séance préparée : on vérifie, on change un exercice, on lance. */
export default function Plan({ seance, setSeance }: { seance: Seance | null; setSeance: (s: Seance) => void }) {
  const [apercu, setApercu] = useState<string | null>(null)
  const [aRemplacer, setARemplacer] = useState<{ section: Section; index: number } | null>(null)
  const [detail, setDetail] = useState(false)
  const [faite, setFaite] = useState(false)
  // séance faite à son rythme, sans le minuteur : on coche au fur et à mesure (null : pas dans ce mode)
  const [coches, setCoches] = useState(() => chargerCoches(seance?.id))
  const cocher = (c: number[] | null) => { setCoches(c); enregistrerCoches(seance?.id, c) }
  const [courbatures] = useState(chargerCourbatures)
  const couleurs = useMemo(() => {
    const t = seance ? travailParMuscle(seance, exerciceParId) : {}
    return Object.fromEntries(muscles.map((m) => { const n = niveauTravail(t[m.id]); return [m.id, n && COULEUR[n]] }))
  }, [seance])

  if (!seance) {
    return (
      <section className="page-vide">
        <p>Aucune séance préparée pour l'instant.</p>
        <a className="bouton" href={lien.seance}>Préparer ma séance</a>
      </section>
    )
  }

  const p = seance.parametres
  const autreTirage = () => {
    cocher(null)
    setSeance(creerSeance({ ...chargerPreferences().parametres, monMateriel: chargerReglages().monMateriel, courbatures }))
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  const vide = nombreExercices(seance) === 0
  const reglages = changementsDePoids(seance)
  const depart = chargeDepart(seance)
  const complete = seance.corps.some((b) => !p.techniques.includes(exerciceParId.get(b.exerciceId)!.technique))
  const vises = muscles.filter((m) => muscleVise(m, p))
  const touches = vises.filter((m) => couleurs[m.id]).length
  const alertes = [
    !memes(p.courbatures, courbatures) && 'Tes courbatures ont changé : touche « Autre tirage » pour en tenir compte.',
    vide && 'Aucun exercice possible avec ces courbatures. Repose-toi aujourd\'hui, ou retire une zone.',
    !vide && dureeSeance(seance) < p.duree * 60 * 0.8 && 'Séance plus courte que demandé : peu d\'exercices épargnent ces muscles. Essaie une autre zone ou une autre envie.',
    complete && `Pas assez de mouvements « ${p.techniques.join(' » ou « ').toLowerCase()} » pour cette séance : elle est complétée avec des plus simples.`,
  ].filter(Boolean)

  return (
    <section className="plan">
      <header className="heros resume-plan">
        <div className="outils">
          <a className="rond" href={lien.seance} aria-label="Changer les réglages"><Icone nom="retour" /></a>
          <button className="bouton-leger" onClick={autreTirage}><Icone nom="tirage" taille={19} />Autre tirage</button>
        </div>
        <div className="resume-texte">
          <h1>{minutes(dureeSeance(seance))}</h1>
          <p>{p.envie}, {p.zone.toLowerCase()}<br />{nombreExercices(seance)} exercices{p.intensite && p.intensite !== 'Normale' ? `, séance ${p.intensite.toLowerCase()}` : ''}</p>
          <button className="bouton-leger" onClick={() => setDetail(true)}>{touches} muscles sur {vises.length}<Icone nom="suite" taille={16} /></button>
        </div>
        <button className="corps-resume" onClick={() => setDetail(true)} aria-label="Voir les muscles travaillés"><DeuxCorps mini couleurs={couleurs} /></button>
      </header>
      <div className="panneau">
        {alertes.map((a) => <p key={a as string} className="alerte" role="status">{a}</p>)}
        {depart && (
          <p className="info">
            <Icone nom="haltere" />
            <span>Avant de commencer, règle tes haltères en <strong>{NOM_REGLAGE[depart]}</strong>. {reglages.length === 0 ? 'Aucun changement ensuite.' : `Ensuite, ${reglages.length} changement${reglages.length > 1 ? 's' : ''}.`}</span>
          </p>
        )}
        {!!p.menager?.length && <p className="info"><Icone nom="corps" /><span>{p.menager.includes('quadriceps') ? 'Tes jambes ont' : 'Le haut de ton corps a'} déjà travaillé : cette séance {p.menager.includes('quadriceps') ? 'les' : 'le'} ménage.</span></p>}
        {!vide && (
          <label className="interrupteur">
            <span>À mon rythme, sans minuteur<small>Je coche les exercices au fur et à mesure</small></span>
            <input type="checkbox" role="switch" checked={!!coches} onChange={(e) => cocher(e.target.checked ? [] : null)} />
          </label>
        )}
        {(['echauffement', 'corps'] as Section[]).map((section) => seance[section].length > 0 && (
          <div key={section}>
            <h2>{TITRES[section]} <span className="discret">{minutes(section === 'corps' ? dureeCorps(seance) : seance[section].reduce((t, b) => t + dureeBloc(b, section), 0))}</span></h2>
            <ol className="lignes">
              {seance[section].map((b, i) => {
                const numero = (section === 'corps' ? seance.echauffement.length : 0) + i + 1
                const reglage = section === 'corps' && reglages.find((r) => r.index === i)
                return (
                  <Fragment key={`${b.exerciceId}-${i}`}>
                    {reglage && (
                      <li className="info"><Icone nom="haltere" /><span>Passe tes haltères en <strong>{NOM_REGLAGE[reglage.charge]}</strong> (environ {minutes(DUREE_REGLAGE)})</span></li>
                    )}
                    <LigneExercice
                      bloc={b}
                      ouvrir={setApercu}
                      remplacer={coches ? undefined : () => setARemplacer({ section, index: i })}
                      coche={coches?.includes(numero)}
                      cocher={coches ? () => cocher(coches.includes(numero) ? coches.filter((x) => x !== numero) : [...coches, numero]) : undefined}
                    />
                  </Fragment>
                )
              })}
            </ol>
          </div>
        ))}
      </div>
      {!vide && (
        <div className="action deux-boutons">
          {coches ? (
            <button className="bouton" onClick={() => setFaite(true)}><Icone nom="coche" />{coches.length ? `J'ai fini (${coches.length} sur ${nombreExercices(seance)})` : 'Je l\'ai faite'}</button>
          ) : (
            <>
              <button className="bouton second" onClick={() => setFaite(true)}>Je l'ai faite</button>
              <a className="bouton" href={lien.guidee}><Icone nom="lire" />Lancer</a>
            </>
          )}
        </div>
      )}

      {detail && (
        <Feuille titre={p.envie === 'Mobilité' ? 'Ce que tu vas mobiliser' : 'Ce que tu vas travailler'} haute fermer={() => setDetail(false)}>
          <CarteTravail seance={seance} setSeance={setSeance} ouvrir={(id) => { setDetail(false); setApercu(id) }} />
        </Feuille>
      )}
      {faite && <DejaFaite seance={seance} coches={coches ?? []} fermer={() => setFaite(false)} fini={() => cocher(null)} />}
      {aRemplacer && <ChoixRemplacant seance={seance} {...aRemplacer} choisir={setSeance} fermer={() => setARemplacer(null)} />}
      {apercu && <Apercu id={apercu} fermer={() => setApercu(null)} />}
    </section>
  )
}
