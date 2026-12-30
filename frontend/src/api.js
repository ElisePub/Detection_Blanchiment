import { useEffect, useState } from 'react'

export async function appeler(chemin, options) {
  const reponse = await fetch(`/api${chemin}`, options)
  const corps = await reponse.json().catch(() => null)
  if (!reponse.ok) {
    throw new Error(typeof corps?.detail === 'string' ? corps.detail : 'Le backend ne répond pas correctement.')
  }
  return corps
}

export const envoyer = (chemin, donnees) =>
  appeler(chemin, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(donnees),
  })

/** Charge un chemin de l'API et le recharge quand il change. */
export function useApi(chemin) {
  const [etat, setEtat] = useState({ chemin: null, donnees: null, erreur: null })
  useEffect(() => {
    let actif = true
    appeler(chemin)
      .then((donnees) => actif && setEtat({ chemin, donnees, erreur: null }))
      .catch((e) => actif && setEtat({ chemin, donnees: null, erreur: e.message }))
    return () => { actif = false }
  }, [chemin])
  return etat.chemin === chemin ? etat : { donnees: null, erreur: null }
}

export const nombre = (n) => Math.round(n).toLocaleString('fr-FR')
export const euros = (n) =>
  n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })
export const eurosCourt = (n) =>
  n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', notation: 'compact', maximumFractionDigits: 1 })
