import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { catalogue, exercices } from '../data'
import { NIVEAUX, type Niveau } from '../data/types'
import { DUREES, ENVIES, ZONES_SEANCE, generer, possible, type Parametres, type Seance } from '../logic/generateur'
import { chargerCourbatures, enregistrerCourbatures } from '../storage/courbaturesDuJour'
import { chargerPreferences, enregistrerPreferences } from '../storage/preferencesSeance'
import { chargerReglages, enregistrerMateriel } from '../storage/reglages'
import { chargerEnCours, effacerEnCours } from '../storage/seances'
import ChoixMateriel, { materielResume } from './ChoixMateriel'
import CorpsCourbatures from './CorpsCourbatures'
import Feuille from './Feuille'
import Icone, { type NomIcone } from './Icone'
import { nomCourt } from './textes'
import { lien, oublierPosition } from './useRoute'

type Reglage = 'duree' | 'envie' | 'zone' | 'niveaux' | 'materiel' | 'courbatures'

const DETAIL_ENVIE: Record<Parametres['envie'], string> = {
  Muscu: 'Se renforcer, avec ou sans haltères',
  Cardio: 'Travailler son souffle',
  Mixte: 'Un peu des deux',
  Mobilité: 'S\'assouplir en douceur',
}
const DETAIL_NIVEAU: Record<Niveau, string> = {
  Débutant: 'Mouvements simples',
  Intermédiaire: 'Demande un peu d\'habitude',
  Avancé: 'Difficile, pour se dépasser',
}

/** Ajoute ou retire un niveau, en gardant toujours au moins un choix, du plus simple au plus dur. */
const basculerNiveau = (niveaux: Niveau[], n: Niveau): Niveau[] => {
  const suite = NIVEAUX.filter((x) => (x === n ? !niveaux.includes(x) : niveaux.includes(x)))
  return suite.length ? suite : niveaux
}
const niveauxResume = (n: Niveau[]) => (n.length === NIVEAUX.length ? 'Tous' : n.length === 1 ? n[0] : n.map((x) => (x === 'Intermédiaire' ? 'Interm.' : x)).join(' + '))

