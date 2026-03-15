#!/bin/bash
# Simple start script (alternative to PM2)
set -e
if [ ! -f .env ]; then
  echo "ERROR: .env file not found. Copy .env.example to .env and fill in your values."
  exit 1
fi
export $(grep -v '^#' .env | xargs)
node server/index.cjs
