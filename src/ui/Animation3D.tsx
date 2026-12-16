import { useEffect, useMemo, useRef, useState } from 'react'
import { demarrerScene, estAllongeSurLeDos, type Lecture, type Vue } from '../engine3d/scene'
import { couleurEffort } from '../engine3d/mannequin'
import type { Animation } from '../engine3d/types'
import { nomMuscle } from './textes'

function webglDisponible(): boolean {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
}

export default function Animation3D({
  anim,
  principaux,
  compact = false,
}: {
  anim: Animation
  principaux: string[]
  /** séance guidée : seulement le mannequin et la légende */
  compact?: boolean
}) {
  const scene = useRef<HTMLDivElement>(null)
  const lecture = useRef<Lecture | null>(null)
  const legende = useRef<HTMLParagraphElement>(null)
  const barres = useRef<Record<string, HTMLDivElement | null>>({})
  const [enCours, setEnCours] = useState(true)
  const [vitesse, setVitesse] = useState(1)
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

  useEffect(() => {
    if (!scene.current) return
    if (!webglDisponible()) {
      setErreur(true)
      return
    }
    let dernierePhase = -1
    lecture.current = demarrerScene(scene.current, anim, {
      surImage(phase, effort) {
        if (phase !== dernierePhase && legende.current) {
          legende.current.textContent = anim.phases[phase].legende
          dernierePhase = phase
        }
        for (const m of muscles) {
          const el = barres.current[m]
          if (!el) continue
          const e = Math.max(0, Math.min(1, effort[m] ?? 0))
          el.style.width = `${Math.round(e * 100)}%`
          el.style.background = `#${couleurEffort(e).getHexString()}`
        }
      },
    })
    // accès pour les vérifications automatiques
    ;(scene.current as HTMLDivElement & { lecture?: Lecture }).lecture = lecture.current
    return () => lecture.current?.detruire()
  }, [anim, muscles])

  if (erreur) return <div className="anim-absente">La 3D n'est pas disponible sur cet appareil.</div>

  const vues: [Vue, string][] = [
    ['iso', 'Iso'],
    ['profil', 'Profil'],
    ['face', estAllongeSurLeDos(anim) ? 'Côté pieds' : 'Face'],
    ['dessus', 'Dessus'],
  ]

  if (compact) {
    return (
      <div className="anim3d compact">
        <div className="scene3d" ref={scene} />
        <p className="legende" ref={legende}>{anim.phases[0].legende}</p>
      </div>
    )
  }

  return (
    <div className="anim3d">
      <div className="scene3d" ref={scene} />
      <p className="legende" ref={legende} aria-live="polite">{anim.phases[0].legende}</p>
      <div className="barres">
        {muscles.map((m) => (
          <div key={m} className="barre-muscle">
            <span>{nomMuscle(m)}</span>
            <div className="barre"><div className="remplissage" ref={(el) => { barres.current[m] = el }} /></div>
          </div>
        ))}
      </div>
      <div className="commandes">
        {vues.map(([v, nom]) => (
          <button key={v} className="puce" onClick={() => lecture.current?.setVue(v)}>{nom}</button>
        ))}
      </div>
      <div className="commandes">
        <button
          className="puce"
          onClick={() => {
            lecture.current?.setLecture(!enCours)
            setEnCours(!enCours)
          }}
        >
          {enCours ? '❚❚ Pause' : '▶ Lecture'}
        </button>
        <label className="vitesse">
          Vitesse
          <input
            type="range" min={0.4} max={1.6} step={0.1} value={vitesse}
            onChange={(e) => {
              const v = parseFloat(e.target.value)
              setVitesse(v)
              lecture.current?.setVitesse(v)
            }}
          />
          <span>{vitesse.toFixed(1).replace('.', ',')}x</span>
        </label>
      </div>
      <p className="aide">Gris = repos, orange = effort modéré, rouge = effort fort. Glisse pour tourner, pince ou molette pour zoomer.</p>
    </div>
  )
}
