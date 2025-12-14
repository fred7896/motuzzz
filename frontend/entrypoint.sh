#!/bin/sh
envsubst < /app/dist/config.template.js > /app/dist/config.js
serve -s dist -l 5173
