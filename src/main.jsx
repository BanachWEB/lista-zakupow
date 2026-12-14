import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import './index.css'
import { applyTheme } from './lib/motyw.js'

// Motyw (jasny/ciemny) przed pierwszym narysowaniem, żeby ekran nie mignął w złym kolorze
applyTheme()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
