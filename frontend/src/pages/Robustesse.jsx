import { useState } from 'react'
import { Link } from 'react-router-dom'
import { appeler, nombre, useApi } from '../api'
import BadgeRisque from '../composants/BadgeRisque'
import Courbe, { STRATEGIES } from '../composants/Courbe'
import Etat from '../composants/Etat'

const JEUX = [
  ['complet', 'le jeu complet (422 726 comptes)'],
  ['extrait', 'l\'extrait chargé (64 067 comptes)'],
]

function Chemins() {
  const [source, setSource] = useState('')
  const [cible, setCible] = useState('')
  const [bloques, setBloques] = useState([])
  const [resultat, setResultat] = useState(null)
  const [erreur, setErreur] = useState(null)

  async function chercher(nouveaux) {
    setBloques(nouveaux)
    setErreur(null)
    const params = new URLSearchParams({ source: source.trim(), target: cible.trim() })
    nouveaux.forEach((b) => params.append('blocked', b))
    try {
      setResultat(await appeler(`/paths?${params}`))
    } catch (e) {
      setResultat(null)
      setErreur(e.message)
    }
  }

  return (
    <section className="carte">
      <h2>Chemins alternatifs</h2>
      <p className="discret">Par où l'argent peut-il aller d'un compte à un autre ? Bloquez un intermédiaire pour voir s'il existe un autre chemin.</p>
      <form onSubmit={(e) => { e.preventDefault(); chercher([]) }}>
        <input required value={source} onChange={(e) => setSource(e.target.value)} placeholder="Compte de départ" aria-label="Compte de départ" />
        <input required value={cible} onChange={(e) => setCible(e.target.value)} placeholder="Compte d'arrivée" aria-label="Compte d'arrivée" />
        <button>Chercher</button>
      </form>
      {erreur && <Etat erreur={erreur} />}
      {bloques.length > 0 && (
        <p>Bloqués : {bloques.join(', ')} <button className="lien" onClick={() => chercher([])}>Tout débloquer</button></p>
      )}
      {resultat && (resultat.comptes ? (
        <ol className="chemin">
          {resultat.comptes.map((c, i) => (
            <li key={c.id}>
              <Link to={`/comptes/${c.id}`}>{c.id}</Link> {c.nom} <BadgeRisque score={c.score_risque} niveau={c.niveau_risque} />
              {i > 0 && i < resultat.comptes.length - 1 &&
                <button className="lien" onClick={() => chercher([...bloques, c.id])}>Bloquer</button>}
            </li>
          ))}
        </ol>
      ) : <p><b>Aucun chemin.</b> L'argent ne peut pas passer entre ces deux comptes{bloques.length > 0 && ' sans les comptes bloqués'}.</p>)}
    </section>
  )
}

export default function Robustesse() {
  const { donnees: toutes, erreur } = useApi('/robustness')
  const [jeu, setJeu] = useState('complet')
  const donnees = toutes?.filter((m) => m.jeu === jeu)
  if (!donnees) return <Etat erreur={erreur} />
  if (!donnees.length) return <p>Aucune mesure : lancez <code>python scripts/robustesse.py</code> dans le dossier bd.</p>
  return (
    <>
      <h1>Robustesse du graphe</h1>
      <p className="discret">On retire de plus en plus de comptes et on regarde si le reste du réseau tient.</p>
      <div className="filtres">
        <label>Mesures sur <select value={jeu} onChange={(e) => setJeu(e.target.value)}>
          {JEUX.filter(([cle]) => toutes.some((m) => m.jeu === cle)).map(([cle, nom]) => <option key={cle} value={cle}>{nom}</option>)}
        </select></label>
        {jeu === 'extrait' && <span className="discret">L'extrait est construit autour des fraudeurs : il exagère le rôle des hubs.</span>}
      </div>
      <div className="moities">
        <section className="carte">
          <h2>Comptes restants encore reliés entre eux</h2>
          <Courbe mesures={donnees} cle="part_connectee" maximum={100} unite=" %" />
        </section>
        <section className="carte">
          <h2>Stabilité des communautés (1 = inchangées)</h2>
          <Courbe mesures={donnees} cle="stabilite_communautes" maximum={1} />
        </section>
      </div>
      <Chemins />
      <section className="carte defile">
        <h2>Toutes les mesures</h2>
        <table>
          <thead><tr>
            <th>Méthode</th><th className="droite">Retirés</th><th className="droite">Encore reliés</th>
            <th className="droite">Morceaux</th><th className="droite">Stabilité</th>
          </tr></thead>
          <tbody>
            {donnees.map((m) => (
              <tr key={m.strategie + m.pourcentage}>
                <td>{STRATEGIES[m.strategie]}</td>
                <td className="droite">{nombre(m.retires)} ({m.pourcentage.toLocaleString('fr-FR')} %)</td>
                <td className="droite">{m.part_connectee.toLocaleString('fr-FR')} %</td>
                <td className="droite">{nombre(m.morceaux)}</td>
                <td className="droite">{m.stabilite_communautes.toLocaleString('fr-FR')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  )
}
