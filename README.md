# TP 1 - Suivi de commandes

Dépôt : https://github.com/chailafarah/tp-web-temps-r-el

## Lancer le projet

```bash
docker compose up --build -d
```

Puis ouvrir http://localhost:3000

## API

| Route | Description | Codes |
|---|---|---|
| GET /users | liste des utilisateurs | 200 |
| GET /products | liste des produits | 200 |
| GET /orders | liste des commandes | 200 |
| GET /orders/:id | une commande | 200, 404 |
| POST /orders | créer une commande | 201, 400 (champ invalide), 404 (client ou produit inconnu), 409 (pas assez de stock) |
| PATCH /orders/:id/status | changer le statut | 200, 400 (statut invalide), 404, 409 (passage interdit) |
| POST /orders/:id/cancel | annuler une commande | 200, 404, 409 (plus en préparation) |
| GET /events | flux SSE de toute la boutique | 200 |
| GET /orders/:id/events | flux SSE d'une seule commande | 200, 204 (commande finie, plus rien à envoyer), 404 |

POST /orders : `{ "userId": 1, "productId": 1, "quantity": 2 }`

PATCH /orders/:id/status : `{ "status": "shipped" }` ou `{ "status": "delivered" }`

Les erreurs sont renvoyées comme ça : `{ "error": "message" }`

Evénements SSE : `order-state`, `order-created`, `order-status`, `order-cancelled`, `stock-updated`

Page de suivi : http://localhost:3000/suivi.html?id=1

## Avancement

Fait : F1, F2, F3, F4, F5, F6, F7, F8, F9, F10, B1, B2, B3, B4

Pas fait : rien
