import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { exerciceParId } from '../data'
import { chargerEnCours, effacerEnCours, enregistrerEnCours, type Genre } from '../storage/seances'
import ChoixRemplacant from './ChoixRemplacant'
import type { Exercice } from '../data/types'
import { cranBanc } from '../logic/banc'
import { etapes, nombreExercices, type Etape, type Position } from '../logic/deroule'
import { chargeDepart, dureeSeance, type Seance, type Section } from '../logic/generateur'
import { annonce, apresAvis, seNote, type Avis } from '../logic/effort'
import { chargerEfforts, enregistrerEffort } from '../storage/efforts'
import { compte } from '../logic/journal'
import { garderSeance, solderEnCours } from '../storage/journal'
import AvisRapide from './AvisRapide'
import { nouveauNumero } from './creerSeance'
import { chargerPreferences, enregistrerPreferences } from '../storage/preferencesSeance'
import { bip, debloquerSon, parler, taire } from './voix'
import { lien } from './useRoute'
import Icone, { type NomIcone } from './Icone'
import Mouvement from './Mouvement'
import { freine, minutes, NOM_CHARGE, NOM_REGLAGE, notesBloc } from './textes'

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

const numeroDe = (e: Etape) => (e.type === 'effort' ? e : e.prochain).numero
/** Numéro dans la séance → partie et rang dans cette partie. */
const placeDe = (s: Seance, numero: number): { section: Section; index: number } =>
  numero <= s.echauffement.length
    ? { section: 'echauffement', index: numero - 1 }
    : { section: 'corps', index: numero - 1 - s.echauffement.length }

const bancParle = (ex: Exercice) => (cranBanc(ex) === null ? '' : ` Banc au cran ${cranBanc(ex)}.`)

/** Secondes ajoutées au repos à chaque appui. */
const RALLONGE = 15

