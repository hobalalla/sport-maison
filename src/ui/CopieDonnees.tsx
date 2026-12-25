import { useState } from 'react'
import { creerSauvegarde, derniereSauvegarde, lireSauvegarde, noterSauvegarde, restaurer, type Sauvegarde } from '../storage/sauvegarde'
import Feuille from './Feuille'

const quand = (d: string) => new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })

/** Faire une copie de ses données dans un fichier, ou les remettre sur un nouveau téléphone. */
export default function CopieDonnees({ fermer }: { fermer: () => void }) {
  const [faite, setFaite] = useState(derniereSauvegarde)
  const [aRemettre, setARemettre] = useState<Sauvegarde | null>(null)
  const [erreur, setErreur] = useState<string>()
  const sauvegarder = () => {
    const s = creerSauvegarde()
    const adresse = URL.createObjectURL(new Blob([JSON.stringify(s)], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = adresse
    a.download = `sport-maison-${s.date.slice(0, 10)}.json`
    a.click()
    window.setTimeout(() => URL.revokeObjectURL(adresse), 10000)
    noterSauvegarde(s.date)
    setFaite(s.date)
  }
  const lire = async (f: File | undefined) => {
    if (!f) return
    const s = f.size < 5e6 ? lireSauvegarde(await f.text().catch(() => '')) : null
    setARemettre(s)
    setErreur(s ? undefined : 'Ce fichier n\'est pas une sauvegarde de l\'appli.')
  }
  const remettre = () => {
    if (aRemettre && restaurer(aRemettre)) window.location.reload()
    else setErreur('Ton téléphone refuse d\'enregistrer : rien n\'a été changé.')
  }
  return (
    <Feuille titre="Sauvegarder mes données" fermer={fermer}>
      <p>Tes séances, ton programme pompes et tes réglages sont gardés seulement sur ce téléphone. Fais une copie de temps en temps, et range-la ailleurs (mail, Drive…).</p>
      <button className="bouton" onClick={sauvegarder}>Enregistrer une copie</button>
      <p className="discret centre" role="status">{faite ? `Dernière copie : ${quand(faite)}.` : 'Aucune copie pour l\'instant.'}</p>
      <h3>Remettre une copie</h3>
      {aRemettre ? (
        <>
          <p className="alerte">La copie du {quand(aRemettre.date)} va remplacer tout ce qui est dans l'appli sur ce téléphone.</p>
          <div className="deux-boutons">
            <button className="bouton second" onClick={() => setARemettre(null)}>Annuler</button>
            <button className="bouton" onClick={remettre}>Remplacer</button>
          </div>
        </>
      ) : (
        <label className="bouton second">Choisir le fichier<input type="file" accept="application/json,.json" className="cache" onChange={(e) => { void lire(e.target.files?.[0]); e.target.value = '' }} /></label>
      )}
      {erreur && <p className="alerte" role="alert">{erreur}</p>}
    </Feuille>
  )
}
