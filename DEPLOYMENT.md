# Guide de Déploiement - Hostinger VPS

Ce guide explique comment déployer Motuzzz sur un VPS Hostinger avec déploiement automatique via GitHub Actions.

## Architecture

- **Backend**: `api.votredomaine.com` (Backend + MySQL + Redis)
- **Frontend**: `app.votredomaine.com` (Application React/Vite)

## Prérequis sur le VPS Hostinger

### 1. Installer Docker et Docker Compose

```bash
# Se connecter au VPS
ssh root@votre-ip-vps

# Mettre à jour le système
apt update && apt upgrade -y

# Installer Docker
curl -fsSL https://get.docker.com -o get-docker.sh
sh get-docker.sh

# Installer Docker Compose
apt install docker-compose -y

# Vérifier l'installation
docker --version
docker-compose --version
```

### 2. Installer Git

```bash
apt install git -y
```

### 3. Créer les répertoires de déploiement

```bash
# Créer les répertoires
mkdir -p /var/www/motuzzz-backend
mkdir -p /var/www/motuzzz-frontend

# Cloner le repository
cd /var/www/motuzzz-backend
git clone https://github.com/votre-username/motuzzz.git .

cd /var/www/motuzzz-frontend
git clone https://github.com/votre-username/motuzzz.git .
```

### 4. Configurer les variables d'environnement

#### Backend
```bash
cd /var/www/motuzzz-backend/backend
cp .env.production.example .env.production

# Éditer le fichier avec vos valeurs
nano .env.production
```

#### Frontend
```bash
cd /var/www/motuzzz-frontend/frontend
cp .env.production.example .env.production

# Éditer le fichier avec vos valeurs
nano .env.production
```

### 5. Créer le réseau Docker partagé

```bash
docker network create motuzzz_network
```

### 6. Premier déploiement manuel

#### Déployer le Backend
```bash
cd /var/www/motuzzz-backend/backend
docker-compose -f docker-compose.prod.yml --env-file .env.production up -d
```

#### Déployer le Frontend
```bash
cd /var/www/motuzzz-frontend/frontend
docker-compose -f docker-compose.prod.yml --env-file .env.production up -d
```

### 7. Vérifier que tout fonctionne

```bash
# Vérifier les containers
docker ps

# Vérifier les logs du backend
docker logs motuzzz_backend

# Vérifier les logs du frontend
docker logs motuzzz_frontend
```

## Configuration de Traefik (Reverse Proxy)

Traefik est déjà installé sur votre serveur Hostinger. Il va automatiquement détecter vos containers Docker grâce aux labels et gérer les certificats SSL via Let's Encrypt.

### Vérifier la configuration de Traefik

Assurez-vous que Traefik est configuré avec :
- Un réseau Docker (généralement `traefik` ou `web`)
- Un resolver Let's Encrypt pour les certificats SSL
- Les entrypoints `web` (port 80) et `websecure` (port 443)

```bash
# Vérifier que Traefik tourne
docker ps | grep traefik

# Voir les logs de Traefik
docker logs traefik
```

### Connecter vos containers au réseau Traefik

Si votre réseau Traefik s'appelle différemment (par exemple `web` au lieu de `motuzzz_network`), modifiez les docker-compose.prod.yml :

```yaml
# Dans backend/docker-compose.prod.yml et frontend/docker-compose.prod.yml
networks:
  motuzzz_network:
    external: true
    name: web  # Remplacez par le nom de votre réseau Traefik
```

### Vérifier les labels Traefik

Les labels Traefik dans les docker-compose gèrent automatiquement :
- Le routage par nom de domaine (`Host(...)`)
- Les certificats SSL via Let's Encrypt
- Le port du service

**Backend** (backend/docker-compose.prod.yml:66-70):
```yaml
labels:
  - "traefik.enable=true"
  - "traefik.http.routers.motuzzz-api.rule=Host(`${BACKEND_DOMAIN}`)"
  - "traefik.http.routers.motuzzz-api.entrypoints=websecure"
  - "traefik.http.routers.motuzzz-api.tls.certresolver=letsencrypt"
  - "traefik.http.services.motuzzz-api.loadbalancer.server.port=3000"
```

**Frontend** (frontend/docker-compose.prod.yml:17-22):
```yaml
labels:
  - "traefik.enable=true"
  - "traefik.http.routers.motuzzz-app.rule=Host(`${FRONTEND_DOMAIN}`)"
  - "traefik.http.routers.motuzzz-app.entrypoints=websecure"
  - "traefik.http.routers.motuzzz-app.tls.certresolver=letsencrypt"
  - "traefik.http.services.motuzzz-app.loadbalancer.server.port=5173"
```

### Configuration DNS

Configurez vos enregistrements DNS chez votre registrar :

```
Type  | Nom  | Valeur
------|------|------------------
A     | api  | [IP de votre VPS]
A     | app  | [IP de votre VPS]
```

**Note:** Si le nom de votre certresolver n'est pas `letsencrypt`, modifiez les labels `tls.certresolver` dans les docker-compose files.

### Redirection HTTP vers HTTPS (optionnel)

