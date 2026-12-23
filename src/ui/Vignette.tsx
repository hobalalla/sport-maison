/** Image de l'exercice (tirée du modèle 3D) : aussi rapide à afficher qu'une photo, même hors ligne. */
export default function Vignette({ id, className = 'vignette' }: { id: string; className?: string }) {
  return (
    <img
      className={className}
      src={`${import.meta.env.BASE_URL}vignettes/${id}.webp`}
      alt=""
      width={240}
      height={180}
      loading="lazy"
      decoding="async"
    />
  )
}
