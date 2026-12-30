"""Accès à Neo4j. Les réglages viennent de bd/.env, partagé avec les scripts de la base."""
import json
import os
from pathlib import Path

from neo4j import GraphDatabase

BD = Path(__file__).resolve().parents[2] / "bd"


def _env() -> dict:
    fichier = BD / ".env"
    if not fichier.exists():
        fichier = BD / ".env.example"
    valeurs = dict(
        ligne.split("=", 1)
        for ligne in fichier.read_text(encoding="utf-8").splitlines()
        if "=" in ligne and not ligne.startswith("#")
    )
    return {k.strip(): os.environ.get(k.strip(), v.strip()) for k, v in valeurs.items()}


env = _env()
SEUILS = json.loads((BD / "parametres.json").read_text(encoding="utf-8"))["seuils"]

driver = GraphDatabase.driver(
    env["NEO4J_URI"],
    auth=(env["NEO4J_USER"], env["NEO4J_PASSWORD"]),
    connection_timeout=5,
    max_transaction_retry_time=5,
    notifications_min_severity="OFF",
)


def lire(requete: str, **params) -> list[dict]:
    resultat = driver.execute_query(requete, params, database_=env["NEO4J_DATABASE"], routing_="r")
    return [l.data() for l in resultat.records]
