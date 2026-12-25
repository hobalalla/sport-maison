import { useState } from 'react'
import { finDeMois, jourDe, jourTexte } from '../logic/dates'
import type { Activite } from '../logic/journal'
import { planMarches, seancesRestantes, type ObjectifMarches as Objectif, type PlanMarches, type SemaineMarches } from '../logic/marches'
import Feuille from './Feuille'
import Icone from './Icone'
import { nombre } from './textes'

const court = (j: string) => jourTexte(j, { day: 'numeric', month: 'short' })

/** Ce qu'il reste à faire cette semaine, en séances raisonnables. */
export function resteTexte(s: SemaineMarches): string {
  const r = seancesRestantes(s)
  if (!r) return `C'est fait pour cette semaine : ${nombre(s.fait)} marches. La suite lundi.`
  const total = `${s.finale ? 'La grande semaine' : 'Cette semaine'} : vise ${nombre(s.cible)}${s.legere ? ' (semaine plus légère)' : ''}. `
  if (r.nombre === 1 && r.taille < 800) return `${total}Encore ${nombre(s.cible - s.fait)} marches.`
  const quoi = `${s.fait ? 'Encore' : 'Par exemple'} ${r.nombre > 1 ? `${r.nombre} séances d'environ ${nombre(r.taille)}` : `une séance d'environ ${nombre(r.taille)}`}.`
  return total + quoi
}

function Barre({ part, texte }: { part: number; texte: string }) {
  return <div className="progres" role="img" aria-label={texte}><i style={{ width: `${Math.max(part > 0 ? 3 : 0, Math.min(100, part * 100))}%` }} /></div>
}

/** La carte de l'objectif, en haut de « Ma semaine ». */
export default function ObjectifMarches({ objectif, journal, changer, ajouter }: {
  objectif?: Objectif
  journal: Activite[]
  changer: (o: Objectif | undefined) => void
  ajouter: () => void
}) {
  const [ouvert, setOuvert] = useState<'plan' | 'reglage' | null>(null)
  const aujourdhui = jourDe()
  const fermer = () => setOuvert(null)
  const reglage = ouvert === 'reglage' && (
    <Reglage objectif={objectif} fermer={fermer} changer={(o) => { changer(o); fermer() }} />
  )
  if (!objectif) {
    return (
      <>
        <button className="rangee-carte" onClick={() => setOuvert('reglage')} aria-haspopup="dialog">
          <Icone nom="escalier" /><span>Objectif marches<small>Cumuler un grand nombre de marches en 7 jours</small></span><Icone nom="plus" taille={20} />
        </button>
        {reglage}
      </>
    )
  }
  const plan = planMarches(objectif, journal, aujourdhui)
  const cette = plan.semaines[0]
  return (
    <div className="objectif">
      <button className="haut-objectif" onClick={() => setOuvert('plan')} aria-haspopup="dialog">
        <span>{nombre(objectif.nombre)} marches en 7 jours<small>d'ici le {jourTexte(objectif.fin, { day: 'numeric', month: 'long' })}</small></span>
        <Icone nom={plan.atteint ? 'coche' : 'suite'} taille={20} />
      </button>
      {plan.atteint ? (
        <p>Objectif atteint le {jourTexte(plan.meilleur.fin!)} : {nombre(plan.meilleur.total)} marches en 7 jours. Bravo !</p>
      ) : (
        <>
          <Barre part={plan.sur7 / objectif.nombre} texte={`${nombre(plan.sur7)} marches sur ${nombre(objectif.nombre)} ces 7 derniers jours`} />
          <p className="legende"><span><strong>{nombre(plan.sur7)}</strong> ces 7 derniers jours</span>{plan.meilleur.total > plan.sur7 && <span>record {nombre(plan.meilleur.total)}</span>}</p>
          <p>{cette ? resteTexte(cette) : 'La date est passée. Choisis-en une nouvelle quand tu veux, tes marches sont gardées.'}</p>
        </>
      )}
      <button className="bouton-leger" onClick={ajouter}><Icone nom="plus" taille={18} />Ajouter des marches</button>
      {ouvert === 'plan' && <Plan plan={plan} objectif={objectif} fermer={fermer} regler={() => setOuvert('reglage')} />}
      {reglage}
    </div>
  )
}

