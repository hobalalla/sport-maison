// Prépare la 3D pendant que l'utilisateur lit la première page : la première fiche s'ouvre alors sans attente.
type Module = typeof import('./Animation3D')

let charge: Module | null = null
/** Le module 3D s'il est déjà en mémoire. */
export const animation3DPrete = () => charge

export async function chargerAnimation3D(): Promise<Module> {
  charge ??= await import('./Animation3D')
  return charge
}

const auCalme = (f: () => void) =>
  'requestIdleCallback' in window ? window.requestIdleCallback(f, { timeout: 2500 }) : setTimeout(f, 600)

export function prechargerEnArrierePlan() {
  auCalme(() => {
    chargerAnimation3D()
      .then(({ prechauffer }) => auCalme(() => void prechauffer().catch(() => {})))
      .catch(() => {}) // pas de réseau : on réessaiera à l'ouverture d'une fiche
  })
}
