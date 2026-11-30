import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import { initPwa } from './features/pwa/pwa'
import './styles/global.css'

const root = document.getElementById('root')
if (!root) throw new Error('#root element missing in index.html')

initPwa()

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
