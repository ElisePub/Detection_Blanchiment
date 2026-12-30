import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { envoyer, euros, useApi } from '../api'
import Etat from '../composants/Etat'
import Graphe from '../composants/Graphe'

const LIGNES = [
  ['Comptes dans le réseau', 'comptes', String],
  ['Morceaux séparés', 'morceaux', String],
  ['Plus grand morceau', 'plus_grand_morceau', String],
  ['Comptes isolés', 'comptes_isoles', String],
  ['Volume entre ces comptes', 'volume_eur', euros],
]

/** Ajout de liens : les fraudeurs se réorganisent après la neutralisation. */
function AjoutDeLien({ noeuds, onAjouter }) {
  const [source, setSource] = useState('')
  const [cible, setCible] = useState('')
  const choix = (valeur, changer, nom) => (
    <select value={valeur} onChange={(e) => changer(e.target.value)} aria-label={nom}>
      <option value="">{nom}</option>
      {noeuds.map((n) => <option key={n.id} value={n.id}>{n.id} (morceau {n.numero})</option>)}
    </select>
  )
  return (
    <>
      <h2>Et si les fraudeurs recréent un lien ?</h2>
      <div className="filtres">
        {choix(source, setSource, 'De')}{choix(cible, setCible, 'Vers')}
        <button disabled={!source || !cible || source === cible} onClick={() => onAjouter({ source, target: cible })}>Ajouter</button>
      </div>
    </>
  )
}

export default function Simulateur() {
  const [params, setParams] = useSearchParams()
  const { donnees: hubs, erreur: erreurHubs } = useApi('/hubs?suspects=true&limit=30')
  const compte = params.get('compte') ?? hubs?.[0]?.id
  const [base, setBase] = useState(null) // simulation sans nouveau lien : fixe le dessin
  const [resultat, setResultat] = useState(null)
  const [erreur, setErreur] = useState(null)
  const [neutralise, setNeutralise] = useState(false)

  useEffect(() => {
    if (!compte) return
    let actif = true
    setNeutralise(false)
    setErreur(null)
    setBase(null)
    envoyer('/simulate/remove-hub', { account_ids: [compte] })
      .then((r) => { if (actif) { setBase(r); setResultat(r) } })
      .catch((e) => actif && setErreur(e.message))
    return () => { actif = false }
  }, [compte])

  async function ajouter(lien) {
    const liens = [...resultat.ajouts.map((a) => ({ source: a.source, target: a.cible })), lien]
    try {
      setErreur(null)
      const r = await envoyer('/simulate/remove-hub', { account_ids: [compte], added_links: liens })
      setResultat((actuel) => (actuel.neutralises[0] === compte ? r : actuel))
    } catch (e) {
      setErreur(e.message)
    }
  }

  if (!hubs) return <Etat erreur={erreurHubs} />
  if (!compte) return <p>Aucun compte suspect dans la base.</p>

  const numeros = new Map()
  const survivants = (resultat?.noeuds ?? []).filter((n) => n.morceau_apres !== null).map((n) => {
    if (!numeros.has(n.morceau_apres)) numeros.set(n.morceau_apres, numeros.size + 1)
    return { ...n, numero: numeros.get(n.morceau_apres) }
  })
  return (
    <>
      <h1>Simulateur de robustesse</h1>
      <p className="discret">Si on bloque ce compte, le réseau de fraude s'effondre-t-il ? La base n'est pas modifiée.</p>
      <div className="filtres">
        <label>Compte-hub <select value={compte} onChange={(e) => setParams({ compte: e.target.value })}>
          {!hubs.some((h) => h.id === compte) && <option value={compte}>{compte}</option>}
          {hubs.map((h) => <option key={h.id} value={h.id}>{h.id}, {h.nom} (score {h.score_risque})</option>)}
        </select></label>
        <button onClick={() => { setNeutralise(!neutralise); setResultat(base) }} disabled={!base}>
          {neutralise ? 'Rétablir' : 'Neutraliser'}
        </button>
      </div>
      {!base ? <Etat erreur={erreur} /> : (
        <div className="colonnes">
          <section className="carte">
            <h2>{neutralise ? 'Après neutralisation' : 'Réseau suspect avant neutralisation'}</h2>
            <Graphe noeuds={base.noeuds} liens={base.liens} centres={base.neutralises}
                    retires={neutralise ? base.neutralises : []} ajouts={neutralise ? resultat.ajouts : []}
                    onChoisir={(id) => setParams({ compte: id })} />
          </section>
          <section className="carte">
            <h2>Avant et après</h2>
            <table>
              <thead><tr><th /><th className="droite">Avant</th><th className="droite">Après</th></tr></thead>
              <tbody>
                {LIGNES.map(([nom, cle, format]) => (
                  <tr key={cle}>
                    <td>{nom}</td><td className="droite">{format(resultat.avant[cle])}</td>
                    <td className="droite">{neutralise ? format(resultat.apres[cle]) : '…'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {neutralise && (
              <>
                <div className="verdict" role="status">
                  <b>{resultat.verdict}</b>
                  {resultat.perte_connexion_pct >= 0 &&
                    <p>{resultat.perte_connexion_pct.toLocaleString('fr-FR')} % des paires de comptes restants ne sont plus reliées.</p>}
                </div>
                {survivants.length > 1 && <AjoutDeLien key={compte} noeuds={survivants} onAjouter={ajouter} />}
                {resultat.ajouts.length > 0 && <p className="discret">
                  Liens ajoutés : {resultat.ajouts.map((a) => `${a.source} vers ${a.cible}`).join(', ')}.{' '}
                  <button className="lien" onClick={() => setResultat(base)}>Les retirer</button>
                </p>}
                {erreur && <Etat erreur={erreur} />}
              </>
            )}
          </section>
        </div>
      )}
    </>
  )
}
