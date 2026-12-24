import type { Animation } from '../engine3d/types'

/** Une consigne et les moments du mouvement où elle s'éclaire. */
export interface LigneConsigne {
  texte: string
  phases: number[]
}

/** En mode consignes, le mannequin va au plus à la moitié de sa vitesse… */
export const RALENTI = 0.5
/** … et une ligne reste éclairée au moins ce temps-là (secondes). */
export const LECTURE_MIN = 1.2
/** Durée moyenne d'une ligne, à vitesse normale, sous laquelle le texte ne s'éclaire plus : il clignoterait. */
const TROP_RAPIDE = 0.6

/** Les consignes regroupées à la main, sinon une ligne par légende différente. */
export function lignesConsignes(anim: Animation): LigneConsigne[] {
  if (anim.consignes) return anim.consignes
  const lignes: LigneConsigne[] = []
  anim.phases.forEach((p, i) => {
    const deja = lignes.find((l) => l.texte === p.legende)
    if (deja) deja.phases.push(i)
    else lignes.push({ texte: p.legende, phases: [i] })
  })
  return lignes
}

/** Durée, à vitesse normale, de chaque passage sur une ligne (phases qui se suivent sur la même ligne), phase par phase. */
function dureesPassages(anim: Animation, lignes: LigneConsigne[]): number[] {
  const ligneDe = anim.phases.map((_, i) => lignes.findIndex((l) => l.phases.includes(i)))
  const durees: number[] = []
  for (let i = 0; i < ligneDe.length; ) {
    let fin = i
    let total = 0
    while (fin < ligneDe.length && ligneDe[fin] === ligneDe[i]) total += anim.phases[fin++].duree
    for (; i < fin; i++) durees[i] = total
  }
  return durees
}

export interface Karaoke {
  /** faux pour les gestes rapides : on affiche le texte sans l'éclairer */
  suivi: boolean
  lignes: LigneConsigne[]
  /** vitesse du mannequin pendant chaque phase, en mode consignes */
  vitesses: number[]
}

/** `execution` : les consignes écrites de l'exercice, pour les gestes trop rapides à suivre ligne par ligne. */
export function karaoke(anim: Animation, execution: string[]): Karaoke {
  const lignes = lignesConsignes(anim)
  const passages = dureesPassages(anim, lignes)
  const cycle = anim.phases.reduce((s, p) => s + p.duree, 0)
  const nbPassages = anim.phases.reduce((s, p, i) => s + p.duree / passages[i], 0)
  if (cycle / nbPassages <= TROP_RAPIDE + 1e-6) {
    return { suivi: false, lignes: execution.map((texte) => ({ texte, phases: [] })), vitesses: anim.phases.map(() => RALENTI) }
  }
  return { suivi: true, lignes, vitesses: passages.map((d) => Math.min(RALENTI, d / LECTURE_MIN)) }
}
