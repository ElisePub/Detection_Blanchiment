export const NIVEAUX = {
  faible: { nom: 'Faible', couleur: '#9aa5b1' },
  moyen: { nom: 'Moyen', couleur: '#fbb315' },
  eleve: { nom: 'Élevé', couleur: '#f18a59' },
  critique: { nom: 'Critique', couleur: '#dc3c3d' },
}

export default function BadgeRisque({ score, niveau }) {
  const { nom, couleur } = NIVEAUX[niveau] ?? NIVEAUX.faible
  return (
    <span className="badge">
      <i style={{ background: couleur }} />{score} <small>{nom}</small>
    </span>
  )
}
