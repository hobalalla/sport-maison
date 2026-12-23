import { useEffect, useLayoutEffect, useState } from 'react'

// Navigation par l'adresse (#/exercice/squat-goblet) : marche sur GitHub Pages et avec le bouton retour.
export type Route =
  | { page: 'catalogue' }
  | { page: 'exercice'; id: string }
  | { page: 'seance' }
  | { page: 'guidee' }
  | { page: 'pompes' }
  | { page: 'pompes-guidee' }

function lire(): Route {
  const h = window.location.hash.replace(/^#\/?/, '')
  const [page, id] = h.split('/')
  if (page === 'exercice' && id) return { page: 'exercice', id: decodeURIComponent(id) }
  if (page === 'seance' && id === 'go') return { page: 'guidee' }
  if (page === 'seance') return { page: 'seance' }
  if (page === 'pompes') return { page: id === 'go' ? 'pompes-guidee' : 'pompes' }
  return { page: 'catalogue' }
}

// en revenant sur une liste, on la retrouve au même endroit
const positions = new Map<string, number>()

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
    window.scrollTo(0, (page === 'catalogue' || page === 'seance') ? (positions.get(page) ?? 0) : 0)
    const noter = () => positions.set(page, window.scrollY)
    window.addEventListener('scroll', noter, { passive: true })
    return () => window.removeEventListener('scroll', noter)
  }, [route])
  return route
}

export const lien = {
  catalogue: '#/',
  exercice: (id: string) => `#/exercice/${encodeURIComponent(id)}`,
  seance: '#/seance',
  guidee: '#/seance/go',
  pompes: '#/pompes',
  pompesGo: '#/pompes/go',
}
