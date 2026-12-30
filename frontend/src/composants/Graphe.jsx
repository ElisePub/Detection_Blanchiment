import cytoscape from 'cytoscape'
import { useEffect, useRef, useState } from 'react'
import { euros } from '../api'
import { NIVEAUX } from './BadgeRisque'

/** Affiche des comptes et leurs flux. Molette : zoom. Clic sur un compte : onChoisir(id). */
export default function Graphe({ noeuds, liens, centres = [], retires = [], ajouts = [], onChoisir }) {
  const cadre = useRef(null)
  const choisir = useRef(onChoisir)
  const [survol, setSurvol] = useState(null)
  const cleCentres = centres.join()
  const cleRetires = retires.join()
  const cleAjouts = ajouts.map((a) => `${a.source}>${a.cible}`).join()

  useEffect(() => { choisir.current = onChoisir })

  useEffect(() => {
    const maximum = Math.max(1, ...liens.map((l) => l.total_eur))
    const cy = cytoscape({
      container: cadre.current,
      maxZoom: 3,
      minZoom: 0.2,
      elements: [
        ...noeuds.map((n) => ({
          data: { ...n, couleur: (NIVEAUX[n.niveau_risque] ?? NIVEAUX.faible).couleur },
        })),
        ...liens.map((l) => ({
          data: { ...l, id: `${l.source}>${l.cible}`, target: l.cible,
                  epaisseur: 1 + 4 * Math.sqrt(l.total_eur / maximum) },
        })),
      ],
      style: [
        { selector: 'node', style: {
          'background-color': 'data(couleur)', label: 'data(id)', width: 24, height: 24, color: '#191919',
          'font-size': 10, 'text-valign': 'bottom', 'text-margin-y': 4, 'min-zoomed-font-size': 8 } },
        { selector: 'edge', style: {
          width: 'data(epaisseur)', 'line-color': '#c3cad2', 'target-arrow-color': '#c3cad2',
          'target-arrow-shape': 'triangle', 'curve-style': 'bezier', 'arrow-scale': 0.8 } },
        { selector: '.centre', style: { width: 36, height: 36, 'border-width': 4, 'border-color': '#191919' } },
        { selector: '.ajout', style: { width: 3, 'line-color': '#257de0', 'target-arrow-color': '#257de0', 'line-style': 'dashed' } },
        { selector: '.retire', style: { opacity: 0.15 } },
      ],
      layout: { name: 'cose', animate: false, randomize: true, nodeRepulsion: 12000, idealEdgeLength: 70, componentSpacing: 60, padding: 25 },
    })
    cy.on('tap', 'node', (e) => choisir.current?.(e.target.id()))
    cy.on('mouseover', 'node', (e) => {
      const n = e.target.data()
      setSurvol(`${n.id}, ${n.nom} : score ${n.score_risque}`)
    })
    cy.on('mouseover', 'edge', (e) => {
      const l = e.target.data()
      if (!l.cible) return setSurvol(`Lien ajouté : ${l.source} vers ${l.target}`)
      setSurvol(`${l.source} vers ${l.cible} : ${euros(l.total_eur)} en ${l.nombre} virement(s)`)
    })
    cy.on('mouseout', 'node, edge', () => setSurvol(null))
    cadre.current.cy = cy
    return () => cy.destroy()
  }, [noeuds, liens])

  // Sans recalculer la disposition, pour bien comparer avant et après
  useEffect(() => {
    const cy = cadre.current.cy
    const dans = (cle) => (n) => cle.split(',').includes(n.id())
    cy.elements().removeClass('centre retire')
    cy.nodes().filter(dans(cleCentres)).addClass('centre')
    const partis = cy.nodes().filter(dans(cleRetires))
    partis.union(partis.connectedEdges()).addClass('retire')
  }, [noeuds, liens, cleCentres, cleRetires])

  useEffect(() => {
    const cy = cadre.current.cy
    cy.edges('.ajout').remove()
    for (const cle of cleAjouts.split(',').filter(Boolean)) {
      const [source, cible] = cle.split('>')
      cy.add({ data: { id: `ajout:${cle}`, source, target: cible }, classes: 'ajout' })
    }
  }, [noeuds, liens, cleAjouts])

  return (
    <div className="graphe">
      <div ref={cadre} className="toile" />
      <div className="legende">
        {Object.values(NIVEAUX).map((n) => <span key={n.nom}><i style={{ background: n.couleur }} />{n.nom}</span>)}
        <span className="info">{survol ?? 'Survolez ou cliquez un élément, molette pour zoomer'}</span>
      </div>
    </div>
  )
}
