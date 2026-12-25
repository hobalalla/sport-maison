import { useEffect, useMemo, useRef, useState } from 'react'
import { animations } from '../data/animations'
import { exerciceParId } from '../data'
import type { Faute } from '../data/fautes'
import { creerFaute } from '../engine3d/fautes'
import { karaoke, RALENTI } from '../logic/consignes'
import { couleurEffort } from '../engine3d/couleurs'
import { estAllongeSurLeDos, obtenirMoteur, webglDisponible, type Moteur, type Vue } from '../engine3d/moteur'
import Icone from './Icone'
import type { ModeAnimation } from './Mouvement'
import { nomMuscle } from './textes'

/** Démarre le moteur et la carte graphique avant qu'on en ait besoin. */
export async function prechauffer() {
  if (!webglDisponible()) return
  const m = await obtenirMoteur()
  // un exercice avec tapis et haltères : toutes les matières sont préparées
  m.prechauffer(animations.get('developpe-sol-halteres')!)
}

interface Props {
  id: string
  mode?: ModeAnimation
  fautes?: Faute[]
  faute?: Faute | null
  choisirFaute?: (f: Faute | null) => void
}

export default function Animation3D({ id, mode = 'complet', fautes, faute = null, choisirFaute }: Props) {
  const anim = animations.get(id)!
  const ex = exerciceParId.get(id)!
  const principaux = ex.musclesPrincipaux
  const texte = useMemo(() => karaoke(anim, ex.execution), [anim, ex])
  const scene = useRef<HTMLDivElement>(null)
  const moteur = useRef<Moteur | null>(null)
  const lignes = useRef<(HTMLLIElement | null)[]>([])
  const phase = useRef(0)
  const barres = useRef<Record<string, HTMLDivElement | null>>({})
  const [enCours, setEnCours] = useState(true)
  const [vitesse, setVitesse] = useState(texte.suivi ? RALENTI : 1)
  const [vue, setVue] = useState<Vue>('iso')
  const [erreur, setErreur] = useState(false)

  // muscles affichés en barres : principaux d'abord, puis ceux qui travaillent le plus
  const muscles = useMemo(() => {
    const max: Record<string, number> = {}
    for (const p of Object.values(anim.poses)) for (const [m, e] of Object.entries(p.effort)) max[m] = Math.max(max[m] ?? 0, e)
    return Object.keys(max)
      .filter((m) => max[m] >= 0.3)
      .sort((a, b) => Number(principaux.includes(b)) - Number(principaux.includes(a)) || max[b] - max[a])
      .slice(0, 6)
  }, [anim, principaux])

  /** Éclaire la ligne du moment et règle l'allure du mannequin pour laisser le temps de la lire. */
  const suivre = useRef(() => {})
  suivre.current = () => {
    const p = phase.current
    texte.lignes.forEach((l, i) => lignes.current[i]?.classList.toggle('ici', texte.suivi && l.phases.includes(p)))
    // texte plus long que la place disponible : la ligne éclairée reste visible
    const ici = lignes.current[texte.lignes.findIndex((l) => l.phases.includes(p))]
    const liste = ici?.parentElement
    if (ici && liste && mode === 'lecture' && liste.scrollHeight > liste.clientHeight + 4) {
      liste.scrollTop = ici.offsetTop - liste.offsetTop - (liste.clientHeight - ici.offsetHeight) / 2
    }
    if (faute) {
      moteur.current?.setVitesse(faute.type === 'vite' ? Math.max(1, vitesse) : vitesse)
      return
    }
    const lente = mode === 'lecture' || (mode === 'complet' && texte.suivi && vitesse <= RALENTI)
    const base = mode === 'complet' ? vitesse : 1
    moteur.current?.setVitesse(lente ? Math.min(texte.vitesses[p], base) : base)
  }
  useEffect(() => suivre.current(), [mode, vitesse, texte, faute])

  useEffect(() => {
    const el = scene.current
    if (!el) return
    if (!webglDisponible()) {
      setErreur(true)
      return
    }
    let annule = false
    obtenirMoteur()
      .then((m) => {
        if (annule) return
        moteur.current = m
        m.afficher(el, anim, {
          surPret: () => el.classList.add('pret3d'),
          surPhase: (p) => {
            phase.current = p
            suivre.current()
          },
          surEffort: (effortDe) => {
            for (const id of muscles) {
              const b = barres.current[id]
              if (!b) continue
              const e = Math.max(0.02, Math.min(1, effortDe(id)))
              b.style.transform = `scaleX(${e.toFixed(3)})`
              b.style.backgroundColor = couleurEffort(e)
            }
          },
        })
        // accès pour les vérifications automatiques
        ;(el as HTMLDivElement & { moteur?: Moteur }).moteur = m
      })
      .catch(() => !annule && setErreur(true))
    return () => {
      annule = true
      el.classList.remove('pret3d')
      moteur.current?.quitter(el)
    }
  }, [anim, muscles])

  // le bon geste ou l'une des erreurs, au même moment du mouvement
  const dejaVue = useRef(false)
  useEffect(() => {
    if (!faute && !dejaVue.current) return
    dejaVue.current = true
    const v = faute?.vue ?? vue
    setVue(v)
    moteur.current?.remplacer(faute ? creerFaute(anim, faute, faute.cle) : anim, faute?.zones ?? [], v)
    // la vue ne change que si l'erreur change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [faute, anim])

  const consignes = (
    <ol className={texte.suivi ? 'consignes suivi' : 'consignes'}>
      {texte.lignes.map((l, i) => <li key={i} ref={(el) => { lignes.current[i] = el }}>{l.texte}</li>)}
    </ol>
  )

  if (erreur) {
    return (
      <div className={`anim3d ${mode}`}>
        <div className="anim-absente">La 3D n'est pas disponible sur cet appareil.</div>
        {mode === 'lecture' && consignes}
      </div>
    )
  }

  const vues: [Vue, string][] = [
    ['iso', 'Trois quarts'],
    ['profil', 'Profil'],
    ['face', estAllongeSurLeDos(anim) ? 'Côté pieds' : 'Face'],
    ['dessus', 'Dessus'],
  ]
  const scene3d = (
    <div className="scene3d" ref={scene}>
      <img className="affiche3d" src={`${import.meta.env.BASE_URL}vignettes/${id}.webp`} alt="" />
    </div>
  )

  if (mode !== 'complet') {
    return (
      <div className={`anim3d ${mode}`}>
        {scene3d}
        {mode === 'lecture' && consignes}
      </div>
    )
  }

  return (
    <div className="anim3d">
      {scene3d}
      <div className="sous-scene">
      {fautes && fautes.length > 0 && (
        <div className="gestes" role="group" aria-label="Le bon geste et les erreurs à éviter">
          <button className="puce bon" aria-pressed={!faute} onClick={() => choisirFaute?.(null)}>
            <Icone nom="coche" taille={18} />Bon geste
          </button>
          {fautes.map((f) => (
            <button key={f.cle} className="puce faute" aria-pressed={f.cle === faute?.cle} onClick={() => choisirFaute?.(f)}>
              <Icone nom="croix" taille={16} />{f.court}
            </button>
          ))}
        </div>
      )}
      {faute && (
        <div className="faute-expliquee" role="status">
          <p className="titre-faute">{faute.titre}</p>
          <p>{faute.conseil}</p>
        </div>
      )}
      <div hidden={!!faute}>{texte.suivi && consignes}</div>
      <div className="barres" hidden={!!faute}>
        {muscles.map((m) => (
          <div key={m} className="barre-muscle">
            <span>{nomMuscle(m)}</span>
            <div className="barre"><div className="remplissage" ref={(el) => { barres.current[m] = el }} /></div>
          </div>
        ))}
      </div>
      <div className="commandes">
        {vues.map(([v, nom]) => (
          <button
            key={v}
            className="puce"
            aria-pressed={v === vue}
            onClick={() => {
              setVue(v)
              moteur.current?.setVue(v)
            }}
          >
            {nom}
          </button>
        ))}
      </div>
      <div className="commandes">
        <button
          className="puce"
          onClick={() => {
            moteur.current?.setLecture(!enCours)
            setEnCours(!enCours)
          }}
        >
          <Icone nom={enCours ? 'pause' : 'lire'} taille={18} />{enCours ? 'Pause' : 'Lecture'}
        </button>
        <label className="vitesse">
          Vitesse
          <input
            type="range" min={0.4} max={1.6} step={0.1} value={vitesse}
            onChange={(e) => {
              setVitesse(parseFloat(e.target.value))
            }}
          />
          <span>{vitesse.toFixed(1).replace('.', ',')}x</span>
        </label>
      </div>
      <p className="discret">{faute ? 'Rouge : la zone qui souffre de cette erreur.' : 'Orange : effort modéré. Rouge : effort fort.'} Glisse sur l'image pour tourner autour, pince pour zoomer.</p>
      </div>
    </div>
  )
}
