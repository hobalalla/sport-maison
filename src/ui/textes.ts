import { materielParId, muscleParId } from '../data'
import type { Dosage } from '../data/types'

export const nomMuscle = (id: string) => muscleParId.get(id)?.nom ?? id

export function materielTexte(ids: string[], optionnel: string[]): string {
  const noms = ids.map((m) => materielParId.get(m)?.nom ?? m)
  const opt = optionnel.map((m) => (materielParId.get(m)?.nom ?? m).toLowerCase())
  if (noms.length === 0) return opt.length ? `Aucun ou ${opt.join(', ')}` : 'Sans matériel'
  return noms.join(', ') + (opt.length ? ` (+ ${opt.join(', ')} possible)` : '')
}

export function dosageTexte(d: Dosage): string {
  const effort = d.repetitions ? `${d.repetitions} répétitions` : `${d.secondes} s`
  return `${d.series} × ${effort}${d.parCote ? ' par côté' : ''}, repos ${d.repos} s`
}

export function dosageBloc(b: { series: number; repetitions?: number; secondes?: number; repos: number; parCote: boolean }): string {
  const effort = b.secondes ? `${b.secondes} s` : `${b.repetitions} rép.`
  const series = b.series > 1 ? `${b.series} × ` : ''
  const repos = b.series > 1 ? ` · repos ${b.repos} s` : ''
  return `${series}${effort}${b.parCote ? ' par côté' : ''}${repos}`
}