export default function SeanceGuidee({ genre = 'libre', seance, changer, retour: adresseRetour = lien.seance, fin }: {
  genre?: Genre
  seance: Seance | null
  /** permet de changer un exercice en cours de route */
  changer?: (s: Seance) => void
  /** page où l'on revient en quittant */
  retour?: string
  /** ce qui s'affiche à la fin, selon les numéros des exercices faits */
  fin?: (faits: Set<number>, passage: string) => ReactNode
}) {
  const liste = useMemo(() => (seance ? etapes(seance) : []), [seance])
  // séance interrompue (page fermée, téléphone en veille…) : on propose de reprendre au même endroit
  const [reprise] = useState(() => {
    const e = chargerEnCours(genre)
    return e && JSON.stringify(e.seance) === JSON.stringify(seance) && e.index < liste.length ? e : null
  })
  const [index, setIndex] = useState(-1) // -1 : écran « Prêt ? »
  const [reste, setReste] = useState(0)
  const [pause, setPause] = useState(false)
  const [voix, setVoix] = useState(() => chargerPreferences().voix)
  const [fini, setFini] = useState(!!reprise?.fini)
  const [faits, setFaits] = useState<Set<number>>(() => new Set(reprise?.fini ? reprise.faits : []))
  const [actif, setActif] = useState(reprise?.fini ? reprise.actif : 0) // secondes d'effort et de repos (hors pauses)
  const [remplace, setRemplace] = useState(false)
  // chaque passage a son numéro : refaire la même séance un autre jour compte à nouveau
  const [passage, setPassage] = useState(() => reprise?.passage ?? nouveauNumero())
  const [efforts, setEfforts] = useState(chargerEfforts)
  const [comptee, setComptee] = useState(false) // ajoutée à « Ma semaine »
  const [consignes, setConsignes] = useState(false) // consignes ouvertes à la demande : le chrono attend
  const voixRef = useRef(voix)
  voixRef.current = voix
  const actifRef = useRef(actif)
  actifRef.current = actif

  useEcranAllume(index >= 0 && !fini)
  useEffect(() => {
    enregistrerPreferences({ ...chargerPreferences(), voix })
    if (!voix) taire()
  }, [voix])
  useEffect(() => () => taire(), [])

  // à chaque étape, on note où on en est
  useEffect(() => {
    if (!seance || (index < 0 && !fini)) return
    const principal = (seance as { numeroPrincipal?: number }).numeroPrincipal
    // fini : il ne reste à garder que la question de fin des séances de pompes
    if (fini && !(genre === 'pompes' && principal && faits.has(principal))) return effacerEnCours(genre)
    enregistrerEnCours(genre, { seance, index: Math.max(0, index), faits: [...faits], actif: Math.round(actifRef.current), fini, passage, date: Date.now() })
  }, [seance, genre, index, faits, fini, passage])

  // séance finie : elle s'ajoute toute seule à « Ma semaine » si elle est assez avancée
  const compter = useCallback(() => {
    if (seance) setComptee(garderSeance(genre, seance, [...faits], actifRef.current / 60, passage))
  }, [seance, genre, faits, passage])
  useEffect(() => {
    const principal = (seance as { numeroPrincipal?: number } | null)?.numeroPrincipal // les pompes du jour suffisent
    if (fini && seance && (compte(faits.size, nombreExercices(seance)) || (principal && faits.has(principal)))) compter()
  }, [fini, seance, faits, compter])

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
      setConsignes(false)
      setReste(e.secondes ?? 0)
      // annonces vocales
      if (e.type === 'preparation') {
        const ex = exerciceParId.get(e.prochain.bloc.exerciceId)!
        dire(`Prépare-toi. On commence par ${ex.nom}.`)
      } else if (e.type === 'effort') {
        const ex = exerciceParId.get(e.bloc.exerciceId)!
        dire(`${ex.nom}. ${dosageParle(e)}${e.serie > 1 ? '' : e.bloc.plusLourd ? ' Prends un peu plus lourd que d\'habitude.' : (e.bloc.adapte && e.bloc.repetitions) || freine(e.bloc, ex) ? ' Descends lentement.' : ''}`)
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

  /** Recommence la séance, ou la reprend là où elle s'était arrêtée. */
  const demarrer = (e: typeof reprise) => {
    debloquerSon()
    // une autre séance était en route : elle compte si elle était assez avancée
    if (!e && chargerEnCours(genre)?.seance.id !== seance?.id) solderEnCours(genre, true)
    setFaits(new Set(e?.faits))
    setActif(e?.actif ?? 0)
    if (!e) setPassage(nouveauNumero())
    allerA(e?.index ?? 0)
  }

  /** Change l'exercice affiché, sans perdre sa place dans la séance. */
  const prendre = (s: Seance) => {
    if (!etape) return
    const p = etape.type === 'effort' ? etape : etape.prochain
    const suite = etapes(s)
    const place = (e: Etape) => (e.type === 'effort' ? e : e.prochain)
    const memePlace = suite.flatMap((e, i) => (place(e).numero === p.numero && place(e).serie === p.serie ? [{ e, i }] : []))
    const { e, i } = memePlace.find((x) => x.e.type === etape.type) ?? memePlace.find((x) => x.e.type === 'effort')!
    if (e.type === 'effort' || e.type !== etape.type) setReste(e.secondes ?? 0)
    setIndex(i)
    changer?.(s)
    dire(`${exerciceParId.get(place(e).bloc.exerciceId)!.nom}. ${dosageParle(place(e))}`)
  }

  /** La réponse règle la dose de la prochaine fois ; toucher la même l'enlève. Les doses des pompes suivent leur programme. */
  const noter = (id: string, avis: Avis) => {
    const s = efforts[id]
    if (s?.seance === passage && s.avis === avis) {
      setEfforts(enregistrerEffort(id, s.avant && (s.avant.cran || s.avant.biens) ? { ...s.avant } : null))
    } else setEfforts(enregistrerEffort(id, apresAvis(s, avis, seance?.parametres.intensite ?? 'Normale', passage)))
  }
  const avisSur = (id: string) => {
    const s = efforts[id]
    const donne = s?.seance === passage ? s : undefined
    const ex = exerciceParId.get(id)!
    return {
      avis: donne?.avis,
      choisir: (a: Avis) => noter(id, a),
      suite: donne && annonce(ex, donne.avant!.cran, donne.cran, (x) => exerciceParId.get(x)?.nom),
    }
  }

  const terminerEtape = useCallback(() => {
    if (etape?.type === 'effort') setFaits((f) => new Set(f).add(etape.numero))
    allerA(index + 1)
  }, [etape, index, allerA])

  // minuteur
  useEffect(() => {
    if (!etape || pause || fini || remplace || consignes) return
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
          if (etape.type === 'effort' && etape.bloc.parCote && apres === Math.round(total / 2)) dire('Change de côté')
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
  }, [etape, pause, fini, remplace, consignes, dire, terminerEtape])

  // télécommande ou clavier : espace = pause / série faite, flèches = retour / passer
  useEffect(() => {
    const surTouche = (ev: KeyboardEvent) => {
      if (index < 0 || fini || remplace) return
      if (ev.key === ' ' || ev.key === 'Enter') {
        ev.preventDefault()
        if (consignes) setConsignes(false)
        else if (etape && etape.secondes === undefined) terminerEtape()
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
        <a className="bouton" href={adresseRetour}>Choisir une séance</a>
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

  /** exercices dont la dose suit les réponses : le corps d'une séance libre, hors étirements */
  const aNoter = (numero: number) => {
    const { section, index: i } = placeDe(seance, numero)
    return genre === 'libre' && section === 'corps' && seNote(exerciceParId.get(seance.corps[i].exerciceId)!)
  }

  if (fini) {
    const exs = [...faits].sort((a, b) => a - b)
    const tous = [...seance.echauffement, ...seance.corps]
    return (
      <section className="recap">
        <header className="tete">
          <h1>Séance terminée, bravo !</h1>
          <p>{duree(actif)}, {exs.length} exercice{exs.length > 1 ? 's' : ''} sur {nombreExercices(seance)}</p>
          {comptee ? <a className="bouton-leger" href={lien.semaine}><Icone nom="coche" taille={18} />Ajoutée à ma semaine</a>
            : exs.length > 0 && <button className="bouton-leger" onClick={compter}><Icone nom="plus" taille={18} />Compter dans ma semaine</button>}
        </header>
        <div className="panneau">
          {fin?.(faits, passage)}
          {genre === 'libre' && exs.some(aNoter) && <p className="discret">C'était comment ? Ta réponse règle la dose de la prochaine fois. Sans réponse, rien ne change.</p>}
          <ul className="faits">
            {tous.map((b, i) => (
              <li key={i} className={faits.has(i + 1) ? 'fait' : 'saute'}>
                <span><Icone nom={faits.has(i + 1) ? 'coche' : 'passer'} taille={18} /> {exerciceParId.get(b.exerciceId)!.nom}
                {!faits.has(i + 1) && <span className="discret">passé</span>}</span>
                {faits.has(i + 1) && aNoter(i + 1) && <AvisRapide {...avisSur(b.exerciceId)} />}
              </li>
            ))}
          </ul>
        </div>
        <div className="action"><a className="bouton" href={genre === 'pompes' ? adresseRetour : lien.seance}>Terminer</a></div>
      </section>
    )
  }

  if (index < 0) {
    const depart = chargeDepart(seance)
    const premierBanc = [...seance.echauffement, ...seance.corps].map((b) => exerciceParId.get(b.exerciceId)!).find((e) => cranBanc(e) !== null)
    const premier = numeroDe(liste[reprise?.index ?? 0])
    const ex = exerciceParId.get([...seance.echauffement, ...seance.corps][premier - 1].exerciceId)!
    return (
      <section className="pret">
        <header className="heros">
          <div className="outils"><a className="rond" href={adresseRetour} aria-label="Revenir à la séance"><Icone nom="retour" /></a></div>
          <h1>{reprise ? 'On reprend ?' : 'Prêt ?'}</h1>
          <p className="sous-titre">
            {reprise ? `Exercice ${premier} sur ${nombreExercices(seance)} : ${ex.nom.toLowerCase()}` : `On commence par : ${ex.nom.toLowerCase()}`}
          </p>
          <Mouvement id={ex.id} mode="apercu3d" />
        </header>
        <div className="panneau">
          {!reprise && depart && <p className="info"><Icone nom="haltere" /><span>Règle tes haltères en <strong>{NOM_REGLAGE[depart]}</strong>.</span></p>}
          {!reprise && premierBanc && <p className="info"><Icone nom="coche" /><span>Installe ton banc au <strong>cran {cranBanc(premierBanc)}</strong> pour : {premierBanc.nom.toLowerCase()}.</span></p>}
          <label className="interrupteur">
            <span>Annonces à voix haute</span>
            <input type="checkbox" role="switch" checked={voix} onChange={(e) => setVoix(e.target.checked)} />
          </label>
          <button className="bouton enorme" onClick={() => demarrer(reprise)}>
            <Icone nom="lire" taille={26} />{reprise ? 'Reprendre' : 'C\'est parti'}
          </button>
          {reprise && <button className="bouton second" onClick={() => demarrer(null)}>Recommencer au début</button>}
          <p className="discret centre">{nombreExercices(seance)} exercices, environ {minutes(dureeSeance(seance))}. L'écran reste allumé.</p>
        </div>
      </section>
    )
  }

  const position: Position = etape.type === 'effort' ? etape : etape.prochain
  const bloc = position.bloc
  const ex = exerciceParId.get(bloc.exerciceId)!
  const total = etape.secondes
  const titre = etape.type === 'effort' ? ex.nom : etape.type === 'preparation' ? 'Prépare-toi' : etape.type === 'reglage' ? 'Change tes haltères' : 'Repos'
  const notes = notesBloc(bloc, ex)
  const dose = `${bloc.secondes ? `${bloc.secondes} s` : `${bloc.repetitions} rép.`}${bloc.parCote ? ' par côté' : ''}`
  const principal: { texte: string; icone: NomIcone; action: () => void } | null =
    consignes ? { texte: 'J\'ai compris', icone: 'coche', action: () => setConsignes(false) }
    : etape.type === 'reglage' ? { texte: 'C\'est réglé', icone: 'coche', action: terminerEtape }
    : etape.type === 'repos' ? { texte: 'Passer le repos', icone: 'passer', action: () => allerA(index + 1) }
    : etape.type === 'preparation' ? { texte: 'Je suis prêt', icone: 'lire', action: () => allerA(index + 1) }
    : total === undefined ? { texte: 'Série faite', icone: 'coche', action: terminerEtape }
    : null

  // avant un nouvel exercice, les consignes entières s'affichent toutes seules
  const nouveau = etape.type === 'preparation' || etape.type === 'reglage' || (etape.type === 'repos' && etape.nouvelExercice)
  const lecture = nouveau || consignes
  // pendant le repos, un appui pour dire comment était l'exercice qu'on vient de faire
  const finie = etape.type === 'repos' || etape.type === 'reglage' ? liste.slice(0, index).findLast((e) => e.type === 'effort') : undefined
  const fait = finie?.type === 'effort' && faits.has(finie.numero) && aNoter(finie.numero) ? exerciceParId.get(finie.bloc.exerciceId) : undefined

  return (
    <section className={`guidee ${etape.type}${lecture ? ' lecture' : ''}`}>
      <div className="scene-guidee">
        <header>
          <div className="segments" role="img" aria-label={`Exercice ${position.numero} sur ${nombreExercices(seance)}`}>
            {Array.from({ length: nombreExercices(seance) }, (_, i) => <i key={i} className={i + 1 < position.numero ? 'fait' : i + 1 === position.numero ? 'ici' : ''} />)}
          </div>
          <button className="rond" onClick={() => setVoix(!voix)} aria-label={voix ? 'Couper la voix' : 'Activer la voix'}><Icone nom={voix ? 'son' : 'muet'} /></button>
          <button className="rond plein-ecran" onClick={plein} aria-label="Plein écran"><Icone nom="plein" /></button>
          <a className="rond" href={adresseRetour} aria-label="Quitter la séance" onClick={() => taire()}><Icone nom="croix" /></a>
        </header>
        <h1>{titre}</h1>
        {etape.type !== 'effort' && <p className="ensuite">Ensuite : <strong>{ex.nom}</strong></p>}
        {notes.length > 0 && <p className="notes">{notes.map((n) => <span key={n}>{n}</span>)}</p>}
        {!remplace && <Mouvement key={ex.id} id={ex.id} mode={lecture ? 'lecture' : 'compact'} />}
        {!lecture && (
          <div className="rappel">
            <p className="essentiel">{ex.essentiel}</p>
            <button className="puce" onClick={() => { taire(); setConsignes(true) }}>Consignes</button>
          </div>
        )}
      </div>

      <div className="commandes-guidee">
        <div className="mesure">
          {etape.type === 'reglage' ? (
            <p className="chiffre mot">{NOM_REGLAGE[etape.charge]}</p>
          ) : (
            <p className={`chiffre ${total !== undefined && reste <= 3 ? 'urgent' : ''}`}>
              {total === undefined ? bloc.repetitions : chrono(reste)}
              <small>{total === undefined ? <> rép.{bloc.parCote && <><br />par côté</>}</> : Math.ceil(reste) >= 60 ? '' : ' s'}</small>
            </p>
          )}
          <p className="serie">
            {bloc.series > 1 ? <>Série<strong>{position.serie} sur {bloc.series}</strong></> : etape.type !== 'effort' && <>À faire<strong>{dose}</strong></>}
            {bloc.series > 1 && etape.type !== 'effort' && <span>{dose}</span>}
            {etape.type === 'effort' && bloc.parCote && total !== undefined && <span>{reste > total / 2 ? 'premier côté' : 'autre côté'}</span>}
          </p>
        </div>
        {total !== undefined && <div className="jauge" aria-hidden="true"><i style={{ transform: `scaleX(${Math.max(0, Math.min(1, reste / Math.max(total, reste)))})` }} /></div>}
        {fait && !consignes && <AvisRapide nom={fait.id === ex.id ? undefined : fait.nom} {...avisSur(fait.id)} />}
        {principal && (
          <div className="principal">
            {etape.type === 'repos' && !consignes && <button className="bouton second" onClick={() => setReste((r) => r + RALLONGE)}>+ {RALLONGE} s</button>}
            <button className="bouton enorme" onClick={principal.action}><Icone nom={principal.icone} taille={26} />{principal.texte}</button>
          </div>
        )}
        <footer>
          <button onClick={retour}><Icone nom="retour" />Retour</button>
          <button onClick={() => setPause(!pause)}><Icone nom={pause ? 'lire' : 'pause'} />{pause ? 'Reprendre' : 'Pause'}</button>
          {changer && <button onClick={() => { taire(); setRemplace(true) }} aria-label="Changer d'exercice"><Icone nom="echange" />Changer</button>}
          <button onClick={passer} aria-label="Passer l'exercice"><Icone nom="passer" />Passer</button>
        </footer>
      </div>

      {remplace && (
        <ChoixRemplacant
          seance={seance}
          {...placeDe(seance, position.numero)}
          choisir={prendre}
          fermer={() => setRemplace(false)}
        />
      )}
      {pause && <button className="voile-pause" onClick={() => setPause(false)}><Icone nom="lire" taille={64} />En pause<small>Touche l'écran pour reprendre</small></button>}
    </section>
  )
}
