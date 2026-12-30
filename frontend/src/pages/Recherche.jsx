import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useApi } from '../api'
import Etat from '../composants/Etat'
import TableauComptes from '../composants/TableauComptes'

export default function Recherche() {
  const [params, setParams] = useSearchParams()
  const recherche = params.get('q') ?? ''
  const [texte, setTexte] = useState(recherche)
  const { donnees, erreur } = useApi(`/accounts?search=${encodeURIComponent(recherche)}`)
  return (
    <>
      <h1>Recherche de compte</h1>
      <form onSubmit={(e) => { e.preventDefault(); setParams(texte.trim() ? { q: texte.trim() } : {}) }}>
        <input value={texte} onChange={(e) => setTexte(e.target.value)} maxLength={100}
               placeholder="Identifiant ou nom" aria-label="Identifiant ou nom" autoFocus />
        <button>Rechercher</button>
      </form>
      <section className="carte">
        {donnees ? <TableauComptes comptes={donnees} /> : <Etat erreur={erreur} />}
        {donnees?.length === 50 && <p className="discret">Les 50 comptes les plus risqués sont affichés.</p>}
      </section>
    </>
  )
}
