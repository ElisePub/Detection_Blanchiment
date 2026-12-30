"""Requêtes de lecture. Les algorithmes ont déjà écrit leurs résultats sur les nœuds.

Deux sortes de liens : TRANSACTION (tous les virements) et LIEN_PONCTUEL (virements rares, voir bd/README.md).
"""
from .base import SEUILS, lire

RESUME = "c {.id, .nom, .type, .pays, .score_risque, .niveau_risque, .communaute_id}"


def stats() -> dict:
    chiffres = lire(f"""
        MATCH (c:Compte)
        WITH count(c) AS comptes, count(CASE WHEN c.score_risque >= $suspect THEN 1 END) AS comptes_suspects,
             count(DISTINCT c.composante_id) AS composantes
        CALL () {{ MATCH ()-[t:TRANSACTION]->()
                  RETURN count(t) AS transactions, round(coalesce(sum(t.montant_eur), 0.0), 2) AS volume_eur }}
        CALL () {{ MATCH (a:Alerte {{statut: 'active'}}) RETURN count(a) AS alertes_actives }}
        RETURN comptes, comptes_suspects, composantes, transactions, volume_eur, alertes_actives""", **SEUILS)[0]
    chiffres["alertes_par_type"] = lire(
        "MATCH (a:Alerte {statut: 'active'}) RETURN a.type AS type, count(*) AS nombre ORDER BY nombre DESC")
    chiffres["top_risques"] = lire(
        f"MATCH (c:Compte) WHERE c.score_risque > 0 RETURN {RESUME} AS c ORDER BY c.score_risque DESC, c.id LIMIT 10")
    chiffres["top_risques"] = [l["c"] for l in chiffres["top_risques"]]
    chiffres["seuils"] = SEUILS
    return chiffres


def rechercher(texte: str, limite: int) -> list[dict]:
    return [l["c"] for l in lire(f"""
        MATCH (c:Compte) WHERE c.recherche CONTAINS $texte
        RETURN {RESUME} AS c ORDER BY c.score_risque DESC, c.id LIMIT $limite""", texte=texte, limite=limite)]


def compte(id_: str) -> dict | None:
    lignes = lire("""
        MATCH (c:Compte {id: $id})
        RETURN c {.id, .nom, .type, .banque, .pays, .score_risque, .niveau_risque, .facteurs_risque, .communaute_id,
                  est_hub: coalesce(c.est_hub, false), .pagerank, .intermediarite, .volume_entrant, .volume_sortant, .degre_entrant,
                  .degre_sortant, date_ouverture: toString(c.date_ouverture)} AS compte,
          COLLECT { MATCH (a:Alerte)-[:CONCERNE]->(c) RETURN a {.id, .type, .gravite, .description}
                    ORDER BY a.id LIMIT 20 } AS alertes,
          COLLECT { MATCH (c)-[t:TRANSACTION]-(x:Compte)
                    RETURN {id: t.id, date: toString(t.date), montant: t.montant, devise: t.devise, format: t.format,
                            sens: CASE WHEN startNode(t) = c THEN 'sortant' ELSE 'entrant' END,
                            autre_id: x.id, autre_nom: x.nom, autre_score: x.score_risque}
                    ORDER BY t.date DESC LIMIT 100 } AS transactions""", id=id_)
    return {**lignes[0]["compte"], "alertes": lignes[0]["alertes"],
            "transactions": lignes[0]["transactions"]} if lignes else None


def score(id_: str) -> dict | None:
    lignes = lire("""MATCH (c:Compte {id: $id})
        RETURN c.id AS id, c.score_risque AS score, c.niveau_risque AS niveau, c.facteurs_risque AS facteurs""", id=id_)
    return lignes[0] if lignes else None


