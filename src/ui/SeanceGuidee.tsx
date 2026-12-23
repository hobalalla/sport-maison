import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { exerciceParId } from '../data'
import type { Exercice } from '../data/types'
import { cranBanc } from '../logic/banc'
import { etapes, nombreExercices, type Etape, type Position } from '../logic/deroule'
import { chargeDepart, dureeSeance, type Seance } from '../logic/generateur'
import { chargerPreferences, enregistrerPreferences } from '../storage/preferencesSeance'
import { bip, debloquerSon, parler, taire } from './voix'
import { lien } from './useRoute'
import Mouvement from './Mouvement'
import { bancTexte, NOM_CHARGE, NOM_REGLAGE, poidsBloc } from './textes'

const SECTIONS = { echauffement: 'Échauffement', corps: 'Séance', retourAuCalme: 'Retour au calme' }

function dosageParle(p: Position): string {
  const b = p.bloc
  const series = b.series > 1 ? `Série ${p.serie} sur ${b.series}. ` : ''
  const effort = b.secondes ? `${b.secondes} secondes` : `${b.repetitions} répétitions`
  return `${series}${effort}${b.parCote ? ' de chaque côté' : ''}.`
}

function chrono(sec: number) {
  const s = Math.max(0, Math.ceil(sec))
  return s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : String(s)
}

function duree(sec: number) {
  const m = Math.floor(sec / 60)
  const s = Math.round(sec % 60)
  return m > 0 ? `${m} min ${String(s).padStart(2, '0')} s` : `${s} s`
}

/** Garde l'écran allumé pendant la séance (si le navigateur le permet). */
function useEcranAllume(actif: boolean) {
  useEffect(() => {
    if (!actif || !('wakeLock' in navigator)) return
    let verrou: WakeLockSentinel | null = null
    const demander = () => {
      navigator.wakeLock.request('screen').then((v) => (verrou = v)).catch(() => {})
    }
    demander()
    const surVisibilite = () => document.visibilityState === 'visible' && demander()
    document.addEventListener('visibilitychange', surVisibilite)
    return () => {
      document.removeEventListener('visibilitychange', surVisibilite)
      void verrou?.release().catch(() => {})
    }
  }, [actif])
}

function Visuel({ position }: { position: Position }) {
  const ex = exerciceParId.get(position.bloc.exerciceId)!
  return (
    <Mouvement key={ex.id} id={ex.id} mode="compact" />
  )
}

const bancParle = (ex: Exercice) => (cranBanc(ex) === null ? '' : ` Banc au cran ${cranBanc(ex)}.`)

