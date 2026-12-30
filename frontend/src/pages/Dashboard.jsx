import { eurosCourt, nombre, useApi } from '../api'
import Etat from '../composants/Etat'
import TableauComptes from '../composants/TableauComptes'

const TYPES = {
  BOUCLE: "Boucles d'argent",
  DISPERSION: 'Dispersions vers de nombreux comptes',
  RELAIS: 'Relais par des intermédiaires',
  HUB: 'Hubs du réseau suspect',
}

export default function Dashboard() {
  const { donnees: s, erreur } = useApi('/stats')
  if (!s) return <Etat erreur={erreur} />
  const chiffres = [
    ['Comptes', nombre(s.comptes)],
    ['Transactions', nombre(s.transactions)],
    ['Volume échangé', eurosCourt(s.volume_eur)],
    ['Comptes suspects', nombre(s.comptes_suspects)],
    ['Alertes actives', nombre(s.alertes_actives)],
  ]
  const maximum = Math.max(1, ...s.alertes_par_type.map((a) => a.nombre))
  return (
    <>
      <h1>Vue d'ensemble</h1>
      <div className="chiffres">
        {chiffres.map(([nom, valeur]) => <div className="carte" key={nom}><span>{nom}</span><b>{valeur}</b></div>)}
      </div>
      <div className="colonnes">
        <section className="carte">
          <h2>Comptes les plus risqués</h2>
          <TableauComptes comptes={s.top_risques} />
        </section>
        <section className="carte">
          <h2>Alertes actives par type</h2>
          {s.alertes_par_type.map((a) => (
            <div className="barre" key={a.type}>
              <span>{TYPES[a.type] ?? a.type}</span><b>{a.nombre}</b>
              <i style={{ width: `${(100 * a.nombre) / maximum}%` }} />
            </div>
          ))}
        </section>
      </div>
    </>
  )
}
