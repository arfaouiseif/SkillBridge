# SkillBridge

**Plateforme d'échange de compétences entre étudiants, sans argent.**
Quelqu'un qui sait enseigner *X* et veut apprendre *Y* est mis en relation avec quelqu'un qui sait enseigner *Y* et veut apprendre *X*.

Code, design, langues, bricolage, musique, méthodologie : chaque compétence est un pont vers une autre.

> Projet Web, SUP'COM 2025/2026 : Groupe 7, Arfaoui Seifeddine et Mokchaha Rayhan.

---

## Sommaire

1. [Fonctionnalités](#fonctionnalités)
2. [Architecture](#architecture)
3. [Choix technologiques](#choix-technologiques)
4. [Le matching](#le-matching)
5. [Réservation, chat et avis](#réservation-chat-et-avis)
6. [Aperçu de l'API](#aperçu-de-lapi)
7. [Architecture du front-end](#architecture-du-front-end)
8. [Architecture du back-end](#architecture-du-back-end)
9. [Identité visuelle](#identité-visuelle)
10. [Structure du dépôt](#structure-du-dépôt)
11. [Lancer le projet](#lancer-le-projet)
12. [Équipe et organisation](#équipe-et-organisation)

---

## Fonctionnalités

Chaque fonctionnalité est suivie séparément : la colonne **API** indique si le back-end est implémenté, testé et fonctionnel, la colonne **Interface** si l'écran correspondant est fait.

| Fonctionnalité | API | Interface |
|---|---|---|
| Page d'accueil publique (proposition de valeur, fonctionnement en 3 étapes) | Sans objet | Disponible |
| Inscription et connexion (JWT), routes protégées | Disponible | Disponible |
| Profil membre : informations, compétences enseignées et recherchées (niveau, mode) | Disponible | Disponible |
| Catalogue des membres : recherche par compétence ou par nom, filtres par catégorie, pagination | Disponible | Disponible |
| Correspondances personnalisées avec score de 0 à 100 | Disponible | Disponible |
| Profil public d'un membre (moyenne des avis incluse) | Disponible | Disponible |
| Disponibilités d'un enseignant et réservation de sessions (calendrier) | Disponible | Disponible |
| Suivi des sessions : accepter, refuser, annuler, terminer | Disponible | Disponible |
| Chat en temps réel : messages instantanés, accusés de lecture, saisie en cours, présence en ligne | Disponible | En cours |
| Avis après une session (note, commentaire, étiquettes) | Disponible | À venir |
| Meilleurs enseignants par compétence et « Recommandé pour vous » | Disponible | À venir |
| Tableau de bord | Sans objet (données existantes) | À venir |

---

## Architecture

SkillBridge est une **application web à trois niveaux** : une application Angular (interface), une API REST Node.js (logique métier) et une base PostgreSQL (données). Le tout est écrit en **TypeScript de bout en bout**.

```mermaid
flowchart LR
    B["Navigateur<br/>Angular"] -->|"HTTP /api + JWT"| A["API REST<br/>Node.js · Express · TypeScript"]
    A -->|"Prisma"| D[("PostgreSQL")]
    B <-.->|"Socket.IO : temps réel"| A
```

### Principes

- **Contrat d'API d'abord (contract-first).** Le fichier [`docs/openapi.yaml`](docs/openapi.yaml) est la source de vérité partagée entre le front et le back. Les types TypeScript du front (`frontend/src/app/core/models/api.models.ts`) reprennent ce contrat.
- **Une API sans état.** L'authentification repose sur un jeton JWT envoyé à chaque requête. Le serveur ne garde aucune session en mémoire.
- **Le front ne parle qu'à l'API.** En développement, le serveur Angular redirige `/api` vers l'API (proxy), ce qui évite les problèmes de CORS (l'API autorise aussi l'origine `http://localhost:4200`).
- **La logique métier vit côté serveur.** Le score de matching, les règles de réservation et la validation des données sont calculés par l'API. Le front affiche et valide en amont pour l'ergonomie.
- **Envoi par REST, réception en direct.** Les messages sont envoyés par l'API REST (validation et codes d'erreur au même endroit), puis poussés en temps réel aux deux participants par Socket.IO. Les événements ne sont pas rejoués : après une déconnexion, le front recharge les données par REST. Les événements sont décrits dans [`docs/realtime.md`](docs/realtime.md).

### Authentification

```mermaid
sequenceDiagram
    participant U as Utilisateur
    participant F as Angular
    participant A as API
    U->>F: Email et mot de passe
    F->>A: POST /api/auth/login
    A-->>F: Jeton JWT et profil
    F->>F: Stocke le jeton (localStorage)
    U->>F: Ouvre une page protégée
    F->>F: Garde de route : jeton présent ?
    F->>A: GET /api/... (intercepteur : Authorization Bearer)
    A-->>F: Données
    Note over F,A: Si l'API répond 401, l'intercepteur déconnecte l'utilisateur
```

Côté API : le mot de passe est haché avec **bcryptjs** avant d'être stocké, et il n'est jamais renvoyé. Le jeton JWT est signé avec `JWT_SECRET` et reste valable 7 jours. Le middleware `requireAuth` le vérifie sur toutes les routes protégées. À la connexion, le message d'erreur est le même quand l'e-mail ou le mot de passe est faux, pour ne pas révéler quels e-mails ont un compte. Pour le temps réel, le même jeton est envoyé lors de la connexion Socket.IO (`auth: { token }`) : sans jeton valide, la connexion est refusée.

### Modèle de données

Les données sont fortement liées, d'où le choix d'un modèle relationnel :

- **Utilisateur** : nom, email, mot de passe haché, présentation, université, année, ville.
- **Compétence** : élément d'un catalogue commun, classé par catégorie (`tech`, `design`, `languages`, `diy`, `daily_life`, `academic`, `music_arts`, `career`).
- **Compétence d'un utilisateur** : relie un utilisateur à une compétence avec un **type** (`teach` ou `learn`), un **niveau** (`beginner`, `intermediate`, `advanced`) et un **mode** (`online`, `in_person`, `both`).
- **Disponibilités** : plages hebdomadaires d'un enseignant (jour de la semaine, heure de début et de fin). Version 1 : toutes les heures sont en heure de Tunisie (UTC+1, sans changement d'heure).
- **Session** : un créneau entre un enseignant et un apprenant pour une compétence, avec un statut (`pending`, `accepted`, `declined`, `completed`, `cancelled`). Un créneau commence à l'heure pile ou à la demi-heure, dure 30 à 120 minutes et doit tenir dans une plage de disponibilité de l'enseignant.
- **Conversation** et **Message** : une seule conversation par paire de membres (les deux identifiants sont toujours rangés dans le même ordre, avec une contrainte d'unicité). Chaque message a une date de lecture (`readAt`), vide tant que le destinataire ne l'a pas lu.
- **Avis** : un seul par session terminée, écrit par l'apprenant au sujet de l'enseignant (note de 1 à 5, commentaire, étiquettes). Le total des notes et leur nombre sont conservés sur l'utilisateur : la moyenne d'un membre est donc disponible sur chaque carte sans requête supplémentaire.

La base contient huit tables : `users`, `skills`, `user_skills`, `availabilities`, `sessions`, `conversations`, `messages` et `reviews`. La clé de `user_skills` est (utilisateur, compétence, type) : un membre peut donc à la fois enseigner et chercher la même compétence, mais pas la déclarer deux fois avec le même type.

---

## Choix technologiques

| Couche | Technologie | Pourquoi |
|---|---|---|
| Interface | **Angular** | SkillBridge n'est pas une page vitrine : c'est une application avec des comptes, des écrans protégés, beaucoup de formulaires et un chat en temps réel. Angular fournit tout cela sans assembler de bibliothèques tierces. |
| API | **Node.js + Express + TypeScript** | Un seul langage pour tout le projet. Le modèle non bloquant de Node convient aux échanges fréquents et courts (messages, réservations). Express reste léger et lisible. |
| Validation | **Zod** | Les entrées de l'API sont validées avec des schémas typés. |
| Sécurité | **bcryptjs**, **JWT** | Mots de passe hachés, authentification sans état par jetons. |
| Base de données | **PostgreSQL** | Modèle relationnel : intégrité des relations entre utilisateurs, compétences, sessions. Les transactions et un verrou consultatif empêchent qu'un créneau soit accepté deux fois, et gardent cohérents les totaux de notes. |
| Accès aux données | **Prisma** | Le schéma est décrit dans un fichier typé ; Prisma génère les migrations et le client d'accès. |
| Temps réel | **Socket.IO** (WebSocket) | Messages instantanés, accusés de lecture, saisie en cours et présence. Gère la reconnexion et le routage par salles (une salle par membre). |
| Environnement | **Docker Compose** | Même base de données pour les deux développeurs, lancée en une commande. |
| Collaboration | **GitHub** | Branches, pull requests, suivi des tâches avec GitHub Projects. |

### Le front-end en détail

| Choix | Raison |
|---|---|
| **Composants standalone et routes chargées à la demande** (`loadComponent`) | Pas de modules à maintenir, et chaque page n'est téléchargée que lorsqu'on la visite. |
| **Signals pour l'état**, **RxJS pour l'asynchrone** | Les signals gèrent l'état local de façon simple (filtres, chargement, erreurs). RxJS gère ce qui est temporel : `debounceTime` pour la recherche, `switchMap` pour annuler une requête devenue obsolète. |
| **Intercepteur et garde fonctionnels** | Le jeton est ajouté automatiquement à chaque requête vers `/api`. Les pages privées redirigent vers la connexion si le membre n'est pas connecté. |
| **Formulaires réactifs** | Validation intégrée (inscription, connexion, profil). |
| **CSS maison plutôt qu'Angular Material** | La charte graphique (aplats, coins à 4 px, filets fins, pas de cartes) s'oppose au rendu par défaut de Material. Des variables CSS suffisent. |
| **Proxy de développement** | `/api` est redirigé vers l'API : pas de CORS à configurer, et le front utilise des URL relatives. Le chat ajoute `/socket.io` au proxy, avec `ws: true`. |

---

## Le matching

L'endpoint `GET /api/matches` renvoie les membres dont les compétences **complètent** les vôtres, du meilleur score au moins bon. Seuls les membres avec au moins un recouvrement sont retournés.

Le **score (0 à 100)** est la moyenne de deux pourcentages :

1. la part de ce que vous voulez apprendre que le membre peut **vous enseigner** ;
2. la part de ce que vous **enseignez** que le membre veut apprendre.

Un côté vaut 0 si son dénominateur est 0. Un recouvrement à sens unique plafonne donc à 50 : le score récompense les **vrais échanges**, où chacun donne et reçoit.

> Exemple : vous voulez apprendre Figma et guitare, et vous enseignez Python. Un membre enseigne Figma et veut apprendre Python. Il peut vous enseigner 1 de vos 2 souhaits (50 %), et il veut apprendre 1 des 1 compétences que vous enseignez (100 %). Score : (50 + 100) / 2 = **75**.

Le calcul est fait côté serveur (`backend/src/lib/matching.ts`). La base ne renvoie que les membres qui se recoupent avec vous dans au moins un sens, et les résultats sont triés par score décroissant, puis par nom. Le paramètre `limit` (20 par défaut, 50 au maximum) borne le nombre de résultats.

---

## Réservation, chat et avis

### Réservation de sessions

1. L'enseignant publie ses plages hebdomadaires (`PUT /api/users/me/availability`). Version 1 : toutes les heures sont en heure de Tunisie (UTC+1, sans changement d'heure).
2. L'apprenant demande un créneau (`POST /api/sessions`). Il doit être dans le futur, commencer à l'heure pile ou à la demi-heure, durer 30, 60, 90 ou 120 minutes, tenir entièrement dans une plage de l'enseignant et porter sur une compétence que celui-ci enseigne. La session est créée avec le statut `pending`.
3. L'enseignant accepte ou refuse (`PATCH /api/sessions/{id}/status`). Les deux participants peuvent annuler tant que la session n'a pas commencé, et la marquer comme terminée une fois qu'elle est finie.

**Anti double-réservation.** Seules les sessions `accepted` bloquent un créneau, pour l'enseignant comme pour l'apprenant. Les demandes en attente ne bloquent rien : personne ne peut verrouiller l'agenda d'un enseignant avec des demandes, et c'est l'enseignant qui choisit. Le contrôle est fait à la demande, puis à nouveau à l'acceptation, dans une transaction qui verrouille les deux personnes concernées (verrou consultatif PostgreSQL) : deux acceptations simultanées de créneaux qui se chevauchent ne peuvent pas réussir toutes les deux.

### Chat en temps réel

- Une conversation par paire de membres, créée à la demande (`POST /api/conversations`, sans effet si elle existe déjà).
- Les messages sont **envoyés par REST** et **reçus en direct** par Socket.IO (événement `message:new`, envoyé aux deux participants pour synchroniser leurs onglets).
- Accusés de lecture (`messages:read`), indicateur de saisie (`typing`) et présence en ligne (`presence`, uniquement pour les membres avec qui l'on a une conversation).
- L'historique est paginé par curseur (`before`). Un compteur de messages non lus alimente le badge de la barre de navigation (`GET /api/conversations/unread-count`).
- La présence est calculée en mémoire : elle suppose un seul serveur et repart de zéro au redémarrage.
- Le contrat des événements est décrit dans [`docs/realtime.md`](docs/realtime.md).

### Avis et recommandations

- Seul l'apprenant d'une session terminée peut noter l'enseignant, une seule fois : note de 1 à 5, commentaire de 500 caractères au plus, jusqu'à 4 étiquettes parmi `clear_explanations`, `patient`, `well_prepared`, `friendly`, `flexible` et `practical`. Pas de modification ni de suppression.
- Chaque membre porte `averageRating` (arrondie à une décimale, `null` sans avis) et `reviewCount`.
- **Meilleurs enseignants d'une compétence** (`GET /api/recommendations/top-teachers`) : classés par note pondérée `(somme des notes + 3 × 3,5) / (nombre d'avis + 3)`, pour qu'un seul avis 5 étoiles ne devance pas de nombreux bons avis. Sans avis, un enseignant vaut 3,5.
- **Recommandé pour vous** (`GET /api/recommendations/for-you`) : mêmes candidats que les correspondances, reclassés par `0,6 × score de matching + 0,3 × score de réputation + 0,1 × disponibilité`. Le score de réputation vaut `(note pondérée − 1) / 4 × 100`, et la disponibilité 100 si le membre a au moins une plage, sinon 0. C'est du simple calcul, sans apprentissage automatique.

---

## Aperçu de l'API

Le contrat complet (schémas, codes d'erreur, exemples) se trouve dans [`docs/openapi.yaml`](docs/openapi.yaml). Les événements temps réel sont décrits dans [`docs/realtime.md`](docs/realtime.md).

| Méthode | Route | Rôle | API | Utilisé par le front |
|---|---|---|---|---|
| `GET` | `/api/health` | Vérifier que l'API répond | Disponible | Non |
| `POST` | `/api/auth/register` | Créer un compte | Disponible | Oui |
| `POST` | `/api/auth/login` | Se connecter | Disponible | Oui |
| `GET` | `/api/users/me` | Profil du membre connecté | Disponible | Oui |
| `PUT` | `/api/users/me` | Modifier le profil et la liste complète de compétences | Disponible | Oui |
| `GET` | `/api/skills` | Catalogue de compétences (filtres `category`, `q`) | Disponible | Oui |
| `GET` | `/api/users` | Rechercher des membres : `skill` (id), `type`, `category`, `level`, `mode`, `university`, `city`, `q` (nom du membre), `page`, `pageSize` | Disponible | Oui |
| `GET` | `/api/matches` | Correspondances avec score | Disponible | Oui |
| `GET` | `/api/users/{id}` | Profil public d'un membre | Disponible | Oui |
| `GET` | `/api/users/{id}/availability` | Plages hebdomadaires d'un enseignant et créneaux occupés | Disponible | Oui |
| `PUT` | `/api/users/me/availability` | Définir ses plages de disponibilité | Disponible | À venir |
| `POST` | `/api/sessions` | Demander une session | Disponible | Oui |
| `GET` | `/api/sessions` | Lister ses sessions (filtres `status`, `role`, `when`) | Disponible | Oui |
| `PATCH` | `/api/sessions/{id}/status` | Accepter, refuser, annuler, terminer | Disponible | Oui |
| `POST` | `/api/sessions/{id}/review` | Noter une session terminée | Disponible | À venir |
| `GET` | `/api/users/{id}/reviews` | Avis reçus par un enseignant | Disponible | À venir |
| `GET` | `/api/recommendations/top-teachers` | Meilleurs enseignants d'une compétence | Disponible | À venir |
| `GET` | `/api/recommendations/for-you` | Membres recommandés | Disponible | À venir |
| `POST` | `/api/conversations` | Ouvrir (ou retrouver) une conversation | Disponible | En cours |
| `GET` | `/api/conversations` | Lister ses conversations (dernier message, non lus, en ligne) | Disponible | En cours |
| `GET` | `/api/conversations/unread-count` | Nombre total de messages non lus | Disponible | En cours |
| `GET` | `/api/conversations/{id}/messages` | Historique, paginé par curseur | Disponible | En cours |
| `POST` | `/api/conversations/{id}/messages` | Envoyer un message | Disponible | En cours |
| `POST` | `/api/conversations/{id}/read` | Marquer les messages reçus comme lus | Disponible | En cours |
| `WS` | `/socket.io` | Événements en direct : `message:new`, `messages:read`, `typing`, `presence` | Disponible | En cours |

**API** : la route est implémentée, testée (voir `backend/requests.http`) et fonctionnelle côté back-end. **Utilisé par le front** : l'interface appelle déjà cette route (*Oui*), est en cours de développement (*En cours*) ou ne l'appelle pas encore (*À venir*). Une route marquée *À venir* ou *En cours* côté front est donc déjà utilisable et testable côté API.

Toutes les routes, sauf l'inscription, la connexion, le catalogue de compétences et `/api/health`, demandent un jeton : `Authorization: Bearer <jwt>`.

### Conventions de l'API

- Base : `/api`, échanges en JSON.
- **Erreurs** : `{ "message": "...", "details": [{ "field": "...", "message": "..." }] }`, où `details` n'existe que pour les erreurs de validation. Codes utilisés : 400 (entrée invalide), 401 (jeton absent ou invalide, ou mauvais identifiants), 403 (action réservée à un autre rôle, par exemple accepter une session dont on n'est pas l'enseignant), 404 (introuvable, ou ressource dont on n'est pas participant), 409 (conflit ou changement impossible, par exemple e-mail déjà utilisé ou créneau déjà pris).
- **Pagination** : `GET /api/users` renvoie `{ items, page, pageSize, total }` (20 par page par défaut, 50 au maximum), comme `GET /api/users/{id}/reviews` (10 par page par défaut). L'historique d'une conversation utilise un curseur (`before`).
- **Filtres de recherche** : `skill`, `type`, `category`, `level` et `mode` s'appliquent à une même entrée de compétence du membre, du type demandé (`teach` par défaut). Par exemple, `?category=diy&mode=in_person` renvoie les membres qui enseignent une compétence de bricolage en présentiel.
- **Dates** : ISO 8601 en UTC dans les réponses. Les plages de disponibilité sont exprimées en heure de Tunisie (UTC+1).
- **Mise à jour du profil** (`PUT /api/users/me`) : un champ absent reste inchangé, `null` l'efface. Si `skills` est envoyé, la liste complète est remplacée dans une transaction ; sinon les compétences ne changent pas.

---

## Architecture du front-end

```
frontend/src/app/
├── core/                    # Tout ce qui n'est pas visuel
│   ├── models/              # Types TypeScript issus du contrat OpenAPI
│   ├── auth.ts              # Connexion, inscription, jeton, utilisateur courant
│   ├── auth-interceptor.ts  # Ajoute le jeton, déconnecte sur 401
│   ├── auth-guard.ts        # Protège les pages privées
│   ├── users.ts             # Recherche de membres
│   ├── skills.ts            # Catalogue et suggestions
│   ├── matches.ts           # Correspondances
│   └── labels.ts            # Libellés français des niveaux, modes, catégories
├── layout/
│   └── main-layout/         # Barre de navigation + pages protégées
├── pages/
│   ├── home/                # Accueil public
│   ├── login/               # Connexion
│   ├── register/            # Inscription
│   ├── explorer/            # Catalogue : recherche, filtres, pagination
│   └── my-profile/          # Profil, compétences et correspondances
└── shared/                  # Composants réutilisables
    ├── navbar/              # S'adapte : visiteur ou membre connecté
    ├── auth-shell/          # Mise en page commune connexion / inscription
    └── skill-editor/        # Ajout de compétences avec suggestions
```

| Route | Page | Accès |
|---|---|---|
| `/` | Accueil | Public |
| `/connexion` | Connexion | Public |
| `/inscription` | Inscription | Public |
| `/explorer` | Catalogue des membres | Membre connecté |
| `/mon-profil` | Profil, compétences et correspondances | Membre connecté |

Règle de structure : **un service par ressource de l'API**, **une page par route**, et tout élément utilisé dans plusieurs pages va dans `shared/`.

---

## Architecture du back-end

```
backend/
├── prisma/
│   ├── schema.prisma     # Modèles et énumérations
│   ├── migrations/       # Historique des migrations SQL
│   └── seed.ts           # 37 compétences, 20 membres fictifs, disponibilités, conversations, sessions et avis de démonstration
├── scripts/
│   └── chat-listen.ts    # Client de test du temps réel, en terminal
├── src/
│   ├── index.ts          # Serveur HTTP : middlewares, routes et Socket.IO
│   ├── routes/           # auth, users, skills, matches, availability, sessions, conversations, recommendations
│   ├── middleware/
│   │   └── auth.ts       # requireAuth : vérifie le jeton JWT
│   └── lib/
│       ├── prisma.ts     # Client de base de données partagé
│       ├── token.ts      # Création et vérification des jetons
│       ├── user.ts       # Format de réponse d'un membre (public, ou avec e-mail)
│       ├── session.ts    # Format de réponse d'une session
│       ├── review.ts     # Format de réponse d'un avis
│       ├── message.ts    # Format de réponse d'un message
│       ├── chat.ts       # Conversations : paires de membres, résumés, messages non lus
│       ├── socket.ts     # Serveur Socket.IO : authentification, salles, événements
│       ├── presence.ts   # Membres en ligne (en mémoire)
│       ├── matching.ts   # Correspondances et score de matching
│       ├── rating.ts     # Moyenne et note pondérée
│       ├── time.ts       # Plages horaires et heure de Tunisie
│       └── validation.ts # Format des erreurs de validation (400)
├── requests.http         # Requêtes de test (extension VS Code « REST Client »)
└── .env.example
```

Chemin d'une requête : `index.ts` (JSON, CORS) → routeur de la ressource → authentification si la route est protégée → validation Zod de l'entrée → Prisma → réponse JSON.

Pour le temps réel, `lib/socket.ts` authentifie chaque connexion, place le membre dans sa salle `user:{id}`, et les routes REST y envoient les événements (`emitToUser`).

Règle de structure : **un routeur par ressource**, la logique réutilisable dans `lib/`, et les entrées toujours validées avant d'atteindre la base. Pour essayer l'API sans le front, ouvrir `backend/requests.http` et envoyer les requêtes une par une.

---

## Identité visuelle

Aplats uniquement, aucun dégradé. Contraste élevé, coins à 4 px, filets fins plutôt que cartes, beaucoup d'espace blanc. Les valeurs sont définies comme variables CSS dans `frontend/src/styles.css`.

| Couleur | Hex | Usage |
|---|---|---|
| Encre | `#12295A` | Texte, boutons |
| Corail | `#E8583F` | Accent : filets, liens, titres de section (jamais du texte courant) |
| Papier | `#F8F5EF` | Fond |
| Sarcelle | `#2F7F79` | Succès |
| Ocre | `#C9962B` | Mise en avant (scores) |
| Ardoise | `#6B7488` | Texte secondaire |

**Typographie** : *Fraunces* (semi-bold) pour les titres, *Inter* pour le texte, les formulaires et les boutons.

---

## Structure du dépôt

```
skillbridge/
├── frontend/          # Application Angular
├── backend/           # API Node.js + Prisma
├── docs/
│   ├── openapi.yaml   # Contrat de l'API REST
│   └── realtime.md    # Contrat des événements temps réel
├── WORK_DIVISION.md   # Répartition du travail et règles Git
└── README.md
```

---

## Lancer le projet

### Prérequis

- [Node.js](https://nodejs.org) (version LTS récente) et npm
- [Git](https://git-scm.com)
- [Docker Desktop](https://www.docker.com/products/docker-desktop/)
- [Angular CLI](https://angular.dev/tools/cli) : `npm install -g @angular/cli`

### 1. Cloner le dépôt

```bash
git clone https://github.com/arfaouiseif/skillbridge.git
cd skillbridge
```

### 2. Base de données et API

```bash
# Base de données PostgreSQL
docker compose up -d

# API
cd backend
npm install
cp .env.example .env        # Windows PowerShell : copy .env.example .env
# Éditer .env : définir JWT_SECRET (voir ci-dessous)
npx prisma migrate dev
npm run seed
npm run dev
```

Le jeu de données contient 37 compétences et 20 membres fictifs, avec leurs disponibilités, des conversations, des sessions terminées et des avis.

L'API écoute sur `http://localhost:3000`. Vérification : `http://localhost:3000/api/health` doit répondre `{"status":"ok"}`.

**Fichier `.env`.** `.env.example` contient `PORT`, `DATABASE_URL` et `JWT_SECRET`. Chaque développeur remplace `JWT_SECRET` par une valeur aléatoire propre à sa machine, sans quoi l'inscription et la connexion échouent. Pour en générer une :

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Le port de `DATABASE_URL` doit être celui exposé par `docker-compose.yml`. Le fichier `.env` n'est jamais versionné.

### 3. Application Angular

Dans un second terminal :

```bash
cd frontend
npm install
npm start
```

L'application est disponible sur `http://localhost:4200`. Les appels à `/api` sont redirigés vers `http://localhost:3000` grâce à `frontend/proxy.conf.json`.

### Parcours de démonstration

Pour essayer sans créer de compte, le jeu de données contient des membres fictifs, par exemple `sarah.ben.ali@example.com` ou `karim.trabelsi@example.com`, tous avec le mot de passe `Password123!` (développement uniquement).

1. Ouvrir l'accueil, puis **Créer mon profil**.
2. S'inscrire : l'application ouvre directement **Mon profil**.
3. Ajouter des compétences dans **J'enseigne** et **Je cherche**, puis **Enregistrer** : les correspondances apparaissent avec leur score.
4. Ouvrir **Explorer** et rechercher une compétence (suggestions pendant la frappe), filtrer par catégorie, changer de page.
5. Se déconnecter, puis se reconnecter.

### Tester l'API sans le front

- Ouvrir `backend/requests.http` dans VS Code (extension **REST Client**) et envoyer les requêtes une par une, de l'inscription jusqu'aux avis.
- Observer le temps réel dans un terminal, depuis le dossier `backend` : `npm run chat:listen -- sarah.ben.ali@example.com`. Un second terminal avec un autre membre et l'identifiant d'une conversation (`npm run chat:listen -- amine.gharbi@example.com <id>`) permet d'envoyer des événements « en train d'écrire ».

---

## Équipe et organisation

La répartition du travail, les étapes du projet et les règles Git sont décrites dans [WORK_DIVISION.md](WORK_DIVISION.md).
Le contrat d'API se trouve dans [docs/openapi.yaml](docs/openapi.yaml).