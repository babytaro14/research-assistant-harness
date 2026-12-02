#!/usr/bin/env bash
# Usage: deploy/hf/make_space.sh <path-to-cloned-HF-Space-repo>
# Copies exactly what the API needs into the Space repo. Run from the repo root.
set -euo pipefail
DEST="${1:?path to the cloned Space repo}"
cp deploy/hf/Dockerfile deploy/hf/README.md "$DEST"/
rm -rf "$DEST"/harness "$DEST"/api "$DEST"/modes
cp -R harness api modes "$DEST"/
find "$DEST" -name __pycache__ -type d -prune -exec rm -rf {} +
echo "Done. cd $DEST && git add -A && git commit -m 'Deploy Refero API' && git push"
