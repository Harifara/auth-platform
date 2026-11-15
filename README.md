# Auth Platform — Django + React + Expo

```
auth-platform/
├── backend/   Microservice Django REST (JWT, rotation + blacklist, reset mdp, vérif. email)
├── web/       Frontend React (Vite)
├── mobile/    App Expo (fichiers à copier dans un projet Expo, build .apk via EAS)
└── docker-compose.yml   (Postgres + backend)
```

## 1. Backend (Django)

```bash
cd backend
python -m venv .venv && source .venv/bin/activate      # Windows : .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env                                    # puis éditer
python manage.py migrate
python manage.py createsuperuser
python manage.py test accounts
python manage.py runserver 0.0.0.0:8000
```

- Docs Swagger : http://localhost:8000/api/docs/ — Admin : /admin/ — Santé : /health/
- Avec Docker (Postgres) : `cp backend/.env.example backend/.env && docker compose up --build`

### Endpoints (`/api/v1/auth/…`)

| Méthode | Route | Rôle |
|---|---|---|
| POST | `register/` | Inscription → `user` + `access` + `refresh` |
| POST | `login/` | Connexion → `user` + `access` + `refresh` |
| POST | `token/refresh/` | Nouveau access (+ refresh tourné) |
| POST | `logout/` | Blackliste le refresh |
| GET/PATCH | `me/` | Profil |
| POST | `password/change/` | Change le mdp, révoque les autres sessions |
| POST | `password/reset/` + `password/reset/confirm/` | Mot de passe oublié |
| POST | `email/verify/` + `email/resend/` | Confirmation d'email |

### Audit (qui a fait quoi, quand) — `/api/v1/audit/…`
Chaque événement enregistre : **date/heure, utilisateur + email, action, succès/échec, IP, appareil (user-agent), client (web/mobile/api)** et des détails. Actions suivies : inscription, connexion réussie/échouée, déconnexion, changement/réinitialisation de mot de passe, confirmation d'email, modification du profil (champs modifiés, jamais les valeurs), export d'audit.

| Méthode | Route | Accès |
|---|---|---|
| GET | `audit/me/` | Mon activité (tout utilisateur) |
| GET | `audit/` | Journal complet, filtres `email, action, success, ip, client, user, date_from, date_to, page, page_size` (admin) |
| GET | `audit/stats/` | Chiffres des dernières 24 h + IP en échec répétés (admin) |
| GET | `audit/export/` | Export CSV (admin, 10 000 lignes max) |

