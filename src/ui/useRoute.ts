import { useEffect, useLayoutEffect, useState } from 'react'

// Navigation par l'adresse (#/exercice/squat-goblet) : marche sur GitHub Pages et avec le bouton retour.
export type Route =
  | { page: 'seance' }
  | { page: 'plan' }
  | { page: 'semaine' }
  | { page: 'guidee' }
  | { page: 'pompes' }
  | { page: 'pompes-guidee' }
  | { page: 'catalogue' }
  | { page: 'exercice'; id: string }

function lire(): Route {
  const h = window.location.hash.replace(/^#\/?/, '')
  const [page, id] = h.split('/')
  if (page === 'exercice' && id) return { page: 'exercice', id: decodeURIComponent(id) }
  if (page === 'exercices') return { page: 'catalogue' }
  if (page === 'semaine') return { page: 'semaine' }
  if (page === 'pompes') return { page: id === 'go' ? 'pompes-guidee' : 'pompes' }
  if (page === 'seance' && id === 'go') return { page: 'guidee' }
  if (page === 'seance' && id === 'plan') return { page: 'plan' }
  return { page: 'seance' }
}

// en revenant sur une liste, on la retrouve au même endroit
const positions = new Map<string, number>()
const SE_SOUVIENT = ['catalogue', 'plan']

export function useRoute(): Route {
  const [route, setRoute] = useState(lire)
  useEffect(() => {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual'
    const maj = () => setRoute(lire())
    window.addEventListener('hashchange', maj)
    return () => window.removeEventListener('hashchange', maj)
  }, [])
  useLayoutEffect(() => {
    const { page } = route
    window.scrollTo(0, SE_SOUVIENT.includes(page) ? (positions.get(page) ?? 0) : 0)
    const noter = () => positions.set(page, window.scrollY)
    window.addEventListener('scroll', noter, { passive: true })
    return () => window.removeEventListener('scroll', noter)
  }, [route])
  return route
}

/** Une nouvelle séance s'ouvre en haut de la page. */
export const oublierPosition = (page: 'plan') => positions.delete(page)

export const lien = {
  seance: '#/',
  plan: '#/seance/plan',
  semaine: '#/semaine',
  guidee: '#/seance/go',
  pompes: '#/pompes',
  pompesGo: '#/pompes/go',
  catalogue: '#/exercices',
  exercice: (id: string) => `#/exercice/${encodeURIComponent(id)}`,
}
