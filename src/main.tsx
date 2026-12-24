import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './ui/App'
import { prechargerEnArrierePlan } from './ui/prechargement'
import '@fontsource-variable/outfit'
import './ui/styles.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

prechargerEnArrierePlan()
// demande au navigateur de ne pas effacer l'avancement quand la place manque
void navigator.storage?.persist?.().catch(() => {})
