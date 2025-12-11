# Guide de Déploiement : De Docker Local à Docker Distant

Ce guide explique étape par étape comment déployer l'application Wordle Multiplayer d'un environnement de développement local vers un serveur de production distant utilisant Docker.

## Prérequis

- Un serveur distant (VPS, instance cloud, etc.) avec accès SSH
- Docker et Docker Compose installés sur le serveur distant
- Git installé sur le serveur distant (ou une méthode pour transférer les fichiers)
- Un nom de domaine (optionnel mais recommandé pour la production)

## Étape 1 : Préparation du Serveur Distant

1. **Connexion au serveur**
   Connectez-vous à votre serveur via SSH :
   ```bash
   ssh user@votre-ip-serveur
   ```

2. **Installation de Docker et Docker Compose**
   Si ce n'est pas déjà fait, installez Docker :
   ```bash
   # Mise à jour des paquets
   sudo apt update
   sudo apt install apt-transport-https ca-certificates curl software-properties-common

   # Ajout de la clé GPG officielle de Docker
   curl -fsSL https://download.docker.com/linux/ubuntu/gpg | sudo gpg --dearmor -o /usr/share/keyrings/docker-archive-keyring.gpg

   # Ajout du dépôt Docker
   echo "deb [arch=$(dpkg --print-architecture) signed-by=/usr/share/keyrings/docker-archive-keyring.gpg] https://download.docker.com/linux/ubuntu $(lsb_release -cs) stable" | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null

   # Installation de Docker
   sudo apt update
   sudo apt install docker-ce docker-ce-cli containerd.io docker-compose-plugin

   # Vérification
   sudo docker --version
   sudo docker compose version
   ```

## Étape 2 : Transfert du Projet

⚠️ **Important : Si vous avez déjà un projet Docker (comme n8n) sur votre serveur**
Ne mettez pas ce projet dans le même dossier que votre n8n. Créez un dossier séparé pour éviter les conflits de fichiers `docker-compose.yml`.

Structure recommandée sur le serveur :
```
/home/user/
├── n8n/
│   └── docker-compose.yml
└── wordle-multiplayer/    <-- Mettez votre projet ici
    ├── docker-compose.yml
    ├── backend/
    └── frontend/
```

Vous avez deux options principales pour mettre votre code sur le serveur :

### Option A : Via Git (Recommandé)
1. Poussez votre code local vers un dépôt Git (GitHub, GitLab, etc.).
2. Clonez le dépôt sur votre serveur :
   ```bash
   git clone https://github.com/votre-user/wordle-multiplayer.git
   cd wordle-multiplayer
   ```

### Option B : Transfert direct (SCP/RSYNC)
Si vous ne souhaitez pas utiliser Git, vous pouvez copier les fichiers directement :
```bash
# Depuis votre machine locale
rsync -avz --exclude 'node_modules' --exclude '.git' --exclude 'dist' ./ user@votre-ip-serveur:~/wordle-multiplayer
```

## Étape 3 : Configuration de l'Environnement

Vous devez configurer les variables d'environnement pour la production.

