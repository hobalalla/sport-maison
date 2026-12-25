const TRACES = {
  retour: 'M15 5l-7 7 7 7',
  suite: 'M9 5l7 7-7 7',
  coche: 'M5 12.5l4.5 4.5L19 7.5',
  croix: 'M6 6l12 12M18 6L6 18',
  son: 'M4 9.5v5h3.5L12 18V6L7.5 9.5zM15.5 9a4 4 0 010 6M18 6.5a8 8 0 010 11',
  muet: 'M4 9.5v5h3.5L12 18V6L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5',
  plein: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
  pause: 'M9 5v14M15 5v14',
  lire: 'M8 5l11 7-11 7z',
  passer: 'M5 5l9 7-9 7zM18 5v14',
  liste: 'M4 6h16M4 12h16M4 18h10',
  chrono: 'M12 8v5l3 2M12 21a8 8 0 100-16 8 8 0 000 16zM10 2h4',
  haltere: 'M3 10v4M6 7v10M18 7v10M21 10v4M6 12h12',
  escalier: 'M3 20h5v-5h5v-5h5V5h3',
  echange: 'M4 8h14M14 4l4 4-4 4M20 16H6M10 12l-4 4 4 4',
  tirage: 'M20 11a8 8 0 10-2.3 6.3M20 5v6h-6',
  corps: 'M12 7.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5zM6 10h12M12 10v5M12 15l-3 6.5M12 15l3 6.5',
  filtre: 'M4 6h16M7 12h10M10 18h4',
  loupe: 'M11 18a7 7 0 100-14 7 7 0 000 14zM16 16l5 5',
  plus: 'M12 5v14M5 12h14',
  moins: 'M5 12h14',
  semaine: 'M5 6h14v14H5zM5 10.5h14M9 3.5V7M15 3.5V7M9 15l2 2 4-4',
  copie: 'M12 4v11M7.5 10.5L12 15l4.5-4.5M5 20h14',
  cible: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 16a4 4 0 100-8 4 4 0 000 8z',
} as const

export type NomIcone = keyof typeof TRACES

/** Icône au trait, de la couleur du texte. Décorative : le bouton porte son propre libellé. */
export default function Icone({ nom, taille = 22 }: { nom: NomIcone; taille?: number }) {
  return (
    <svg className="icone" width={taille} height={taille} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={TRACES[nom]} />
    </svg>
  )
}
