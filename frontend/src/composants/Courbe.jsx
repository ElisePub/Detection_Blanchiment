import { useState } from 'react'

const L = 560, H = 260, MARGE = { gauche: 44, droite: 16, haut: 12, bas: 34 }
const COULEURS = { hubs: '#257de0', hasard: '#f47230' }
export const STRATEGIES = { hubs: 'Hubs retirés en premier', hasard: 'Comptes retirés au hasard' }

/** Courbe d'une mesure de robustesse selon le pourcentage de comptes retirés, une ligne par stratégie. */
export default function Courbe({ mesures, cle, maximum, unite = '' }) {
  const [survol, setSurvol] = useState(null)
  const etapes = [...new Set(mesures.map((m) => m.pourcentage))].sort((a, b) => a - b)
  // Étapes à intervalles égaux : l'essentiel se joue avant 1 %
  const x = (p) => MARGE.gauche + (etapes.indexOf(p) * (L - MARGE.gauche - MARGE.droite)) / (etapes.length - 1)
  const y = (v) => H - MARGE.bas - (v / maximum) * (H - MARGE.haut - MARGE.bas)
  const valeur = (v) => `${v.toLocaleString('fr-FR')}${unite}`
  const largeur = (L - MARGE.gauche - MARGE.droite) / (etapes.length - 1)
  return (
    <figure>
      <div className="legende">
        {Object.entries(STRATEGIES).map(([s, nom]) => <span key={s}><i style={{ background: COULEURS[s] }} />{nom}</span>)}
      </div>
      <svg viewBox={`0 0 ${L} ${H}`} role="img" aria-label="Courbe, valeurs détaillées dans le tableau" onMouseLeave={() => setSurvol(null)}>
        {[0, 0.25, 0.5, 0.75, 1].map((t) => (
          <g key={t}>
            <line x1={MARGE.gauche} x2={L - MARGE.droite} y1={y(t * maximum)} y2={y(t * maximum)} stroke="#e6e9ed" />
            <text x={MARGE.gauche - 8} y={y(t * maximum) + 4} textAnchor="end">{valeur(t * maximum)}</text>
          </g>
        ))}
        {etapes.map((p) => <text key={p} x={x(p)} y={H - 12} textAnchor="middle">{p.toLocaleString('fr-FR')} %</text>)}
        {survol !== null && <line x1={x(survol)} x2={x(survol)} y1={MARGE.haut} y2={H - MARGE.bas} stroke="#9aa5b1" />}
        {Object.keys(STRATEGIES).map((s) => {
          const points = mesures.filter((m) => m.strategie === s)
          return (
            <g key={s}>
              <polyline fill="none" stroke={COULEURS[s]} strokeWidth="2"
                        points={points.map((m) => `${x(m.pourcentage)},${y(m[cle])}`).join(' ')} />
              {points.map((m) => (
                <circle key={m.pourcentage} cx={x(m.pourcentage)} cy={y(m[cle])} r="4" fill={COULEURS[s]} stroke="#fff" strokeWidth="2" />
              ))}
            </g>
          )
        })}
        {etapes.map((p) => (
          <rect key={p} x={x(p) - largeur / 2} y={0} width={largeur} height={H} fill="transparent" onMouseEnter={() => setSurvol(p)} />
        ))}
      </svg>
      <figcaption>
        {survol === null
          ? 'Part des comptes retirés. Survolez la courbe pour lire les valeurs.'
          : `${survol.toLocaleString('fr-FR')} % retirés : ` + Object.keys(STRATEGIES).map((s) => {
              const m = mesures.find((n) => n.strategie === s && n.pourcentage === survol)
              return `${valeur(m[cle])} (${s === 'hubs' ? 'hubs' : 'au hasard'})`
            }).join(', ')}
      </figcaption>
    </figure>
  )
}
