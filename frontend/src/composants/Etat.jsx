export default function Etat({ erreur }) {
  return erreur ? <p className="erreur" role="alert">{erreur}</p> : <p className="discret">Chargement…</p>
}
