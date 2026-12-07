import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/fraunces'
import '@fontsource-variable/figtree'
import { registerSW } from 'virtual:pwa-register'
import './styles.css'
import App from './App'
import { installPressFeedback } from './motion'

registerSW({ immediate: true })
installPressFeedback()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
