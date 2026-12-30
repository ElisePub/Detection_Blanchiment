"""Tests sur la vraie base : lancer d'abord bd/installer.py (données fournies)."""
import pytest
from fastapi.testclient import TestClient

from app.main import app


@pytest.fixture(scope="module")
def api():
    with TestClient(app) as client:
        yield client


@pytest.fixture(scope="module")
def suspect(api):
    return api.get("/stats").json()["top_risques"][0]["id"]


def test_stats(api):
    s = api.get("/stats").json()
    assert s["comptes"] > 0 and s["transactions"] > s["comptes"]
    assert s["alertes_actives"] == sum(a["nombre"] for a in s["alertes_par_type"]) > 0


def test_recherche_par_id_et_sans_accent(api, suspect):
    assert [c["id"] for c in api.get("/accounts", params={"search": suspect.lower()}).json()] == [suspect]
    avec = api.get("/accounts", params={"search": "Indépendant 12"}).json()
    assert avec and avec == api.get("/accounts", params={"search": "independant 12"}).json()


def test_detail_et_score(api, suspect):
    c = api.get(f"/accounts/{suspect}").json()
    assert c["transactions"] and c["alertes"]
    r = api.get(f"/accounts/{suspect}/risk-score").json()
    assert r["score"] == c["score_risque"] and r["facteurs"]
    assert not any(cle.startswith("verite") for cle in c)


def test_sous_graphe(api, suspect):
    g = api.get(f"/accounts/{suspect}/subgraph", params={"depth": 2, "limit": 40}).json()
    ids = {n["id"] for n in g["noeuds"]}
    assert suspect in ids and 1 < len(ids) <= 40
    assert all(l["source"] in ids and l["cible"] in ids for l in g["liens"])


def test_hubs_et_communautes(api):
    h = [x["intermediarite"] for x in api.get("/hubs").json()]
    assert h == sorted(h, reverse=True)
    c = [x["score_moyen"] for x in api.get("/communities").json()]
    assert c and c == sorted(c, reverse=True)


def test_simulation(api):
    pertes = []
    for hub in api.get("/hubs", params={"suspects": True, "limit": 15}).json():
        r = api.post("/simulate/remove-hub", json={"account_ids": [hub["id"]]}).json()
        assert r["apres"]["comptes"] == r["avant"]["comptes"] - 1
        assert r["apres"]["volume_eur"] <= r["avant"]["volume_eur"]
        pertes.append((r["avant"]["comptes"], r["perte_connexion_pct"]))
    # Le jeu fourni contient des réseaux fragiles et des réseaux résistants
    assert any(n >= 8 and p >= 50 for n, p in pertes)
    assert any(n >= 8 and p < 10 for n, p in pertes)


def test_simulation_ajout_de_liens(api):
    """Recoudre tous les morceaux doit rendre au réseau sa connexion de départ."""
    hub = api.get("/hubs", params={"suspects": True}).json()[0]["id"]
    seul = api.post("/simulate/remove-hub", json={"account_ids": [hub]}).json()
    representants = {}
    for n in seul["noeuds"]:
        if n["morceau_apres"] is not None:
            representants.setdefault(n["morceau_apres"], n["id"])
    premier, *autres = list(representants.values())[:21]
    assert autres
    r = api.post("/simulate/remove-hub", json={
        "account_ids": [hub], "added_links": [{"source": premier, "target": x} for x in autres]}).json()
    assert r["apres"]["morceaux"] == seul["apres"]["morceaux"] - len(autres)
    assert r["perte_connexion_pct"] < seul["perte_connexion_pct"]
    lien_interdit = {"account_ids": [hub], "added_links": [{"source": hub, "target": premier}]}
    assert api.post("/simulate/remove-hub", json=lien_interdit).status_code == 422


def test_robustesse(api):
    m = {(x["strategie"], x["pourcentage"]): x for x in api.get("/robustness").json() if x["jeu"] == "complet"}
    assert m["hubs", 0]["stabilite_communautes"] == 1
    assert m["hubs", 10]["part_connectee"] < m["hasard", 10]["part_connectee"]


def test_chemin_alternatif(api, suspect):
    voisin = next(l["cible"] for l in api.get(f"/accounts/{suspect}/subgraph", params={"depth": 2}).json()["liens"]
                  if l["source"] != suspect and l["cible"] != suspect)
    direct = api.get("/paths", params={"source": suspect, "target": voisin}).json()["comptes"]
    if direct and len(direct) > 2:
        bloque = direct[1]["id"]
        autre = api.get("/paths", params={"source": suspect, "target": voisin, "blocked": bloque}).json()["comptes"]
        assert autre is None or (bloque not in [c["id"] for c in autre] and len(autre) >= len(direct))
    assert api.get("/paths", params={"source": suspect, "target": suspect}).status_code == 422


def test_erreurs(api):
    assert api.get("/accounts/INCONNU").status_code == 404
    assert api.get("/accounts/INCONNU/subgraph").status_code == 404
    assert api.post("/simulate/remove-hub", json={"account_ids": ["INCONNU"]}).status_code == 404
    assert api.post("/simulate/remove-hub", json={"account_ids": []}).status_code == 422
    assert api.get("/accounts/X/subgraph", params={"depth": 9}).status_code == 422
