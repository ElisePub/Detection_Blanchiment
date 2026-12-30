import { Link } from 'react-router-dom'
import { useApi } from '../api'
import Etat from '../composants/Etat'

export default function Communautes() {
  const { donnees, erreur } = useApi('/communities?limit=15')
  if (!donnees) return <Etat erreur={erreur} />
  return (
    <>
      <h1>Communautés détectées</h1>
      <p className="discret">Groupes de comptes reliés par des virements ponctuels (Louvain) et contenant au moins un suspect.</p>
      <section className="carte defile">
        <table>
          <thead><tr>
            <th>Groupe</th><th className="droite">Taille</th><th className="droite">Score moyen</th>
            <th className="droite">Suspects</th><th>Comptes principaux</th>
          </tr></thead>
          <tbody>
            {donnees.map((g) => (
              <tr key={g.id}>
                <td>{g.id}</td><td className="droite">{g.taille}</td><td className="droite">{g.score_moyen}</td>
                <td className="droite">{g.suspects}</td>
                <td>{g.principaux.map((c) => <Link className="etiquette" key={c.id} to={`/comptes/${c.id}`}>{c.id} ({c.score_risque})</Link>)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  )
}
