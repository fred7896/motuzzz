#!/bin/sh

# Exécuter l'importation des mots
echo "Importing words into the database..."
npm run import-words

# Démarrer l'application principale
echo "Starting the application..."
npm start