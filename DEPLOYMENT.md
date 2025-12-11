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
   - `CORS_ORIGIN=http://votre-domaine.com` (ou l'IP du serveur)
   - `JWT_SECRET` : Générez une clé forte et unique
   - `JWT_REFRESH_SECRET` : Générez une clé forte et unique

2. **Création du fichier .env pour le Frontend**
   ```bash
   cd ../frontend
   cp .env.example .env
   nano .env
   ```

   Modifiez les URLs pour pointer vers votre serveur de production :
   - `VITE_API_URL=http://votre-domaine.com:3000` (ou l'IP du serveur)
   - `VITE_SOCKET_URL=http://votre-domaine.com:3000`

   *Note : Si vous utilisez un reverse proxy (Nginx/Traefik) plus tard, ces URLs devront être adaptées (ex: https://api.votre-domaine.com).*

## Étape 4 : Adaptation du Docker Compose pour la Production

Le fichier `docker-compose.yml` actuel est configuré pour le développement. Pour la production, il est recommandé de créer un fichier `docker-compose.prod.yml` ou de modifier l'existant.

Voici les changements recommandés :

1. **Persistance des données** : Assurez-vous que les volumes MySQL et Redis sont bien configurés (c'est déjà le cas dans votre fichier actuel).
2. **Redémarrage automatique** : `restart: always` ou `unless-stopped` (déjà présent).
3. **Mots de passe** : Ne laissez pas les mots de passe par défaut pour MySQL dans le docker-compose. Utilisez un fichier `.env` à la racine pour les variables du docker-compose.

Créez un fichier `.env` à la racine du projet sur le serveur :
```bash
MYSQL_ROOT_PASSWORD=votre_mot_de_passe_root_tres_securise
MYSQL_PASSWORD=votre_mot_de_passe_app_tres_securise
```

Modifiez `docker-compose.yml` pour utiliser ces variables :
```yaml
services:
  mysql:
    # ...
    environment:
      MYSQL_ROOT_PASSWORD: ${MYSQL_ROOT_PASSWORD}
      MYSQL_DATABASE: wordle_multiplayer
      MYSQL_USER: app
      MYSQL_PASSWORD: ${MYSQL_PASSWORD}
    # ...

  backend:
    # ...
    environment:
      # ...
      DB_PASSWORD: ${MYSQL_PASSWORD}
      # ...
```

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
   Le backend devrait automatiquement exécuter les migrations au démarrage si configuré, sinon vous devrez peut-être les lancer manuellement :
   ```bash
   sudo docker compose exec backend npm run typeorm migration:run
   ```
   
   Et pour importer les mots initiaux :
   ```bash
   sudo docker compose exec backend npm run import-words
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