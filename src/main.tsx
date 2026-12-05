import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './app/App'
import { initPwa } from './features/pwa/pwa'
import './design/index.css'

const root = document.getElementById('root')
if (!root) throw new Error('#root element missing in index.html')

initPwa()

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