1. **Création du fichier .env pour le Backend**
   ```bash
   cd backend
   cp .env.example .env
   nano .env
   ```
   
   Modifiez les valeurs suivantes pour la production :
   - `NODE_ENV=production`
   - `DB_HOST=mysql` (doit correspondre au nom du service dans docker-compose)
   - `REDIS_HOST=redis` (doit correspondre au nom du service dans docker-compose)
   - `CORS_ORIGIN=http://72.61.182.70:5173` (IMPORTANT : mettez l'URL complète avec http:// et le port si nécessaire. Si vous utilisez un domaine, mettez `http://votre-domaine.com`)
   - `JWT_SECRET` : Générez une clé forte et unique
   - `JWT_REFRESH_SECRET` : Générez une clé forte et unique

2. **Configuration du Frontend**
   Actuellement, votre configuration frontend est directement dans le `docker-compose.yml`. Pour la production, nous allons tout centraliser dans un seul fichier `.env` à la racine pour plus de simplicité.

## Étape 4 : Adaptation du Docker Compose pour la Production

Le fichier `docker-compose.yml` actuel contient des valeurs "en dur" pour le développement. Nous allons le modifier pour qu'il utilise les variables de votre fichier `.env`.

### 1. Créez votre fichier `.env` de production
À la racine du dossier `wordle-multiplayer` sur le serveur :
```bash
nano .env
```

Copiez-y ce contenu (adaptez les valeurs !) :
```env
# Base de données
MYSQL_ROOT_PASSWORD=votre_mot_de_passe_root_complexe
MYSQL_PASSWORD=votre_mot_de_passe_app_complexe

# Backend
NODE_ENV=production
JWT_SECRET=votre_secret_jwt_tres_long_et_aleatoire
JWT_REFRESH_SECRET=votre_secret_refresh_tres_long_et_aleatoire
CORS_ORIGIN=http://72.61.182.70:5173

# Frontend
VITE_API_URL=http://72.61.182.70:3000
VITE_SOCKET_URL=http://72.61.182.70:3000
```

### 2. Modifiez votre `docker-compose.yml`
Remplacez le contenu de votre `docker-compose.yml` sur le serveur par celui-ci, qui va lire les variables ci-dessus :

```yaml
version: '3.8'

services:
  mysql:
    image: mysql:8.0
    container_name: wordle_mysql
    environment:
      MYSQL_ROOT_PASSWORD: ${MYSQL_ROOT_PASSWORD}
      MYSQL_DATABASE: wordle_multiplayer
      MYSQL_USER: app
      MYSQL_PASSWORD: ${MYSQL_PASSWORD}
    ports:
      - "3306:3306"
    volumes:
      - mysql_data:/var/lib/mysql
    restart: unless-stopped

  redis:
    image: redis:7
    container_name: wordle_redis
    ports:
      - "6379:6379"
    volumes:
      - redis_data:/data
    restart: unless-stopped

  backend:
    build: ./backend
    container_name: wordle_backend
    ports:
      - "3000:3000"
    environment:
      DB_HOST: mysql
      DB_PORT: 3306
      DB_USERNAME: app
      DB_PASSWORD: ${MYSQL_PASSWORD}
      DB_DATABASE: wordle_multiplayer
      REDIS_HOST: redis
      REDIS_PORT: 6379
      NODE_ENV: ${NODE_ENV}
      CORS_ORIGIN: ${CORS_ORIGIN}
      JWT_SECRET: ${JWT_SECRET}
      JWT_REFRESH_SECRET: ${JWT_REFRESH_SECRET}
      JWT_EXPIRE: 15m
      JWT_REFRESH_EXPIRE: 7d
      FRONTEND_URL: ${CORS_ORIGIN}
    depends_on:
      - mysql
      - redis
    restart: unless-stopped

  frontend:
    build: ./frontend
    container_name: wordle_frontend
    ports:
      - "5173:5173"
    environment:
      VITE_API_URL: ${VITE_API_URL}
      VITE_SOCKET_URL: ${VITE_SOCKET_URL}
    depends_on:
      - backend
    restart: unless-stopped

volumes:
  mysql_data:
  redis_data:
```

### Gestion des Ports (Conflits potentiels avec n8n)
Si votre n8n ou un autre service utilise déjà certains ports, vous devrez modifier le mappage des ports dans `docker-compose.yml`.

Par exemple, si le port 3000 est déjà pris, changez-le pour le backend :
```yaml
  backend:
    ports:
      - "3001:3000" # Expose le port interne 3000 sur le port externe 3001
```
*N'oubliez pas de mettre à jour vos fichiers .env (VITE_API_URL, etc.) avec le nouveau port.*

### Autres changements recommandés :

1. **Persistance des données** : Assurez-vous que les volumes MySQL et Redis sont bien configurés (c'est déjà le cas dans votre fichier actuel).
2. **Redémarrage automatique** : `restart: always` ou `unless-stopped` (déjà présent).

**Important concernant les volumes MySQL :**
Docker crée un volume nommé (ici `mysql_data`) pour stocker les données de manière persistante.
- Au **tout premier démarrage**, MySQL s'initialise avec le mot de passe que vous avez défini dans `MYSQL_ROOT_PASSWORD`.
- Si vous changez ce mot de passe dans le fichier `.env` *après* le premier démarrage, cela ne changera **pas** le mot de passe de la base de données existante (car le volume contient déjà les données initialisées).
- Si vous avez besoin de réinitialiser complètement la base de données (attention, perte de données !), vous devrez supprimer le volume : `docker volume rm wordle-multiplayer_mysql_data`.

## Étape 5 : Lancement de l'Application

1. **Construction et démarrage des conteneurs**
   À la racine du projet sur le serveur :
   ```bash
   sudo docker compose up -d --build
   ```

2. **Vérification des logs**
   Assurez-vous que tout démarre correctement :
   ```bash
   sudo docker compose logs -f
   ```

3. **Initialisation de la Base de Données**
   Le backend devrait automatiquement exécuter les migrations au démarrage si configuré, sinon vous devrez peut-être les lancer manuellement.
   
   **Attention :** En production, nous utilisons les fichiers compilés (.js) et non les sources TypeScript (.ts).
   
   ```bash
   sudo docker compose exec backend npm run typeorm migration:run -- -d dist/config/database.js
   ```
   
   Et pour importer les mots initiaux (attention, la commande par défaut utilise ts-node, il faut utiliser node directement sur le fichier compilé) :
   
   *Note : Si cette commande échoue avec "Cannot find module", c'est que les scripts n'ont pas été inclus dans le build. Vous devez reconstruire l'image après avoir modifié le tsconfig.json : `sudo docker compose up -d --build backend`*

   ```bash
   sudo docker compose exec backend node dist/database/scripts/import-words.js
   ```

## Étape 6 : Maintenance et Mises à Jour

Pour mettre à jour l'application après avoir poussé des modifications sur Git :

```bash
# 1. Récupérer les changements
git pull

# 2. Reconstruire et redémarrer les conteneurs
sudo docker compose up -d --build

# 3. Nettoyer les images inutilisées (optionnel)
sudo docker image prune -f
```

## Considérations de Sécurité Supplémentaires

Pour un environnement de production robuste, envisagez d'ajouter :

1. **Reverse Proxy (Nginx/Traefik)** : Pour gérer le SSL (HTTPS) et rediriger le trafic du port 80/443 vers vos conteneurs.
2. **Pare-feu (UFW)** : N'ouvrez que les ports nécessaires (22, 80, 443). Ne pas exposer 3306 (MySQL) ou 6379 (Redis) directement sur internet.
3. **Sauvegardes** : Mettez en place des sauvegardes régulières du volume `mysql_data`.