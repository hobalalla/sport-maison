import { useEffect, useState } from 'react'

// Navigation par l'adresse (#/exercice/squat-goblet) : marche sur GitHub Pages et avec le bouton retour.
export type Route =
  | { page: 'catalogue' }
  | { page: 'exercice'; id: string }
  | { page: 'seance' }
  | { page: 'guidee' }

function lire(): Route {
  const h = window.location.hash.replace(/^#\/?/, '')
  const [page, id] = h.split('/')
  if (page === 'exercice' && id) return { page: 'exercice', id: decodeURIComponent(id) }
  if (page === 'seance' && id === 'go') return { page: 'guidee' }
  if (page === 'seance') return { page: 'seance' }
  return { page: 'catalogue' }
}

export function useRoute(): Route {
  const [route, setRoute] = useState(lire)
  useEffect(() => {
    const maj = () => {
      setRoute(lire())
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', maj)
    return () => window.removeEventListener('hashchange', maj)
  }, [])
  return route
}

export const lien = {
  catalogue: '#/',
  exercice: (id: string) => `#/exercice/${encodeURIComponent(id)}`,
  seance: '#/seance',
  guidee: '#/seance/go',
}
