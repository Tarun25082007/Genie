#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

if ! command -v node >/dev/null 2>&1; then
  echo "Error: Node.js is required. Install Node 20+ from https://nodejs.org/" >&2
  exit 1
fi

if [ ! -d "node_modules" ]; then
  echo "Installing dependencies..."
  npm install
fi

URL="http://127.0.0.1:3000"
echo "Starting GENIE at ${URL} ..."

exec npm run dev
