import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { prefetchPath } from './lib/routes'

// Arranca já o download do código (layout + página) da rota inicial em paralelo,
// em vez de em cascata à medida que o React os vai pedindo.
prefetchPath(window.location.pathname, { withData: false })

// App instalável (PWA): só em produção, para não interferir com o hot reload
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}))
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
