# bibliotheque-backend

API Express + MongoDB (Mongoose) de l'application Bibliothèque : comptes utilisateurs,
liens (avec détection de vidéo et favicon) rangés dans des rubriques.

## Démarrer en local

Prérequis : Node.js 20.19 ou plus, et une base MongoDB (Atlas, ou en local :
`docker run -d -p 27017:27017 mongo:8`).

```bash
npm install
cp .env.example .env        # puis remplir les valeurs
npm run db:indexes          # crée les index (une fois par base)
npm run dev                 # redémarre à chaque modification
```

L'API écoute sur `http://localhost:3001`. `GET /health` indique si l'API et la base répondent.

## Variables d'environnement

Voir `.env.example`. Obligatoires : `MONGODB_URI` (ou l'ancien `CONNECTION_STRING`),
`JWT_SECRET` (32 caractères minimum, exigé en production) et `ALLOWED_TLDS`.
L'application refuse de démarrer si l'une d'elles manque.

## Tests

```bash
npm test
```

Les tests d'intégration utilisent `mongodb://127.0.0.1:27017/biblio_test`
(ou `MONGODB_URI_TEST`) et vident cette base : ne jamais les pointer sur une vraie base.
Ils sont ignorés si aucune base n'est joignable.

## Routes

Toutes les réponses ont la forme `{ result, data?, error? }`.
Les routes `/liens` et `/rubriques` demandent l'en-tête `Authorization: Bearer <token>`.

| Méthode | Route | Corps | Rôle |
|---|---|---|---|
| POST | `/auth/users/register` | `username, firstname, email, password` | Inscription, renvoie `token` |
| POST | `/auth/users/login` | `email, password` | Connexion, renvoie `token` |
| GET | `/auth` | | Utilisateur connecté |
| POST | `/auth/forgotPassword` | `email` | Envoie un lien de réinitialisation (15 min, usage unique) |
| PUT | `/auth/users/reset-password` | `token, password` | Nouveau mot de passe |
| POST | `/liens` | `data: [{ href, description?, motsClefs?, salles? }]` (20 max) | Ajoute des liens et les range dans les rubriques nommées dans `salles` |
| PUT | `/liens/favoris/:lienId` | | Inverse le statut favori |
| GET | `/liens/favoris` | | Liens favoris |
| POST | `/rubriques` | `name` | Crée une rubrique |
| GET | `/rubriques` | | Rubriques triées, avec leurs liens |
| PUT | `/rubriques/newname/:id` | `name` | Renomme une rubrique |
| PUT | `/rubriques` | `data: [{ _id, position }]` | Réordonne les rubriques |

## Déploiement (Vercel)

1. Base : MongoDB Atlas via l'intégration Vercel Marketplace (injecte `MONGODB_URI`).
   Utilisateur de base avec le rôle `readWrite` sur la seule base de l'application.
2. Variables à définir dans Vercel : `JWT_SECRET`, `ALLOWED_TLDS`, `FRONTEND_URL`,
   `CORS_ORIGIN`, `MAIL_ADDRESS`, `MAIL_PASSWORD`.
3. Créer les index de la base de production : `MONGODB_URI=… NODE_ENV=production npm run db:indexes`.
   (En production, Mongoose ne crée pas les index automatiquement.)

## Sécurité, en bref

- Les URL de liens sont validées (domaines autorisés, pas d'IP, pas d'adresse interne,
  y compris après redirection) avant tout appel réseau.
- Les mots de passe ne sont jamais renvoyés (`select: false`).
- Les jetons de réinitialisation sont aléatoires, stockés hachés, à usage unique,
  et effacés automatiquement par un index TTL.
- Limitation de débit sur la connexion, l'inscription et le mot de passe oublié.
