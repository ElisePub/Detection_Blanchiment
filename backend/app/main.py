"""API REST entre Neo4j et le frontend. Documentation interactive : http://localhost:8000/docs"""
import unicodedata
from contextlib import asynccontextmanager
from typing import Annotated

from fastapi import FastAPI, HTTPException, Path, Query, Request
from fastapi.responses import JSONResponse
from neo4j.exceptions import DriverError, Neo4jError
from pydantic import BaseModel, Field

from . import requetes, simulation
from .base import SEUILS, driver


@asynccontextmanager
async def cycle_de_vie(_: FastAPI):
    yield
    driver.close()


app = FastAPI(title="Détection de blanchiment", version="0.1.0", lifespan=cycle_de_vie)

IdCompte = Annotated[str, Path(pattern=r"^[A-Za-z0-9_-]{1,64}$")]


@app.exception_handler(DriverError)
@app.exception_handler(Neo4jError)
def erreur_neo4j(_: Request, erreur: Exception):
    print(f"Erreur Neo4j : {erreur}")
    return JSONResponse({"detail": "La base Neo4j ne répond pas. Est-elle démarrée et installée ?"}, status_code=503)


def ou_404(resultat):
    if resultat is None:
        raise HTTPException(404, "Compte introuvable")
    return resultat


@app.get("/stats")
def stats():
    return requetes.stats()


@app.get("/accounts")
def rechercher(search: Annotated[str, Query(max_length=100)] = "", limit: Annotated[int, Query(ge=1, le=200)] = 50):
    texte = unicodedata.normalize("NFD", search.strip().lower())
    return requetes.rechercher("".join(c for c in texte if unicodedata.category(c) != "Mn"), limit)


@app.get("/accounts/{id}")
def compte(id: IdCompte):
    return ou_404(requetes.compte(id))


@app.get("/accounts/{id}/risk-score")
def score(id: IdCompte):
    return ou_404(requetes.score(id))


@app.get("/accounts/{id}/subgraph")
def sous_graphe(id: IdCompte, depth: Annotated[int, Query(ge=1, le=3)] = 1,
                min_amount: Annotated[float, Query(ge=0)] = 0, limit: Annotated[int, Query(ge=2, le=300)] = 80,
                unusual_only: bool = False):
    type_lien = "LIEN_PONCTUEL" if unusual_only else "TRANSACTION"
    return ou_404(requetes.sous_graphe(id, depth, min_amount, limit, type_lien))


@app.get("/hubs")
def hubs(limit: Annotated[int, Query(ge=1, le=100)] = 20, suspects: bool = False):
    return requetes.hubs(limit, suspects)


@app.get("/communities")
def communautes(min_size: Annotated[int, Query(ge=1)] = 3, limit: Annotated[int, Query(ge=1, le=100)] = 20):
    return requetes.communautes(min_size, limit)


@app.get("/robustness")
def robustesse():
    return requetes.robustesse()


IdCorps = Annotated[str, Field(pattern=r"^[A-Za-z0-9_-]{1,64}$")]


def verifier_comptes(ids: list[str]) -> None:
    if inconnus := requetes.inconnus(ids):
        raise HTTPException(404, f"Compte introuvable : {', '.join(inconnus)}")


@app.get("/paths")
def chemins(source: Annotated[str, Query(pattern=r"^[A-Za-z0-9_-]{1,64}$")],
            target: Annotated[str, Query(pattern=r"^[A-Za-z0-9_-]{1,64}$")],
            blocked: Annotated[list[str], Query(max_length=50)] = []):
    if source == target:
        raise HTTPException(422, "Choisissez deux comptes différents")
    if source in blocked or target in blocked:
        raise HTTPException(422, "Le départ et l'arrivée ne peuvent pas être bloqués")
    verifier_comptes([source, target])
    return {"bloques": blocked, "comptes": requetes.chemin(source, target, blocked)}


class Lien(BaseModel):
    source: IdCorps
    target: IdCorps


class Simulation(BaseModel):
    """Comptes à retirer, puis nouveaux liens à ajouter (les fraudeurs qui se réorganisent)."""
    account_ids: list[IdCorps] = Field(min_length=1, max_length=20)
    added_links: list[Lien] = Field(default=[], max_length=20)
    min_score: int = Field(default=SEUILS["suspect"], ge=1, le=100)


@app.post("/simulate/remove-hub")
def simuler(demande: Simulation):
    ids = list(dict.fromkeys(demande.account_ids))
    ajouts = [(l.source, l.target) for l in demande.added_links]
    extremites = list(dict.fromkeys(i for lien in ajouts for i in lien))
    verifier_comptes(ids + extremites)
    if set(extremites) & set(ids):
        raise HTTPException(422, "Un compte neutralisé ne peut pas recevoir de nouveau lien")
    return simulation.simuler(ids, ajouts, demande.min_score)
