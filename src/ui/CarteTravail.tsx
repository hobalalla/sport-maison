import { useMemo, useState } from 'react'
import { exerciceParId, exercices, materielParId, materiels, muscles } from '../data'
import { ZONES, type Muscle, type Zone } from '../data/types'
import { completer, pourDebloquer, type Seance } from '../logic/generateur'
import { exercicesPour, muscleVise, niveauTravail, travailParMuscle } from '../logic/travail'
import DeuxCorps from './DeuxCorps'
import { nomCourt, nomMuscle } from './textes'

const catalogue = { exercices, materiels, muscles }
const COULEUR = { peu: 'legere', bien: 'forte' } as const

/** Pourquoi ce muscle ne peut pas être travaillé, en une phrase. */
function blocage(m: string, seance: Seance): string | null {
  const b = pourDebloquer(m, seance.parametres, catalogue)
  if (!b) return null
  if (b.courbatures) return 'les exercices qui le travaillent touchent aussi un muscle courbaturé.'
  const pistes = [
    b.niveau && `en ajoutant le niveau ${b.niveau}`,
    b.materiel?.length && `avec : ${b.materiel.map((x) => materielParId.get(x)?.nom.toLowerCase()).join(' et ')}`,
  ].filter(Boolean)
  return pistes.length ? `possible ${pistes.join(', ou ')}.` : 'aucun exercice possible avec ces réglages.'
}

/** Les muscles que la séance fait travailler, sur le corps de face et de dos. */
export default function CarteTravail({ seance, setSeance, ouvrir }: {
  seance: Seance
  setSeance: (s: Seance) => void
  ouvrir: (exerciceId: string) => void
}) {
  const [choisi, setChoisi] = useState<string | null>(null)
  const travail = useMemo(() => travailParMuscle(seance, exerciceParId), [seance])
  const mieux = useMemo(() => completer(seance, catalogue), [seance])
  const mieuxPourLui = useMemo(() => (choisi ? completer(seance, catalogue, choisi) : null), [seance, choisi])

  const p = seance.parametres
  const niveau = (m: string) => niveauTravail(travail[m])
  const couleurs = Object.fromEntries(muscles.map((m) => { const n = niveau(m.id); return [m.id, n && COULEUR[n]] }))
  const vises = muscles.filter((m) => muscleVise(m, p))
  const oublies = vises.filter((m) => !niveau(m.id))
  const zones = (Object.keys(ZONES) as Zone[]).filter((z) => vises.some((m) => m.zone === z))
  const compte = (z: Zone) => {
    const liste = vises.filter((m) => m.zone === z)
    return [liste.filter((m) => niveau(m.id)).length, liste.length]
  }
  const groupes: [string, string, Muscle[]][] = [
    ['Bien travaillés', 'forte', muscles.filter((m) => niveau(m.id) === 'bien')],
    ['Un peu', 'legere', muscles.filter((m) => niveau(m.id) === 'peu')],
    ['Pas touchés', '', oublies],
  ]
  const bloques = useMemo(
    () => muscles.filter((m) => muscleVise(m, seance.parametres) && !travail[m.id]).map((m) => [m.id, blocage(m.id, seance)] as const).filter(([, t]) => t),
    [seance, travail],
  )
  const basculer = (m: string) => setChoisi(m === choisi ? null : m)
  const quiTravaillent = choisi ? exercicesPour(choisi, seance, exerciceParId) : []

  return (
    <section className="carte-travail" aria-label="Muscles travaillés">
      <h2>{p.envie === 'Mobilité' ? 'Ce que tu vas mobiliser' : 'Ce que tu vas travailler'}</h2>
      <p className="bilan">
        {zones.map((z) => {
          const [fait, total] = compte(z)
          return <span key={z}>{ZONES[z]} : <strong>{fait} muscle{fait > 1 ? 's' : ''} sur {total}</strong></span>
        })}
      </p>
      <DeuxCorps couleurs={couleurs} onZone={basculer} choisi={choisi} />

      {choisi ? (
        <div className="detail-muscle" role="status">
          <div className="haut-apercu">
            <strong>{nomMuscle(choisi)}</strong>
            <button className="rond" onClick={() => setChoisi(null)} aria-label="Fermer le détail">✕</button>
          </div>
          {quiTravaillent.length === 0 && (
            <p className="aide">
              {p.courbatures?.[choisi] ? 'Laissé tranquille à cause de tes courbatures.' : 'Aucun exercice de cette séance ne le fait travailler.'}
            </p>
          )}
          {quiTravaillent.map(({ ex, bloc, principal }, i) => (
            <button key={i} className="ligne-muscle" onClick={() => ouvrir(ex.id)}>
              <span>{ex.nom}</span>
              <span className="aide">{bloc.series} série{bloc.series > 1 ? 's' : ''} · {principal ? 'muscle principal' : 'il aide'}</span>
            </button>
          ))}
          {mieuxPourLui && (
            <button className="puce" onClick={() => setSeance(mieuxPourLui)}>＋ Échanger un exercice pour le travailler</button>
          )}
        </div>
      ) : (
        <p className="aide centre">Touche un muscle pour voir les exercices qui le travaillent.</p>
      )}

      {groupes.map(([titre, couleur, liste]) => liste.length > 0 && (
        <div key={titre} className="ligne-groupe">
          <span className="titre-groupe"><b className={`point ${couleur}`} /> {titre}</span>
          <span className="noms">
            {liste.map((m) => (
              <button key={m.id} className="nom-muscle" aria-pressed={m.id === choisi} onClick={() => basculer(m.id)}>{nomCourt(m.id)}</button>
            ))}
          </span>
        </div>
      ))}
      {bloques.map(([m, texte]) => <p key={m} className="aide">{nomCourt(m)} : {texte}</p>)}
      {mieux && (
        <button className="puce completer" onClick={() => setSeance(mieux)}>＋ Compléter : échanger un exercice pour toucher un muscle oublié</button>
      )}
      <p className="aide">Estimation d'après le nombre de séries. L'échauffement et les étirements ne sont pas comptés.</p>
    </section>
  )
}
