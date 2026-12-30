import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { euros, useApi } from '../api'
import BadgeRisque from '../composants/BadgeRisque'
import Etat from '../composants/Etat'
import Graphe from '../composants/Graphe'

export default function Compte() {
  const { id } = useParams()
  const naviguer = useNavigate()
  const [profondeur, setProfondeur] = useState(1)
  const [minimum, setMinimum] = useState(0)
  const [ponctuels, setPonctuels] = useState(true)
  const { donnees: c, erreur } = useApi(`/accounts/${id}`)
  const graphe = useApi(`/accounts/${id}/subgraph?depth=${profondeur}&min_amount=${minimum}&unusual_only=${ponctuels}`)
  if (!c) return <Etat erreur={erreur} />
  const infos = [
    ['Type', c.type], ['Pays', c.pays ?? 'inconnu'], ['Banque', c.banque ?? 'inconnue'], ...(c.date_ouverture ? [['Ouvert le', c.date_ouverture]] : []),
    ['Argent reçu', euros(c.volume_entrant)], ['Argent envoyé', euros(c.volume_sortant)],
    ['Payeurs', c.degre_entrant], ['Bénéficiaires', c.degre_sortant], ['Communauté', c.communaute_id],
  ]
  return (
    <>
      <h1>{c.nom} <small>{c.id}</small> <BadgeRisque score={c.score_risque} niveau={c.niveau_risque} /></h1>
      <div className="colonnes">
        <section className="carte">
          <h2>Réseau autour du compte</h2>
          <div className="filtres">
            <label>Profondeur <select value={profondeur} onChange={(e) => setProfondeur(+e.target.value)}>
              {[1, 2, 3].map((n) => <option key={n}>{n}</option>)}
            </select></label>
            <label>Liens <select value={ponctuels} onChange={(e) => setPonctuels(e.target.value === 'true')}>
              <option value="true">Virements ponctuels</option><option value="false">Tous les virements</option>
            </select></label>
            <label>Montant total d'au moins <select value={minimum} onChange={(e) => setMinimum(+e.target.value)}>
              {[0, 1000, 10000, 100000].map((n) => <option key={n} value={n}>{euros(n)}</option>)}
            </select></label>
          </div>
          {graphe.donnees
            ? <Graphe noeuds={graphe.donnees.noeuds} liens={graphe.donnees.liens} centres={[id]}
                      onChoisir={(autre) => naviguer(`/comptes/${autre}`)} />
            : <Etat erreur={graphe.erreur} />}
          {graphe.donnees?.noeuds.length === 1 && <p className="discret">Aucun lien de ce type.</p>}
          {graphe.donnees?.tronque && <p className="discret">Réseau limité à 80 comptes, les plus risqués d'abord.</p>}
        </section>
        <section className="carte">
          <h2>Informations</h2>
          <dl>{infos.map(([nom, valeur]) => <div key={nom}><dt>{nom}</dt><dd>{valeur}</dd></div>)}</dl>
          <h2>Pourquoi ce score</h2>
          {c.facteurs_risque.length
            ? <ul>{c.facteurs_risque.map((f) => <li key={f}>{f}</li>)}</ul>
            : <p className="discret">Aucun signal suspect.</p>}
          <h2>Alertes ({c.alertes.length}{c.alertes.length === 20 && ' premières'})</h2>
          <ul>{c.alertes.map((a) => <li key={a.id}>{a.description}</li>)}</ul>
          <Link className="bouton" to={`/simulateur?compte=${c.id}`}>Simuler sa neutralisation</Link>
        </section>
      </div>
      <section className="carte">
        <h2>Transactions récentes</h2>
        <div className="defile haut">
          <table>
            <thead><tr><th>Date</th><th>Sens</th><th>Moyen</th><th>Autre compte</th><th>Score</th><th className="droite">Montant</th></tr></thead>
            <tbody>
              {c.transactions.map((t) => (
                <tr key={t.id}>
                  <td>{new Date(t.date).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}</td>
                  <td>{t.sens === 'entrant' ? 'Reçu de' : 'Envoyé à'}</td>
                  <td>{t.format}</td>
                  <td><Link to={`/comptes/${t.autre_id}`}>{t.autre_id}</Link> {t.autre_nom}</td>
                  <td>{t.autre_score}</td>
                  <td className="droite">
                    {t.montant.toLocaleString('fr-FR', { style: 'currency', currency: t.devise })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  )
}
