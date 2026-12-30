"""Que devient le réseau de fraude si on bloque des comptes, ou si les fraudeurs recréent des liens ?

On isole le réseau suspect relié aux comptes choisis, puis on compte ses morceaux
(Weakly Connected Components de GDS) avant et après. Rien n'est modifié dans la base.
"""
from collections import Counter
from uuid import uuid4

from .base import driver, env
from .requetes import RESUME, liens, lire

# Réseau suspect = comptes au-dessus du seuil (et comptes choisis), reliés par des virements ponctuels
PROJECTION = """
    MATCH (a:Compte)
    WHERE (a.score_risque >= $seuil OR a.id IN $choisis) AND NOT a.id IN $retires
    OPTIONAL MATCH (a)-[:LIEN_PONCTUEL]->(b:Compte)
    WHERE (b.score_risque >= $seuil OR b.id IN $choisis) AND NOT b.id IN $retires
    RETURN gds.graph.project($nom, a, b)"""


def _composantes(session, **params) -> dict[str, int]:
    """Numéro de morceau de chaque compte du réseau suspect."""
    nom = f"simulation-{uuid4()}"
    try:
        session.run(PROJECTION, nom=nom, **params).consume()
        # Plus aucun compte : la projection n'existe pas
        if not session.run("RETURN gds.graph.exists($nom) AS ok", nom=nom).single()["ok"]:
            return {}
        return {l["id"]: l["composante"] for l in session.run("""
            CALL gds.wcc.stream($nom) YIELD nodeId, componentId
            RETURN gds.util.asNode(nodeId).id AS id, componentId AS composante""", nom=nom)}
    finally:
        session.run("CALL gds.graph.drop($nom, false) YIELD graphName RETURN graphName", nom=nom).consume()


def _relier(composantes: dict[str, int], ajouts: list[tuple[str, str]]) -> dict[str, int]:
    """Fusionne les morceaux que les nouveaux liens rattachent."""
    resultat = dict(composantes)
    for source, cible in ajouts:
        garde, absorbe = resultat[source], resultat[cible]
        if garde != absorbe:
            resultat = {i: garde if c == absorbe else c for i, c in resultat.items()}
    return resultat


def _etat(composantes: dict[str, int], volume: float) -> dict:
    tailles = sorted(Counter(composantes.values()).values(), reverse=True)
    return {"comptes": len(composantes), "morceaux": len(tailles), "plus_grand_morceau": tailles[0] if tailles else 0,
            "comptes_isoles": tailles.count(1), "volume_eur": round(volume, 2)}


def _paires(composantes: dict[str, int]) -> int:
    """Nombre de couples de comptes encore reliés, directement ou non."""
    return sum(n * (n - 1) // 2 for n in Counter(composantes.values()).values())


def simuler(retires: list[str], ajouts: list[tuple[str, str]], seuil: int) -> dict:
    choisis = retires + [i for lien in ajouts for i in lien]
    params = {"seuil": seuil, "choisis": choisis}
    with driver.session(database=env["NEO4J_DATABASE"]) as s:
        avant = _composantes(s, retires=[], **params)
        apres = _composantes(s, retires=retires, **params)
    apres = _relier(apres, ajouts)

    # On ne garde que le ou les réseaux concernés
    touches = {avant[i] for i in choisis}
    avant = {i: c for i, c in avant.items() if c in touches}
    apres = {i: c for i, c in apres.items() if i in avant}

    noeuds = [l["c"] for l in lire(f"MATCH (c:Compte) WHERE c.id IN $ids RETURN {RESUME} AS c", ids=list(avant))]
    aretes = liens(list(avant))
    volume = sum(a["total_eur"] for a in aretes)
    restant = sum(a["total_eur"] for a in aretes if a["source"] in apres and a["cible"] in apres)

    # Comparaison sur les seuls survivants, pour mesurer la casse et non le simple retrait
    reference = _paires({i: avant[i] for i in apres})
    perte = 1 - _paires(apres) / reference if reference else 0.0
    if not reference:
        verdict = "Aucun réseau suspect à fragmenter autour de cette sélection."
    elif perte >= 0.5:
        verdict = "Le réseau s'effondre : la plupart des comptes ne sont plus reliés entre eux."
    elif perte >= 0.1:
        verdict = "Le réseau est affaibli : une partie des comptes est coupée du reste."
    elif perte >= 0:
        verdict = "Le réseau résiste : les autres comptes restent presque tous reliés."
    else:
        verdict = "Le réseau sort renforcé : les nouveaux liens rattachent d'autres comptes."
    return {
        "neutralises": retires, "ajouts": [{"source": s, "cible": c} for s, c in ajouts],
        "avant": _etat(avant, volume), "apres": _etat(apres, restant),
        "perte_connexion_pct": round(100 * perte, 1), "verdict": verdict,
        "noeuds": [{**n, "morceau_apres": apres.get(n["id"])} for n in noeuds], "liens": aretes,
    }
