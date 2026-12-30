import { NavLink } from 'react-router-dom'

const LIENS = [
  ['/', 'Dashboard'],
  ['/recherche', 'Recherche'],
  ['/communautes', 'Communautés'],
  ['/robustesse', 'Robustesse'],
  ['/simulateur', 'Simulateur'],
]

export default function Navigation() {
  return (
    <header>
      <strong>Détection de blanchiment</strong>
      <nav>
        {LIENS.map(([vers, nom]) => <NavLink key={vers} to={vers} end>{nom}</NavLink>)}
      </nav>
    </header>
  )
}