function Plan({ plan, objectif, fermer, regler }: { plan: PlanMarches; objectif: Objectif; fermer: () => void; regler: () => void }) {
  return (
    <Feuille titre="Mon plan marches" haute fermer={fermer} pied={<button className="bouton second" onClick={regler}>Changer l'objectif</button>}>
      <p className="discret">
        On monte petit à petit, en séances de {nombre(1000)} à {nombre(1500)} marches, avec une semaine plus légère de temps en temps. Une seule grande semaine, à la fin : c'est la seule où deux séances le même jour, matin et soir, sont prévues.
        Le plan se recale chaque semaine sur ce que tu as vraiment fait.
      </p>
      {plan.record > 0 && <p>Ta plus belle séance : <strong>{nombre(plan.record)} marches</strong>.</p>}
      {!plan.atteint && plan.semaines.length > 0 && !plan.tenable && (
        <p className="info"><Icone nom="cible" /><span>À ce rythme, la dernière semaine serait plutôt à {nombre(plan.semaines[plan.semaines.length - 1].cible)}. Tu peux décaler la date pour monter sans te faire mal.</span></p>
      )}
      <ol className="plan-marches">
        {plan.semaines.map((s, i) => (
          <li key={s.lundi} className={i === 0 ? 'ici' : ''}>
            <span>{i === 0 ? 'Cette semaine' : court(s.lundi)}{(s.legere || s.finale) && <small>{s.finale ? 'la grande semaine' : 'plus légère'}</small>}</span>
            <span className="piste" aria-hidden="true"><i style={{ width: `${Math.min(100, (s.cible / objectif.nombre) * 100)}%` }} /></span>
            <strong>{nombre(s.cible)}</strong>
          </li>
        ))}
      </ol>
    </Feuille>
  )
}

function Reglage({ objectif, changer, fermer }: { objectif?: Objectif; changer: (o: Objectif | undefined) => void; fermer: () => void }) {
  const aujourdhui = jourDe()
  const [combien, setCombien] = useState(String(objectif?.nombre ?? 10000))
  const [fin, setFin] = useState(objectif?.fin ?? finDeMois(aujourdhui, 3))
  const [record, setRecord] = useState(String(objectif?.record ?? ''))
  const n = Math.round(Number(combien))
  const r = Math.round(Number(record))
  const bon = n >= 1000 && n <= 100000 && fin >= aujourdhui
  return (
    <Feuille
      titre="Objectif marches"
      fermer={fermer}
      pied={
        <div className="deux-boutons">
          {objectif && <button className="bouton second" onClick={() => changer(undefined)}>Retirer</button>}
          <button className="bouton" disabled={!bon} onClick={() => changer({ nombre: n, fin, ...(r > 0 ? { record: r } : {}) })}>C'est parti</button>
        </div>
      }
    >
      <p className="discret">L'objectif est gagné dès que tu cumules ce nombre sur 7 jours de suite, n'importe lesquels.</p>
      <label className="champ"><span>Marches en 7 jours</span><input type="number" inputMode="numeric" min={1000} max={100000} step={500} value={combien} onChange={(e) => setCombien(e.target.value)} /></label>
      <label className="champ"><span>D'ici le</span><input type="date" min={aujourdhui} value={fin} onChange={(e) => e.target.value && setFin(e.target.value)} /></label>
      <label className="champ"><span>Mon record en une séance<small>Facultatif</small></span><input type="number" inputMode="numeric" min={0} max={30000} step={50} placeholder="–" value={record} onChange={(e) => setRecord(e.target.value)} /></label>
    </Feuille>
  )
}
