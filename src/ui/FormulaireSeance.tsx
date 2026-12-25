import { useState } from 'react'
import { jourDe, type Jour } from '../logic/dates'
import { ORDRE_TYPES, TYPES, typesAvecMarches, type Activite, type TypeSeance } from '../logic/journal'
import ChoixJour from './ChoixJour'
import { nouveauNumero } from './creerSeance'
import Feuille from './Feuille'
import { nombre } from './textes'

const entier = (t: string, max: number) => {
  const n = Math.round(Number(t))
  return t.trim() && Number.isFinite(n) && n > 0 ? Math.min(n, max) : undefined
}

/** Une séance faite ailleurs, une marche, des marches d'escalier : on déclare le strict minimum. Sert aussi à corriger une séance. */
export default function FormulaireSeance({ initiale, jour: jourPropose, marches: surMarches, enregistrer, supprimer, fermer }: {
  /** séance à corriger ; absente : nouvelle séance */
  initiale?: Activite
  jour?: Jour
  /** ouvert depuis l'objectif marches : on ne demande d'abord que le nombre */
  marches?: boolean
  enregistrer: (a: Activite) => void
  supprimer?: () => void
  fermer: () => void
}) {
  const [jour, setJour] = useState(initiale?.jour ?? jourPropose ?? jourDe())
  const [types, setTypes] = useState<TypeSeance[]>(initiale?.types ?? [])
  const [marches, setMarches] = useState(String(initiale?.marches ?? ''))
  const [minutes, setMinutes] = useState(String(initiale?.minutes ?? ''))
  const nb = entier(marches, 30000)
  const tous = typesAvecMarches(types, nb)
  const valider = () => {
    const { marches: _, minutes: __, ...base } = initiale ?? { id: nouveauNumero(), ajout: Date.now(), source: 'declaree' as const }
    const m = entier(minutes, 900)
    enregistrer({ ...base, jour, types: tous, ...(nb ? { marches: nb } : {}), ...(m ? { minutes: m } : {}) })
  }
  const champMarches = (
    <label className="champ">
      <span>Marches d'escalier<small>À la machine. Compte comme du cardio.</small></span>
      <input type="number" inputMode="numeric" min={0} max={30000} step={50} placeholder="0" value={marches} autoFocus={surMarches} onChange={(e) => setMarches(e.target.value)} />
    </label>
  )
  return (
    <Feuille
      titre={initiale ? 'Modifier la séance' : surMarches ? 'Ajouter des marches' : 'Ajouter une séance'}
      fermer={fermer}
      pied={
        <div className="deux-boutons">
          {supprimer && <button className="bouton second" onClick={supprimer}>Supprimer</button>}
          <button className="bouton" disabled={tous.length === 0} onClick={valider}>Enregistrer</button>
        </div>
      }
    >
      {surMarches && champMarches}
      <h3>Quel jour ?</h3>
      <ChoixJour jour={jour} choisir={setJour} />
      <h3>{surMarches ? 'Autre chose dans la même séance ?' : 'Qu\'est-ce que tu as fait ?'}</h3>
      <div className="puces">
        {ORDRE_TYPES.map((t) => (
          <button key={t} className="puce" aria-pressed={tous.includes(t)} disabled={t === 'cardio' && !!nb} onClick={() => setTypes(types.includes(t) ? types.filter((x) => x !== t) : [...types, t])}>{TYPES[t]}</button>
        ))}
      </div>
      <p className="discret">Tu peux en choisir plusieurs : ça reste une seule séance.</p>
      {!surMarches && champMarches}
      <label className="champ">
        <span>Durée en minutes<small>Facultatif</small></span>
        <input type="number" inputMode="numeric" min={0} max={900} step={5} placeholder="–" value={minutes} onChange={(e) => setMinutes(e.target.value)} />
      </label>
      {initiale?.exercices && <p className="discret">Séance de l'appli : {nombre(initiale.exercices.length)} exercices faits sur {nombre(initiale.prevus ?? initiale.exercices.length)}.</p>}
      {supprimer && initiale?.pompes && <p className="discret">La supprimer annule aussi ce qu'elle a changé dans le programme pompes.</p>}
    </Feuille>
  )
}
