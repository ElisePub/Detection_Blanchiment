import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import Navigation from './composants/Navigation'
import Communautes from './pages/Communautes'
import Compte from './pages/Compte'
import Dashboard from './pages/Dashboard'
import Recherche from './pages/Recherche'
import Robustesse from './pages/Robustesse'
import Simulateur from './pages/Simulateur'
import './style.css'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <Navigation />
      <main>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/recherche" element={<Recherche />} />
          <Route path="/comptes/:id" element={<Compte />} />
          <Route path="/communautes" element={<Communautes />} />
          <Route path="/simulateur" element={<Simulateur />} />
          <Route path="/robustesse" element={<Robustesse />} />
          <Route path="*" element={<p>Page introuvable.</p>} />
        </Routes>
      </main>
    </BrowserRouter>
  </StrictMode>,
)
