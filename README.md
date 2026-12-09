# Auth Platform — authentification, gestion web et mobile de stock

Plateforme multi-organisations composée de trois applications/services :

- `backend/` : comptes, authentification JWT, validation des comptes, gestion administrative et audit.
- `stock-service/` : API Django de gestion des organisations, membres, rôles, produits, entrepôts, inventaires et mouvements.
- `web/` : interface React/Vite pour l'administration des comptes et la gestion web du stock.
- `auth-app-base/` : application mobile Expo/React Native pour l'authentification et la gestion du stock.

La branche de développement est `develop`. Ne fusionner dans `main` qu'après validation des tests et du déploiement.

## Architecture et accès

| Service | URL locale | Fonction |
|---|---|---|
| Auth API | `http://localhost:8000` | JWT, comptes, audit |
| Stock API | `http://localhost:8001` | Organisations et opérations de stock |
| Web | `http://localhost:5173` | Interface navigateur |
| Mobile | Expo Go / build Android | Application mobile |

Les comptes doivent être **approuvés** avant d'accéder au service de stock. Le backend central ajoute `account_status` et `is_active` aux JWT. Le service de stock vérifie ces claims, puis valide l'adhésion à l'organisation indiquée par `X-Organization-ID`.

**Clé JWT partagée :** `AUTH_JWT_SIGNING_KEY` doit être identique dans `backend/.env` et `stock-service/.env`. Si elle n'est pas définie dans le backend, celui-ci utilise `DJANGO_SECRET_KEY`; dans ce cas, la clé stock doit être exactement cette même valeur. Ne jamais publier les vrais fichiers `.env`.

## 1. Démarrage local

### Backend d'authentification

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
# Renseigner DJANGO_SECRET_KEY et les paramètres email/DB.
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver 0.0.0.0:8000
```

API : `/api/v1/auth/`, santé : `/health/`, documentation : `/api/docs/`.

### Service de stock

```powershell
cd stock-service
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
# Configurer DJANGO_SECRET_KEY et la même AUTH_JWT_SIGNING_KEY que le backend.
python manage.py migrate
python manage.py runserver 0.0.0.0:8001
```

L'API stock expose :

- `GET/POST /api/organizations/` : consulter/créer une organisation. Le créateur devient Administrateur.
- `GET /api/organizations/invitations/` et `POST /api/organizations/invitations/{id}/accept/` : recevoir et accepter une invitation.
- `/api/organizations/members/` et `/api/organizations/roles/` : membres et rôles (administrateurs).
- `/api/v1/categories/`, `units/`, `products/`, `warehouses/`, `inventory/`, `movements/`.
- `POST /api/v1/movements/{id}/validate/` applique le mouvement à l'inventaire.
- Documentation : `/api/docs/`, schéma : `/api/schema/`, santé : `/health/`.

Toute requête métier exige un JWT approuvé et l'en-tête `X-Organization-ID`. Les données sont filtrées par organisation. Les rôles créés par défaut sont Administrateur, Gestionnaire et Opérateur. Les invitations se font actuellement avec l'UUID d'un compte Auth Platform existant.

### Application web

```powershell
cd web
Copy-Item .env.example .env
npm ci
npm run dev
```

Configurer dans `web/.env` :
- `VITE_API_URL=http://localhost:8000/api/v1`
- `VITE_STOCK_API_URL=http://localhost:8001`

### Application mobile

```powershell
cd auth-app-base
Copy-Item .env.example .env
npm ci
npx expo start
```

Configurer dans `auth-app-base/.env` :
- `EXPO_PUBLIC_API_URL=http://10.0.2.2:8000/api/v1`
- `EXPO_PUBLIC_STOCK_API_URL=http://10.0.2.2:8001`

`10.0.2.2` est l'adresse de l'hôte depuis l'émulateur Android. Sur un téléphone réel, utiliser l'adresse IP LAN du PC et placer le PC et le téléphone sur le même réseau Wi-Fi.

