import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { catalogue, exercices } from '../data'
import { TECHNIQUES, type Technique } from '../data/types'
import { INTENSITES, type Intensite } from '../logic/effort'
import { DUREES, ENVIES, ZONES_SEANCE, possible, type Parametres, type Seance } from '../logic/generateur'
import { chargerCourbatures, enregistrerCourbatures } from '../storage/courbaturesDuJour'
import { chargerPreferences, enregistrerPreferences } from '../storage/preferencesSeance'
import { chargerReglages, enregistrerMateriel } from '../storage/reglages'
import { jourDe } from '../logic/dates'
import { conseil, fatigue } from '../logic/journal'
import { chargerJournal, solderEnCours } from '../storage/journal'
import { chargerEnCours } from '../storage/seances'
import ChoixMateriel, { materielResume } from './ChoixMateriel'
import CorpsCourbatures from './CorpsCourbatures'
import Feuille from './Feuille'
import Icone, { type NomIcone } from './Icone'
import { creerSeance } from './creerSeance'
import { DETAIL_TECHNIQUE, nomCourt } from './textes'
import { lien, oublierPosition } from './useRoute'

type Reglage = 'duree' | 'envie' | 'zone' | 'intensite' | 'techniques' | 'materiel' | 'courbatures'

const DETAIL_ENVIE: Record<Parametres['envie'], string> = {
  Muscu: 'Se renforcer, avec ou sans haltères',
  Cardio: 'Travailler son souffle',
  Mixte: 'Un peu des deux',
  Mobilité: 'S\'assouplir en douceur',
}
const DETAIL_INTENSITE: Record<Intensite, string> = {
  Tranquille: 'Moins de répétitions, plus de repos',
  Normale: 'Ta dose habituelle, qui suit tes progrès',
  Intense: 'Plus de répétitions, moins de repos',
}

/** Ajoute ou retire une technique, en gardant toujours au moins un choix, de la plus simple à la plus exigeante. */
const basculer = (techniques: Technique[], t: Technique): Technique[] => {
  const suite = TECHNIQUES.filter((x) => (x === t ? !techniques.includes(x) : techniques.includes(x)))
  return suite.length ? suite : techniques
}
const NOMS: Record<Technique, string> = { Simple: 'simples', 'À apprendre': 'à apprendre', Technique: 'techniques' }
const techniquesResume = (t: Technique[]) =>
  t.length === TECHNIQUES.length ? 'Tous les mouvements' : `Mouvements ${t.map((x) => NOMS[x]).join(' et ')}`

/** L'accueil : choisir sa séance sur un seul écran. */
export default function PreparerSeance({ seance, setSeance }: { seance: Seance | null; setSeance: (s: Seance) => void }) {
  const [prefs, setPrefs] = useState(chargerPreferences)
  const [monMateriel, setMonMateriel] = useState(() => chargerReglages().monMateriel)
  const [courbatures, setCourbatures] = useState(chargerCourbatures)
  const [enCours, setEnCours] = useState(() => chargerEnCours('libre'))
  const [ouvert, setOuvert] = useState<Reglage | null>(null)
  const [recent] = useState(() => fatigue(chargerJournal(), jourDe()))
  useEffect(() => enregistrerCourbatures(courbatures), [courbatures])
  useEffect(() => enregistrerPreferences(prefs), [prefs])
  useEffect(() => enregistrerMateriel(monMateriel), [monMateriel])

  const p = prefs.parametres
  const idee = conseil(recent, p)
  const maj = (x: Partial<Parametres>) => setPrefs({ ...prefs, parametres: { ...p, ...x } })
  const fermer = () => setOuvert(null)
  const [restants, total] = useMemo(() => {
    const sans = exercices.filter((e) => possible(e, { techniques: p.techniques, monMateriel }, catalogue))
    return [sans.filter((e) => possible(e, { techniques: p.techniques, monMateriel, courbatures }, catalogue)).length, sans.length]
  }, [p.techniques, monMateriel, courbatures])

  const preparer = () => {
    setSeance(creerSeance({ ...p, monMateriel, courbatures }))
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
            <button onClick={() => { solderEnCours('libre', true); setEnCours(null) }} aria-label="Abandonner la séance commencée"><Icone nom="croix" /></button>
          </div>
        )}
        <div className="tuiles">
          {tuile('duree', 'Durée', `${p.duree} min`)}
          {tuile('envie', 'Envie', p.envie)}
          {tuile('zone', 'Zone', p.zone)}
          {tuile('intensite', 'Intensité', p.intensite ?? 'Normale')}
        </div>
        {idee && <p className="idee"><span>{idee.texte}</span><button className="puce" onClick={() => maj(idee.reglage)}>{idee.bouton}</button></p>}
        <div className="rangees">
          {rangee('haltere', materielResume(monMateriel), 'materiel')}
          {rangee('cible', techniquesResume(p.techniques), 'techniques')}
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
      {ouvert === 'intensite' && <Feuille titre="Intensité du jour" fermer={fermer}>{options(INTENSITES, p.intensite ?? 'Normale', (intensite) => maj({ intensite }), (v) => deux(v, DETAIL_INTENSITE[v]))}</Feuille>}
      {ouvert === 'techniques' && (
        <Feuille titre="Technique des mouvements" fermer={fermer} pied={terminer}>
          <p className="discret">Ce qu'il faut savoir faire, pas la fatigue. Choisis-en un ou plusieurs : la séance les mélange.</p>
          <div className="options">
            {TECHNIQUES.map((t) => (
              <button key={t} className="option" aria-pressed={p.techniques.includes(t)} onClick={() => maj({ techniques: basculer(p.techniques, t) })}>
                {deux(t, DETAIL_TECHNIQUE[t])}{p.techniques.includes(t) && <Icone nom="coche" />}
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
