# Guide Rapide - Déploiement sur Hostinger avec Traefik

## Prérequis

- VPS Hostinger avec Docker et Docker Compose installés
- Traefik déjà configuré sur le VPS
- 2 sous-domaines pointant vers votre VPS (ex: `api.votredomaine.com` et `app.votredomaine.com`)
- Repository GitHub

## Étapes Rapides

### 1. Sur votre VPS Hostinger

```bash
# Créer les répertoires
mkdir -p /var/www/motuzzz-backend
mkdir -p /var/www/motuzzz-frontend

# Cloner le repository
cd /var/www/motuzzz-backend && git clone https://github.com/votre-username/motuzzz.git .
cd /var/www/motuzzz-frontend && git clone https://github.com/votre-username/motuzzz.git .

# Identifier le réseau Traefik
docker network ls | grep traefik
# ou
docker network ls | grep web
```

### 2. Configurer le Backend

```bash
cd /var/www/motuzzz-backend/backend

# Copier et éditer le fichier .env
cp .env.production.example .env.production
nano .env.production
```

**Variables importantes à modifier :**
```bash
BACKEND_DOMAIN=api.votredomaine.com
MYSQL_ROOT_PASSWORD=VotreMotDePasseSécurisé
MYSQL_PASSWORD=VotreMotDePasseSécurisé
DB_PASSWORD=VotreMotDePasseSécurisé
JWT_SECRET=VotreCléJWTTrèsLongueEtSécurisée
JWT_REFRESH_SECRET=VotreCléRefreshJWTTrèsLongueEtSécurisée
CORS_ORIGIN=https://app.votredomaine.com
FRONTEND_URL=https://app.votredomaine.com
SMTP_HOST=votre.smtp.com
SMTP_USER=votre-user
SMTP_PASS=votre-password
SMTP_FROM=noreply@votredomaine.com
```

### 3. Configurer le Frontend

```bash
cd /var/www/motuzzz-frontend/frontend

# Copier et éditer le fichier .env
cp .env.production.example .env.production
nano .env.production
```

**Variables à modifier :**
```bash
FRONTEND_DOMAIN=app.votredomaine.com
VITE_API_URL=https://api.votredomaine.com
VITE_SOCKET_URL=https://api.votredomaine.com
```

### 4. Adapter le réseau Traefik

Si votre réseau Traefik ne s'appelle pas `motuzzz_network`, éditez les docker-compose :

```bash
# Dans backend/docker-compose.prod.yml
nano /var/www/motuzzz-backend/backend/docker-compose.prod.yml
```

Modifiez à la fin :
```yaml
networks:
  motuzzz_network:
    external: true
    name: web  # Mettez le nom de VOTRE réseau Traefik ici
```

Faites de même pour le frontend :
```bash
nano /var/www/motuzzz-frontend/frontend/docker-compose.prod.yml
```

### 5. Déployer

```bash
# Déployer le Backend (MySQL + Redis + Backend)
cd /var/www/motuzzz-backend/backend
docker-compose -f docker-compose.prod.yml --env-file .env.production up -d

# Attendre 30 secondes que MySQL démarre

# Déployer le Frontend
cd /var/www/motuzzz-frontend/frontend
docker-compose -f docker-compose.prod.yml --env-file .env.production up -d
```

### 6. Vérifier

```bash
# Vérifier que les containers tournent
docker ps

# Vérifier les logs
docker logs motuzzz_backend
docker logs motuzzz_frontend

# Tester les URLs
curl https://api.votredomaine.com/health
curl https://app.votredomaine.com
```

## Configuration GitHub Actions

### 1. Générer la clé SSH

Sur le VPS :
```bash
ssh-keygen -t ed25519 -C "github-actions" -f ~/.ssh/github-actions
cat ~/.ssh/github-actions.pub >> ~/.ssh/authorized_keys
cat ~/.ssh/github-actions  # Copiez cette clé
```

### 2. Ajouter les secrets GitHub

Repository → Settings → Secrets and variables → Actions

Ajoutez :
- `VPS_HOST`: IP de votre VPS
- `VPS_USERNAME`: `root` (ou votre utilisateur)
- `VPS_SSH_KEY`: La clé privée copiée ci-dessus
- `VPS_PORT`: `22`
- `BACKEND_DEPLOY_PATH`: `/var/www/motuzzz-backend`
- `FRONTEND_DEPLOY_PATH`: `/var/www/motuzzz-frontend`

### 3. Test

Faites un push sur `main` :
```bash
git add .
git commit -m "chore: test automatic deployment"
git push origin main
```

Le déploiement se fera automatiquement ! 🚀

## Commandes Utiles

```bash
# Voir les logs en temps réel
docker logs -f motuzzz_backend
docker logs -f motuzzz_frontend

# Redémarrer un service
docker restart motuzzz_backend
docker restart motuzzz_frontend

# Rebuild et redémarrer
cd /var/www/motuzzz-backend/backend
docker-compose -f docker-compose.prod.yml up -d --build

# Voir les routes Traefik
docker logs traefik | grep motuzzz
```

## Troubleshooting

### Les certificats SSL ne se génèrent pas

```bash
# Vérifier les logs Traefik
docker logs traefik

# Vérifier que les DNS pointent bien vers le VPS
nslookup api.votredomaine.com
nslookup app.votredomaine.com

# Vérifier les labels des containers
docker inspect motuzzz_backend | grep traefik
```

### Le frontend ne se connecte pas au backend

Vérifiez :
- `VITE_API_URL` dans `frontend/.env.production`
- `CORS_ORIGIN` dans `backend/.env.production`
- Les deux doivent correspondre aux bons domaines HTTPS

### Base de données non accessible

```bash
# Se connecter à MySQL
docker exec -it motuzzz_mysql mysql -u root -p

# Vérifier les logs MySQL
docker logs motuzzz_mysql
```

## Documentation Complète

Pour plus de détails, consultez [DEPLOYMENT.md](./DEPLOYMENT.md)