Pour construire l'APK, configurer l'URL HTTPS publique des deux API et le package Android dans `app.json`, puis utiliser EAS Build :
`npm install -g eas-cli`, `eas login`, `eas build -p android --profile preview`.

## 2. Démarrage Docker

Créer et renseigner `backend/.env` et `stock-service/.env` (les deux clés JWT doivent être identiques), puis depuis la racine :

```powershell
docker compose up --build
```

PostgreSQL Auth écoute en interne sur le réseau Compose; PostgreSQL Stock utilise une base distincte. Les API sont publiées sur les ports 8000 et 8001.

## 3. Vérifications et CI

Le workflow GitHub Actions `.github/workflows/ci.yml` vérifie :

- backend : `manage.py check` et tests Django ;
- stock-service : `check`, absence de migrations manquantes et tests API ;
- mobile : `npm ci` et `npx tsc --noEmit` ;
- web : `npm ci` et `npm run build`.

Commandes locales :

```powershell
cd backend; python manage.py test
cd ..\stock-service; python manage.py test
cd ..\auth-app-base; npm ci; npx tsc --noEmit
cd ..\web; npm ci; npm run build
```

## 4. Déploiement Render

Le fichier `render.yaml` déclare deux bases PostgreSQL, les deux API Docker et le frontend web statique. Lors de la première configuration Render :

1. renseigner `AUTH_JWT_SIGNING_KEY` dans **auth-api et stock-api avec exactement la même valeur** (au moins 32 caractères) ;
2. renseigner les origines réelles dans `CORS_ALLOWED_ORIGINS` pour les deux API ;
3. configurer `FRONTEND_URL`, les paramètres SMTP et les identifiants du superadministrateur ;
4. vérifier les URL finales dans `VITE_API_URL` et `VITE_STOCK_API_URL` ;
5. vérifier les routes `/health/`, puis effectuer un test de connexion et un test de mouvement de stock.

Le service email est configuré en console par défaut dans le blueprint : la confirmation email et la réinitialisation de mot de passe nécessitent un vrai SMTP avant mise en production. Les plans gratuits peuvent mettre les services en veille et ne conviennent pas nécessairement à une production critique.

## 5. Sécurité et limites à lever avant production

- Utiliser HTTPS, secrets longs et distincts pour les clés Django, et une clé JWT partagée identique uniquement entre Auth API et Stock API.
- Configurer SMTP réel, CORS strict, sauvegardes PostgreSQL, monitoring et rotation des secrets.
- Tester les flux sur un vrai appareil Android et avec des comptes ayant chacun des rôles différents.
- Ajouter une notification email aux invitations : actuellement, l'invitation est créée par UUID et l'utilisateur doit l'accepter dans l'application.
- Ajouter des tests métier supplémentaires (concurrence des mouvements, inventaires physiques, transferts multi-dépôts, permissions détaillées).
- Ne pas déployer en production tant que les tests d'intégration Auth ↔ Stock et les tests de sécurité opérationnels ne sont pas effectués.


## Publier l'application Android (APK)

Le workflow GitHub Actions **Build Android APK** permet de générer puis publier l'APK ECART dans une GitHub Release. Le tableau de bord web contient un lien vers le dernier APK publié.

### Configuration initiale

1. Créer un jeton d'accès Expo/EAS dans le compte Expo qui possède le projet mobile.
2. Dans GitHub, ouvrir **Settings → Secrets and variables → Actions → New repository secret**.
3. Ajouter le secret nommé `EAS_ACCESS_TOKEN` avec le jeton EAS (ne jamais le mettre dans le code).
4. Ouvrir **Actions → Build Android APK → Run workflow**, choisir la branche `develop`, puis lancer le workflow.
5. Lorsque le workflow réussit, le fichier `ECART.apk` est publié dans **Releases** et le bouton du tableau de bord permet de le télécharger.

Le premier APK n'est disponible qu'après cette configuration et la réussite du premier workflow. Le profil `preview` produit un APK de distribution interne. Il faut installer le fichier sur Android et valider la connexion aux API avant une diffusion plus large.