Si vous voulez forcer HTTPS, ajoutez ces labels à vos services :

```yaml
- "traefik.http.routers.motuzzz-api-http.rule=Host(`${BACKEND_DOMAIN}`)"
- "traefik.http.routers.motuzzz-api-http.entrypoints=web"
- "traefik.http.routers.motuzzz-api-http.middlewares=https-redirect"
- "traefik.http.middlewares.https-redirect.redirectscheme.scheme=https"
```

## Configuration GitHub Actions (Déploiement Automatique)

### 1. Générer une clé SSH pour GitHub Actions

Sur votre VPS :
```bash
ssh-keygen -t ed25519 -C "github-actions" -f ~/.ssh/github-actions

# Ajouter la clé publique aux clés autorisées
cat ~/.ssh/github-actions.pub >> ~/.ssh/authorized_keys

# Afficher la clé privée (à copier dans GitHub Secrets)
cat ~/.ssh/github-actions
```

### 2. Configurer les Secrets GitHub

Allez dans votre repository GitHub → Settings → Secrets and variables → Actions

Ajoutez les secrets suivants :

- `VPS_HOST`: L'adresse IP de votre VPS Hostinger
- `VPS_USERNAME`: `root` (ou votre utilisateur)
- `VPS_SSH_KEY`: La clé privée générée (`~/.ssh/github-actions`)
- `VPS_PORT`: `22` (ou votre port SSH personnalisé)
- `BACKEND_DEPLOY_PATH`: `/var/www/motuzzz-backend`
- `FRONTEND_DEPLOY_PATH`: `/var/www/motuzzz-frontend`

### 3. Tester le déploiement automatique

Faites un changement dans le backend ou frontend et poussez sur la branche `main` :

```bash
git add .
git commit -m "test: automatic deployment"
git push origin main
```

Le workflow GitHub Actions se déclenchera automatiquement et déploiera les changements sur votre VPS.

## Commandes Utiles

### Voir les logs
```bash
# Backend
docker logs -f motuzzz_backend

# Frontend
docker logs -f motuzzz_frontend

# MySQL
docker logs -f motuzzz_mysql

# Redis
docker logs -f motuzzz_redis
```

### Redémarrer les services
```bash
# Backend
cd /var/www/motuzzz-backend/backend
docker-compose -f docker-compose.prod.yml restart

# Frontend
cd /var/www/motuzzz-frontend/frontend
docker-compose -f docker-compose.prod.yml restart
```

### Mettre à jour manuellement
```bash
# Backend
cd /var/www/motuzzz-backend
git pull
cd backend
docker-compose -f docker-compose.prod.yml up -d --build

# Frontend
cd /var/www/motuzzz-frontend
git pull
cd frontend
docker-compose -f docker-compose.prod.yml up -d --build
```

### Voir l'état des containers
```bash
docker ps -a
```

### Nettoyer les images inutilisées
```bash
docker system prune -a
```

## Monitoring

### Installer Portainer (optionnel mais recommandé)

```bash
docker volume create portainer_data

docker run -d -p 9000:9000 \
  --name portainer \
  --restart=always \
  -v /var/run/docker.sock:/var/run/docker.sock \
  -v portainer_data:/data \
  portainer/portainer-ce:latest
```

Accédez à Portainer via `http://votre-ip-vps:9000`

## Sécurité

### Firewall
```bash
# Installer UFW
apt install ufw -y

# Autoriser SSH, HTTP et HTTPS
ufw allow 22/tcp
ufw allow 80/tcp
ufw allow 443/tcp

# Activer le firewall
ufw enable

# Vérifier le statut
ufw status
```

### Sauvegardes MySQL

Créer un script de sauvegarde :
```bash
nano /root/backup-mysql.sh
```

Ajouter :
```bash
#!/bin/bash
BACKUP_DIR="/var/backups/mysql"
DATE=$(date +%Y%m%d_%H%M%S)

mkdir -p $BACKUP_DIR

docker exec motuzzz_mysql mysqldump -u root -p$MYSQL_ROOT_PASSWORD wordle_multiplayer > $BACKUP_DIR/backup_$DATE.sql

# Garder seulement les 7 derniers backups
find $BACKUP_DIR -name "backup_*.sql" -mtime +7 -delete
```

Rendre le script exécutable et ajouter à cron :
```bash
chmod +x /root/backup-mysql.sh

# Ajouter à crontab (tous les jours à 2h du matin)
crontab -e
# Ajouter cette ligne :
0 2 * * * /root/backup-mysql.sh
```

## Troubleshooting

### Les containers ne démarrent pas
```bash
# Voir les logs détaillés
docker-compose -f docker-compose.prod.yml logs

# Vérifier les ports utilisés
netstat -tulpn | grep LISTEN
```

### Erreur de connexion MySQL
```bash
# Vérifier que MySQL est bien démarré
docker ps | grep mysql

# Se connecter à MySQL
docker exec -it motuzzz_mysql mysql -u root -p
```

### Erreur CORS
Vérifiez que `CORS_ORIGIN` dans le backend correspond bien à l'URL du frontend.

## Support

Pour toute question, ouvrez une issue sur GitHub.