/** L'accueil : choisir sa séance sur un seul écran. */
export default function PreparerSeance({ seance, setSeance }: { seance: Seance | null; setSeance: (s: Seance) => void }) {
  const [prefs, setPrefs] = useState(chargerPreferences)
  const [monMateriel, setMonMateriel] = useState(() => chargerReglages().monMateriel)
  const [courbatures, setCourbatures] = useState(chargerCourbatures)
  const [enCours, setEnCours] = useState(() => chargerEnCours('libre'))
  const [ouvert, setOuvert] = useState<Reglage | null>(null)
  useEffect(() => enregistrerCourbatures(courbatures), [courbatures])
  useEffect(() => enregistrerPreferences(prefs), [prefs])
  useEffect(() => enregistrerMateriel(monMateriel), [monMateriel])

  const p = prefs.parametres
  const maj = (x: Partial<Parametres>) => setPrefs({ ...prefs, parametres: { ...p, ...x } })
  const fermer = () => setOuvert(null)
  const [restants, total] = useMemo(() => {
    const sans = exercices.filter((e) => possible(e, { niveaux: p.niveaux, monMateriel }, catalogue))
    return [sans.filter((e) => possible(e, { niveaux: p.niveaux, monMateriel, courbatures }, catalogue)).length, sans.length]
  }, [p.niveaux, monMateriel, courbatures])

  const preparer = () => {
    setSeance(generer({ ...p, monMateriel, courbatures }, catalogue))
    oublierPosition('plan')
    window.location.hash = lien.plan
  }

  const tuile = (reglage: Reglage, libelle: string, valeur: string) => (
    <button className="tuile" onClick={() => setOuvert(reglage)} aria-haspopup="dialog">
      <span>{libelle}</span>
      <strong>{valeur}</strong>
    </button>
  )
  const rangee = (icone: NomIcone, texte: string, reglage: Reglage) => (
    <button className="rangee" onClick={() => setOuvert(reglage)} aria-haspopup="dialog">
      <Icone nom={icone} /><span>{texte}</span><Icone nom="suite" taille={18} />
    </button>
  )
  /** liste de réponses : une seule possible, le panneau se referme dès qu'on choisit */
  const options = <T extends string | number>(valeurs: readonly T[], choix: T, choisir: (v: T) => void, texte: (v: T) => ReactNode) => (
    <div className="options">
      {valeurs.map((v) => (
        <button key={String(v)} className="option" aria-pressed={v === choix} onClick={() => { choisir(v); fermer() }}>{texte(v)}{v === choix && <Icone nom="coche" />}</button>
      ))}
    </div>
  )
  const deux = (titre: string, detail: string) => <span>{titre}<small>{detail}</small></span>
  const terminer = <button className="bouton" onClick={fermer}>C'est bon</button>
  const muscles = Object.keys(courbatures)

  return (
    <section className="accueil">
      <header className="heros">
        <img src={`${import.meta.env.BASE_URL}heros-seance.webp`} alt="" width={860} height={640} />
        <h1>Ma séance</h1>
      </header>
      <div className="panneau">
        {enCours && !enCours.fini && (
          <div className="reprendre">
            <a href={lien.guidee} onClick={() => setSeance(enCours.seance)}><Icone nom="lire" />Reprendre la séance commencée</a>
            <button onClick={() => { effacerEnCours('libre'); setEnCours(null) }} aria-label="Abandonner la séance commencée"><Icone nom="croix" /></button>
          </div>
        )}
        <div className="tuiles">
          {tuile('duree', 'Durée', `${p.duree} min`)}
          {tuile('envie', 'Envie', p.envie)}
          {tuile('zone', 'Zone', p.zone)}
          {tuile('niveaux', p.niveaux.length > 1 ? 'Niveaux' : 'Niveau', niveauxResume(p.niveaux))}
        </div>
        <div className="rangees">
          {rangee('haltere', materielResume(monMateriel), 'materiel')}
          {rangee('corps', muscles.length ? `Courbatures : ${muscles.map(nomCourt).join(', ').toLowerCase()}` : 'Aucune courbature aujourd\'hui', 'courbatures')}
          {seance && !enCours && (
            <a className="rangee" href={lien.plan}><Icone nom="liste" /><span>Revoir la dernière séance préparée</span><Icone nom="suite" taille={18} /></a>
          )}
        </div>
        <button className="bouton" onClick={preparer}>Préparer ma séance</button>
      </div>

      {ouvert === 'duree' && <Feuille titre="Durée" fermer={fermer}>{options(DUREES, p.duree, (duree) => maj({ duree }), (v) => `${v} min`)}</Feuille>}
      {ouvert === 'envie' && <Feuille titre="Envie du jour" fermer={fermer}>{options(ENVIES, p.envie, (envie) => maj({ envie }), (v) => deux(v, DETAIL_ENVIE[v]))}</Feuille>}
      {ouvert === 'zone' && <Feuille titre="Zone à travailler" fermer={fermer}>{options(ZONES_SEANCE, p.zone, (zone) => maj({ zone }), (v) => v)}</Feuille>}
      {ouvert === 'niveaux' && (
        <Feuille titre="Niveaux des exercices" fermer={fermer} pied={terminer}>
          <p className="discret">Choisis-en un ou plusieurs : la séance les mélange.</p>
          <div className="options">
            {NIVEAUX.map((n) => (
              <button key={n} className="option" aria-pressed={p.niveaux.includes(n)} onClick={() => maj({ niveaux: basculerNiveau(p.niveaux, n) })}>
                {deux(n, DETAIL_NIVEAU[n])}{p.niveaux.includes(n) && <Icone nom="coche" />}
              </button>
            ))}
          </div>
        </Feuille>
      )}
      {ouvert === 'materiel' && (
        <Feuille titre="Mon matériel" fermer={fermer} pied={terminer}>
          <ChoixMateriel
            monMateriel={monMateriel}
            setMonMateriel={setMonMateriel}
            haltere={{ duree: p.duree, changements: p.changements ?? 1, setChangements: (changements) => maj({ changements }) }}
          />
        </Feuille>
      )}
      {ouvert === 'courbatures' && (
        <Feuille titre="Mes courbatures" haute fermer={fermer} pied={terminer}>
          <CorpsCourbatures courbatures={courbatures} setCourbatures={setCourbatures} restants={restants} total={total} />
        </Feuille>
      )}
    </section>
  )
}
