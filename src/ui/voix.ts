// Voix de synthèse du navigateur (gratuite, fonctionne hors ligne si une voix française est installée)

let voixFr: SpeechSynthesisVoice | null = null

function choisirVoix() {
  if (!('speechSynthesis' in window)) return
  const voix = window.speechSynthesis.getVoices()
  voixFr = voix.find((v) => v.lang === 'fr-FR' && v.localService) ?? voix.find((v) => v.lang.startsWith('fr')) ?? null
}
if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  choisirVoix()
  window.speechSynthesis.addEventListener?.('voiceschanged', choisirVoix)
}

export function parler(texte: string) {
  if (!('speechSynthesis' in window)) return
  const s = window.speechSynthesis
  s.cancel()
  const u = new SpeechSynthesisUtterance(texte)
  u.lang = 'fr-FR'
  if (voixFr) u.voice = voixFr
  u.rate = 1
  s.speak(u)
}

export function taire() {
  if ('speechSynthesis' in window) window.speechSynthesis.cancel()
}

let audio: AudioContext | null = null
/** Petit bip pour les dernières secondes. */
export function bip(aigu = false) {
  try {
    audio ??= new AudioContext()
    const o = audio.createOscillator()
    const g = audio.createGain()
    o.frequency.value = aigu ? 1320 : 880
    g.gain.setValueAtTime(0.25, audio.currentTime)
    g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.18)
    o.connect(g).connect(audio.destination)
    o.start()
    o.stop(audio.currentTime + 0.2)
  } catch {
    // pas de son disponible : tant pis
  }
}

/** À appeler sur un appui (les navigateurs ne jouent le son qu'après une action). */
export function debloquerSon() {
  try {
    audio ??= new AudioContext()
    void audio.resume()
  } catch {
    /* rien */
  }
  if ('speechSynthesis' in window) {
    const u = new SpeechSynthesisUtterance('')
    window.speechSynthesis.speak(u)
  }
}