def sous_graphe(id_: str, profondeur: int, montant_min: float, limite: int, type_lien: str) -> dict | None:
    """Voisinage du compte. Au-delà de la limite, garde les plus proches puis les plus risqués."""
    if not lire("MATCH (c:Compte {id: $id}) RETURN 1 AS ok", id=id_):
        return None
    distances = {id_: 0}
    frontiere, tronque = [id_], False
    for niveau in range(1, profondeur + 1):
        trouves = lire(f"""
            MATCH (a:Compte)-[t:{type_lien}]-(b:Compte)
            WHERE a.id IN $frontiere AND NOT b.id IN $vus AND t.montant_eur >= $montant_min
            WITH DISTINCT b ORDER BY b.score_risque DESC, b.id LIMIT $places
            RETURN b.id AS id""", frontiere=frontiere, vus=list(distances), montant_min=montant_min,
            places=limite - len(distances) + 1)
        frontiere = [l["id"] for l in trouves]
        if len(distances) + len(frontiere) > limite:
            tronque = True
            frontiere = frontiere[:limite - len(distances)]
        distances.update((i, niveau) for i in frontiere)
        if tronque or not frontiere:
            break
    noeuds = [l["c"] for l in lire(f"MATCH (c:Compte) WHERE c.id IN $ids RETURN {RESUME} AS c", ids=list(distances))]
    return {
        "centre": id_, "tronque": tronque,
        "noeuds": [{**n, "distance": distances[n["id"]]} for n in noeuds],
        "liens": liens(list(distances), montant_min, type_lien),
    }


def liens(ids: list[str], montant_min: float = 0, type_lien: str = "LIEN_PONCTUEL") -> list[dict]:
    # Un LIEN_PONCTUEL regroupe déjà un ou deux virements, d'où t.nombre
    return lire(f"""
        MATCH (a:Compte)-[t:{type_lien}]->(b:Compte)
        WHERE a.id IN $ids AND b.id IN $ids AND t.montant_eur >= $montant_min
        RETURN a.id AS source, b.id AS cible, sum(coalesce(t.nombre, 1)) AS nombre, round(sum(t.montant_eur), 2) AS total_eur""",
        ids=ids, montant_min=montant_min)


def hubs(limite: int, suspects: bool) -> list[dict]:
    """suspects=True : comptes qui tiennent le réseau de fraude. Sinon : comptes centraux de toute la banque."""
    return lire("""
        MATCH (c:Compte) WHERE NOT $suspects OR c.score_risque >= $suspect
        RETURN c.id AS id, c.nom AS nom, c.type AS type, c.score_risque AS score_risque,
               c.niveau_risque AS niveau_risque, CASE WHEN $suspects THEN c.intermediarite_suspecte ELSE c.intermediarite END AS intermediarite, c.pagerank AS pagerank,
               c.degre_entrant + c.degre_sortant AS degre
        ORDER BY intermediarite DESC, id LIMIT $limite""", limite=limite, suspects=suspects, **SEUILS)


def communautes(taille_min: int, limite: int) -> list[dict]:
    """Communautés contenant au moins un compte suspect."""
    return lire("""
        MATCH (s:Compte) WHERE s.score_risque >= $suspect
        WITH DISTINCT s.communaute_id AS id
        MATCH (c:Compte {communaute_id: id})
        WITH id, c ORDER BY c.score_risque DESC, c.id
        WITH id, count(c) AS taille, avg(c.score_risque) AS score,
             count(CASE WHEN c.score_risque >= $suspect THEN 1 END) AS suspects,
             collect(c {.id, .nom, .score_risque, .niveau_risque})[..5] AS principaux
        WHERE taille >= $taille_min
        RETURN id, taille, round(score, 1) AS score_moyen, suspects, principaux
        ORDER BY score_moyen DESC, taille DESC, id LIMIT $limite""", taille_min=taille_min, limite=limite, **SEUILS)


def robustesse() -> list[dict]:
    """Mesures enregistrées par bd/scripts/robustesse.py."""
    return [l["m"] for l in lire(
        "MATCH (m:MesureRobustesse) RETURN properties(m) AS m ORDER BY m.jeu, m.strategie DESC, m.pourcentage")]


def chemin(source: str, cible: str, bloques: list[str]) -> list[dict] | None:
    """Plus court trajet de l'argent entre deux comptes, sans passer par les comptes bloqués."""
    lignes = lire(f"""
        MATCH (a:Compte {{id: $source}}), (b:Compte {{id: $cible}})
        MATCH p = shortestPath((a)-[:TRANSACTION*1..15]->(b))
        WHERE none(n IN nodes(p) WHERE n.id IN $bloques)
        RETURN [c IN nodes(p) | {RESUME}] AS comptes""", source=source, cible=cible, bloques=bloques)
    return lignes[0]["comptes"] if lignes else None


def inconnus(ids: list[str]) -> list[str]:
    connus = {l["id"] for l in lire("MATCH (c:Compte) WHERE c.id IN $ids RETURN c.id AS id", ids=ids)}
    return [i for i in ids if i not in connus]
