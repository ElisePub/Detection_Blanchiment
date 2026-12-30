# Détection de blanchiment d'argent et robustesse du réseau

Projet tutoré 4A APP 2026-2027. Les comptes bancaires sont des nœuds, les virements sont des flèches.
Le projet répond à deux questions :

1. **Quels comptes font du blanchiment ?** Boucles d'argent, dispersions, relais, communautés suspectes, hubs.
2. **Le réseau est-il robuste ?** Que deviennent ses connexions, ses communautés et ses chemins quand on retire
   ou ajoute des éléments ?

```
detection-blanchiment/
├── bd/          base Neo4j : schéma, données, algorithmes, installation automatique
├── backend/     API FastAPI
├── frontend/    interface React, utilisable sur ordinateur et téléphone
└── demarrer.py  lance le backend et le frontend
```

## Installation sur un nouveau PC

À installer d'abord : [Python 3.10+](https://www.python.org/downloads/),
[Docker Desktop](https://www.docker.com/products/docker-desktop/) (le démarrer, avec au moins 4 Go de mémoire) et
[Node.js 22+](https://nodejs.org).

```
python bd/installer.py     # crée toute la base (quelques minutes, internet nécessaire la première fois)
python demarrer.py         # lance le site
```

Sur macOS et Linux, la commande s'appelle souvent `python3`.

| Adresse | Contenu |
|---|---|
| http://localhost:5173 | le site |
| http://localhost:8000/docs | l'API, testable dans le navigateur |
| http://localhost:7474 | Neo4j Browser, identifiants dans `bd/.env` (par défaut `neo4j` / `blanchiment2026`) |

Les données, le modèle et les résultats sont expliqués dans [bd/README.md](bd/README.md).

## Réponse au thème « robustesse d'un large graphe »

| Demande | Où la voir |
|---|---|
| Large volume de données | 64 067 comptes et 730 300 virements, ou tout le jeu IBM avec `--complet` |
| Détection des hubs, impact de leur panne | pages Robustesse et Simulateur |
| Stabilité des communautés | page Robustesse, seconde courbe |
| Suppression d'éléments | Simulateur, bouton Neutraliser |
| Ajout d'éléments | Simulateur, « Et si les fraudeurs recréent un lien ? » |
| Chemins alternatifs | page Robustesse |
| Base NoSQL orientée graphe | Neo4j et Graph Data Science |
| Interface responsive | toutes les pages |

## API

| Route | Rôle |
|---|---|
| `GET /stats` | chiffres du dashboard |
| `GET /accounts?search=` | recherche par identifiant ou nom |
| `GET /accounts/{id}` | détail, alertes, 100 dernières transactions |
| `GET /accounts/{id}/risk-score` | score et raisons |
| `GET /accounts/{id}/subgraph?depth=1&unusual_only=true` | réseau autour du compte |
| `GET /hubs?suspects=true` | comptes qui tiennent le réseau suspect (`false` : les plus centraux de la banque) |
| `GET /communities` | communautés contenant au moins un suspect |
| `GET /robustness` | mesures de robustesse du graphe complet |
| `GET /paths?source=&target=&blocked=` | plus court chemin, en évitant des comptes |
| `POST /simulate/remove-hub` | corps `{"account_ids": ["80154AAF0"], "added_links": []}`, état avant et après |

Tests de l'API (base installée, depuis `backend/`, dans son environnement `.venv`) :
`pip install -r requirements-dev.txt` puis `python -m pytest`.

## Limites de la maquette

- Pas de connexion utilisateur : à garder en local.
- Le score vient de règles à points, pas encore d'un modèle d'IA. Le futur module n'aura qu'à réécrire
  `score_risque` et `niveau_risque` sur les nœuds `Compte`.
