// Gris = repos, orange = effort modéré, rouge = effort fort.
export const GRIS = [0xc4, 0xc4, 0xc6]
export const ORANGE = [0xf2, 0x9b, 0x1d]
export const ROUGE = [0xe0, 0x2f, 0x2c]

export function couleurEffort(e: number): string {
  const x = Math.max(0, Math.min(1, e))
  const [a, b, t] = x < 0.5 ? [GRIS, ORANGE, x * 2] : [ORANGE, ROUGE, (x - 0.5) * 2]
  return `rgb(${a.map((c, i) => Math.round(c + (b[i] - c) * t)).join(',')})`
}