- Les entrées sont **immuables** (lecture seule dans l'admin Django, `save()` refuse les modifications).
- « Admin » = `role = admin` ou superuser (`createsuperuser` donne ce rôle).
- IP réelle : renseignez `AUDIT_IP_HEADER` avec l'en-tête posé par votre proxy (Render : `True-Client-IP`). `X-Forwarded-For` est falsifiable chez Render, évitez-le. Vide = adresse de la connexion.
- Rétention : `python manage.py purge_audit --days 365` (à planifier en cron).
- Autres modules : `from audit.services import record` puis `record(request, "facture.creee", facture_id=12)`. Une action inconnue de la liste est acceptée telle quelle.
- Web : pages **Mon activité** (`/activity`) et **Journal d'audit** (`/audit`, admin : filtres, stats, export CSV). Mobile : « Mon activité récente » sur l'accueil (lisible hors ligne grâce au cache).

### Pour le faire évoluer
- Autres services : validez le JWT avec la même `SECRET_KEY` (ou passez à RS256 : `ALGORITHM`, `SIGNING_KEY`, `VERIFYING_KEY` dans `SIMPLE_JWT`) sans rappeler ce service.
- Ajoutez des rôles/permissions via `User.role` + classes DRF `BasePermission`.
- Ajoutez OAuth/2FA dans `accounts/` (nouvelles vues + `urls.py`), sans toucher au reste.
- En production : `DJANGO_DEBUG=0`, vrai `DJANGO_SECRET_KEY`, HTTPS, SMTP réel, `CORS_ALLOWED_ORIGINS` du frontend.

## 2. Frontend web

```bash
cd web
cp .env.example .env
npm install
npm run dev      # http://localhost:5173
```

## 3. Application mobile (APK)

> ⚠️ **Expo Go ne produit pas d'APK** : c'est seulement une app de test. L'APK autonome se construit avec **EAS Build** (gratuit avec un compte Expo).

### Mise en place
```bash
npx create-expo-app@latest auth-app          # projet vierge (avec expo-router)
cd auth-app
# Supprimez le contenu du dossier app/ généré, puis copiez depuis ce dépôt :
#   mobile/app/*  mobile/lib/  mobile/context/  mobile/components/  mobile/assets/  mobile/eas.json  mobile/app.json (fusionner)
npx expo install expo-secure-store @react-native-async-storage/async-storage \
  @react-native-community/netinfo expo-splash-screen
```
(`Stack.Protected` nécessite un SDK Expo récent ; si votre template utilise `src/app`, déplacez `lib/` et `context/` dans `src/` et ajustez les imports.)

### Splash animé et logo
- `components/SplashAnimation.tsx` : animation d'ouverture du logo E.c.a.rT Tsihombe (images dans `assets/logo/`), jouée au démarrage de l'app ; un appui sur l'écran la passe.
- `lib/splashPolicy.ts` : mettez `SPLASH_ONLY_FIRST_LAUNCH = true` pour ne la jouer qu'au tout premier lancement après installation (par défaut : à chaque ouverture).
- `components/Logo.tsx` : logo affiché en haut des pages de connexion et d'inscription.
- L'écran de démarrage natif (fond vert + logo) est configuré dans `app.json` ; il n'est pris en compte que dans un **nouveau build** (pas dans Expo Go).

### Tester avec Expo Go
```bash
# téléphone et PC sur le même Wi-Fi ; remplacez par l'IP locale de votre PC
EXPO_PUBLIC_API_URL=http://192.168.1.X:8000/api/v1 npx expo start
```
(Le backend doit tourner avec `runserver 0.0.0.0:8000` et `DJANGO_ALLOWED_HOSTS=*`.)

### Construire l'APK
1. Déployez le backend sur une URL **HTTPS** publique (Android bloque le HTTP en clair dans un APK de release).
2. Mettez cette URL dans `eas.json` (`EXPO_PUBLIC_API_URL`) et un vrai `android.package` dans `app.json`.
3. ```bash
   npm i -g eas-cli
   eas login
   eas build:configure
   eas build -p android --profile preview     # → lien de téléchargement du .apk
   ```

### Comment fonctionne le hors ligne
- **1re connexion** : `login`/`register` appellent l'API (internet requis). Les tokens vont dans `expo-secure-store`, le profil dans `AsyncStorage`.
- **Ensuite** : au lancement, la session locale ouvre l'app **sans réseau**. Dès que le réseau revient, l'app se resynchronise en arrière-plan (refresh du token + profil).
- La session n'est supprimée que si le serveur **refuse explicitement** le refresh (token expiré après 30 jours, révoqué, mdp changé). Une absence de réseau ne déconnecte jamais.
- Pour vos futures données : utilisez `lib/cache.ts` (`cachedGet`) pour lire en cache hors ligne ; pour les écritures hors ligne, ajoutez une file d'attente à rejouer au retour du réseau.


## 4. Déploiement : Render (API) + Vercel (web)

Ordre conseillé : **Render → Vercel → retour sur Render**, car chacun a besoin de l'URL de l'autre.

1. **Git** : poussez le dossier `auth-platform/` sur GitHub (`git init && git add . && git commit -m "init"`, puis `git remote add origin … && git push -u origin main`).
2. **Render** : *New → Blueprint* → choisissez le dépôt (`render.yaml` à la racine). Renseignez les variables « à saisir » :
   `DJANGO_SUPERUSER_EMAIL` / `DJANGO_SUPERUSER_PASSWORD` (admin créé au démarrage), `FRONTEND_URL` et `CORS_ALLOWED_ORIGINS` (mettez une valeur provisoire, on la corrige à l'étape 4).
   Une fois « Live », testez `https://<votre-service>.onrender.com/health/` et `/api/docs/`.
3. **Vercel** : *Add New → Project* → même dépôt → **Root Directory : `web`** (preset Vite détecté) → variable d'environnement
   `VITE_API_URL = https://<votre-service>.onrender.com/api/v1` → Deploy. (`web/vercel.json` gère les liens directs comme `/reset-password`.)
4. **Retour sur Render** : `FRONTEND_URL` et `CORS_ALLOWED_ORIGINS` = `https://<votre-projet>.vercel.app` (sans `/` final) → le service se redéploie.
   Les URLs de prévisualisation Vercel (une par branche) ne seront pas autorisées par CORS tant que vous ne les ajoutez pas.
5. **Mobile** : mettez `https://<votre-service>.onrender.com/api/v1` dans `mobile/eas.json` puis reconstruisez l'APK.
6. **Vérifiez** : inscription sur le site, connexion, puis page « Journal d'audit » (compte admin) : l'IP enregistrée doit être la vôtre.

### Limites du plan gratuit (vérifiez les conditions actuelles de Render)
- Le service gratuit **s'endort après 15 min sans trafic** ; le réveil prend environ 1 minute (la 1re connexion de l'app peut donc être lente).
- La base PostgreSQL gratuite **expire 30 jours après sa création** (14 jours de grâce avant suppression) : à n'utiliser que pour tester.
- Pour la production : service `starter` (≈ 7 $/mois, sans mise en veille) et base payante (ex. `basic-256mb`) dans `render.yaml`.
- Emails : `EMAIL_BACKEND` par défaut écrit les emails dans les logs. Configurez un vrai SMTP (`EMAIL_HOST`, `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD`, `EMAIL_BACKEND=django.core.mail.backends.smtp.EmailBackend`) et testez l'envoi.
