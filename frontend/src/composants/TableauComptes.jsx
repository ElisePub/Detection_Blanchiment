import { Link } from 'react-router-dom'
import BadgeRisque from './BadgeRisque'

export default function TableauComptes({ comptes }) {
  if (!comptes.length) return <p className="discret">Aucun compte trouvé.</p>
  return (
    <div className="defile">
      <table>
        <thead><tr><th>Compte</th><th>Nom</th><th>Type</th><th>Pays</th><th>Risque</th></tr></thead>
        <tbody>
          {comptes.map((c) => (
            <tr key={c.id}>
              <td><Link to={`/comptes/${c.id}`}>{c.id}</Link></td>
              <td>{c.nom}</td><td>{c.type}</td><td>{c.pays ?? '?'}</td>
              <td><BadgeRisque score={c.score_risque} niveau={c.niveau_risque} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
