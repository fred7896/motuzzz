#!/bin/sh
# Run database migrations
echo "Running migrations..."
node ./node_modules/typeorm/cli.js -d dist/config/database.js migration:run

# Exécuter l'importation des mots
echo "Importing words into the database..."
npm run import-words

# Démarrer l'application principale
echo "Starting the application..."
npm start