export default function SeanceGuidee({ seance, retour: adresseRetour = lien.seance, fin }: {
  seance: Seance | null
  /** page où l'on revient en quittant */
  retour?: string
  /** ce qui s'affiche à la fin, selon les numéros des exercices faits */
  fin?: (faits: Set<number>) => ReactNode
}) {
  const liste = useMemo(() => (seance ? etapes(seance) : []), [seance])
  const [index, setIndex] = useState(-1) // -1 : écran « Prêt ? »
  const [reste, setReste] = useState(0)
  const [pause, setPause] = useState(false)
  const [voix, setVoix] = useState(() => chargerPreferences().voix)
  const [fini, setFini] = useState(false)
  const [faits, setFaits] = useState<Set<number>>(new Set())
  const [actif, setActif] = useState(0) // secondes d'effort et de repos (hors pauses)
  const voixRef = useRef(voix)
  voixRef.current = voix

  useEcranAllume(index >= 0 && !fini)
  useEffect(() => {
    enregistrerPreferences({ ...chargerPreferences(), voix })
    if (!voix) taire()
  }, [voix])
  useEffect(() => () => taire(), [])

  const dire = useCallback((t: string) => voixRef.current && parler(t), [])
  const etape: Etape | undefined = liste[index]

  const terminer = useCallback(() => {
    setFini(true)
    dire('Séance terminée. Bravo !')
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
  }, [dire])

  const allerA = useCallback(
    (i: number) => {
      if (i >= liste.length) return terminer()
      const e = liste[Math.max(0, i)]
      setIndex(Math.max(0, i))
      setReste(e.secondes ?? 0)
      // annonces vocales
      if (e.type === 'preparation') {
        const ex = exerciceParId.get(e.prochain.bloc.exerciceId)!
        dire(`Préparez-vous. On commence par ${ex.nom}.`)
      } else if (e.type === 'effort') {
        const ex = exerciceParId.get(e.bloc.exerciceId)!
        dire(`${ex.nom}. ${dosageParle(e)}${e.serie === 1 && e.bloc.adapte && e.bloc.repetitions ? ' Descendre lentement.' : ''}`)
      } else if (e.type === 'reglage') {
        const ex = exerciceParId.get(e.prochain.bloc.exerciceId)!
        dire(`Changement de poids : haltères ${NOM_CHARGE[e.charge]}. Ensuite : ${ex.nom}.${bancParle(ex)}`)
      } else {
        const ex = exerciceParId.get(e.prochain.bloc.exerciceId)!
        dire(e.nouvelExercice ? `Repos, ${e.secondes} secondes. Ensuite : ${ex.nom}.${bancParle(ex)}` : `Repos, ${e.secondes} secondes.`)
      }
    },
    [liste, dire, terminer],
  )

  const terminerEtape = useCallback(() => {
    if (etape?.type === 'effort') setFaits((f) => new Set(f).add(etape.numero))
    allerA(index + 1)
  }, [etape, index, allerA])

  // minuteur
  useEffect(() => {
    if (!etape || pause || fini) return
    let dernier = performance.now()
    const id = window.setInterval(() => {
      const maintenant = performance.now()
      const dt = (maintenant - dernier) / 1000
      dernier = maintenant
      setActif((a) => a + dt)
      const total = etape.secondes
      if (total === undefined) return // répétitions ou réglage des haltères : on attend l'appui
      setReste((r) => {
        const n = r - dt
        const avant = Math.ceil(r)
        const apres = Math.ceil(n)
        if (apres !== avant) {
          if (apres === 10 && total > 15) dire('10 secondes')
          if (apres <= 3 && apres >= 1) bip()
          if (etape.type === 'effort' && etape.bloc.parCote && apres === Math.round(total / 2)) dire('Changez de côté')
        }
        if (n <= 0) {
          bip(true)
          window.setTimeout(terminerEtape, 0)
          return 0
        }
        return n
      })
    }, 200)
    return () => window.clearInterval(id)
  }, [etape, pause, fini, dire, terminerEtape])

  // télécommande ou clavier : espace = pause / série faite, flèches = retour / passer
  useEffect(() => {
    const surTouche = (ev: KeyboardEvent) => {
      if (index < 0 || fini) return
      if (ev.key === ' ' || ev.key === 'Enter') {
        ev.preventDefault()
        if (etape && etape.secondes === undefined) terminerEtape()
        else setPause((p) => !p)
      } else if (ev.key === 'ArrowRight') passer()
      else if (ev.key === 'ArrowLeft') retour()
    }
    window.addEventListener('keydown', surTouche)
    return () => window.removeEventListener('keydown', surTouche)
  })

  if (!seance || liste.length === 0) {
    return (
      <section className="page-vide">
        <p>Aucune séance en cours.</p>
        <a className="bouton-principal" href={adresseRetour}>Choisir une séance</a>
      </section>
    )
  }

  function passer() {
    // passer l'exercice : on va à la transition vers l'exercice suivant (ou à l'exercice si on y est déjà)
    if (!etape) return
    if (etape.type === 'repos' && etape.nouvelExercice) return allerA(index + 1)
    if (etape.type === 'preparation' || etape.type === 'reglage') return allerA(index + 1)
    const versUnAutre = (e: Etape) => e.type === 'reglage' || (e.type === 'repos' && e.nouvelExercice)
    let i = index + 1
    while (i < liste.length && !versUnAutre(liste[i])) i++
    if (i >= liste.length) return terminer()
    allerA(i)
  }

  function retour() {
    if (index <= 0) return allerA(0)
    allerA(index - 1)
  }

  const plein = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      /* non disponible */
    }
  }

  if (fini) {
    const exs = [...faits].sort((a, b) => a - b)
    const tous = [...seance.echauffement, ...seance.corps, ...seance.retourAuCalme]
    return (
      <section className="recap">
        <h1>Séance terminée 🎉</h1>
        <p className="gros">{duree(actif)} · {exs.length} exercice{exs.length > 1 ? 's' : ''} sur {nombreExercices(seance)}</p>
        {fin?.(faits)}
        <ul>
          {tous.map((b, i) => (
            <li key={i} className={faits.has(i + 1) ? 'fait' : 'saute'}>
              {faits.has(i + 1) ? '✓' : '–'} {exerciceParId.get(b.exerciceId)!.nom}
            </li>
          ))}
        </ul>
        {!fin && <p className="aide">Rien n'est enregistré : ce récapitulatif disparaît en quittant la page.</p>}
        <div className="commandes">
          <a className="bouton-principal" href={adresseRetour}>Retour à ma séance</a>
          <a className="puce" href={lien.catalogue}>Exercices</a>
        </div>
      </section>
    )
  }

  if (index < 0) {
    const depart = chargeDepart(seance)
    const premierBanc = [...seance.echauffement, ...seance.corps].map((b) => exerciceParId.get(b.exerciceId)!).find((e) => cranBanc(e) !== null)
    const premier = liste[0].type === 'preparation' ? liste[0].prochain : null
    return (
      <section className="pret">
        <h1>Prêt ?</h1>
        <p className="gros">
          {nombreExercices(seance)} exercices · environ {Math.round(dureeSeance(seance) / 60)} min
        </p>
        {premier && <p>On commence par : <strong>{exerciceParId.get(premier.bloc.exerciceId)!.nom}</strong></p>}
        {depart && <p className="depart-halteres">Mets d'abord tes haltères en <strong>{NOM_REGLAGE[depart]}</strong>.</p>}
        {premierBanc && <p className="depart-halteres">Installe ton banc au <strong>cran {cranBanc(premierBanc)}</strong> pour : {premierBanc.nom.toLowerCase()}.</p>}
        <label className="case-voix">
          <input type="checkbox" checked={voix} onChange={(e) => setVoix(e.target.checked)} /> Annonces vocales
        </label>
        <button
          className="bouton-principal enorme"
          onClick={() => {
            debloquerSon()
            allerA(0)
          }}
        >
          ▶ C'est parti
        </button>
        <p className="aide">Astuce télé : le bouton ⛶ passe en plein écran. Écran du téléphone maintenu allumé pendant la séance.</p>
        <a href={adresseRetour} className="retour">← Revenir à la séance</a>
      </section>
    )
  }

  const position: Position = etape.type === 'effort' ? etape : etape.prochain
  const ex = exerciceParId.get(position.bloc.exerciceId)!
  const enRepetitions = etape.type === 'effort' && etape.secondes === undefined
  const titre =
    etape.type === 'effort' ? ex.nom : etape.type === 'preparation' ? 'Préparez-vous' : etape.type === 'reglage' ? 'Change tes haltères' : 'Repos'

  return (
    <section className={`guidee ${etape.type}`}>
      <header className="haut-guidee">
        <span>
          {SECTIONS[position.section]} · exercice {position.numero}/{nombreExercices(seance)}
        </span>
        <div className="outils">
          <button className="rond" onClick={() => setVoix(!voix)} aria-label={voix ? 'Couper la voix' : 'Activer la voix'}>
            {voix ? '🔊' : '🔇'}
          </button>
          <button className="rond" onClick={plein} aria-label="Plein écran">⛶</button>
          <a className="rond" href={adresseRetour} aria-label="Quitter la séance" onClick={() => taire()}>✕</a>
        </div>
      </header>

      <div className="corps-guidee">
        <div className="infos-guidee">
          <h1 className="titre-guidee">{titre}</h1>
          {etape.type === 'effort' && position.bloc.series > 1 && (
            <p className="serie">Série {position.serie} / {position.bloc.series}</p>
          )}
          {etape.type === 'effort' && poidsBloc(position.bloc) && <p className="poids-guidee">{poidsBloc(position.bloc)}</p>}
          {etape.type === 'effort' && bancTexte(ex) && <p className="banc-guidee">{bancTexte(ex)}</p>}
          {etape.type === 'reglage' ? (
            <>
              <p className="grand-poids">{NOM_REGLAGE[etape.charge]}</p>
              <button className="bouton-principal enorme" onClick={terminerEtape}>✓ C'est réglé</button>
            </>
          ) : enRepetitions ? (
            <>
              <p className="minuteur">
                {position.bloc.repetitions}
                <small> rép.{position.bloc.parCote ? ' par côté' : ''}</small>
              </p>
              <button className="bouton-principal enorme" onClick={terminerEtape}>✓ Série faite</button>
            </>
          ) : (
            <p className={`minuteur ${reste <= 3 ? 'urgent' : ''}`}>{chrono(reste)}</p>
          )}
          {etape.type !== 'effort' && (
            <p className="ensuite">
              Ensuite : <strong>{ex.nom}</strong>
              <span>
                {position.bloc.series > 1 ? `Série ${position.serie}/${position.bloc.series} · ` : ''}
                {position.bloc.secondes ? `${position.bloc.secondes} s` : `${position.bloc.repetitions} rép.`}
                {position.bloc.parCote ? ' par côté' : ''}
              </span>
              {bancTexte(ex) && <span className="banc-guidee">{bancTexte(ex)}</span>}
            </p>
          )}
        </div>
        <div className="visuel-guidee">
          <Visuel position={position} />
        </div>
      </div>

      <footer className="bas-guidee">
        <button className="commande" onClick={retour}>◀ Retour</button>
        <button className="commande principale" onClick={() => setPause(!pause)}>{pause ? '▶ Reprendre' : '❚❚ Pause'}</button>
        <button className="commande" onClick={passer}>Passer ▶</button>
      </footer>
      {pause && <div className="voile-pause" onClick={() => setPause(false)}>En pause · touche pour reprendre</div>}
    </section>
  )
}
