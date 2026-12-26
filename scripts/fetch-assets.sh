#!/usr/bin/env bash
# Restore authoring assets (Meshy .blend/.fbx, adobe, recraft, props, voice)
# from the Vultr archive. Runtime assets live in public/ and are tracked —
# this is only needed for re-authoring character/motion work.
set -euo pipefail
cd "$(dirname "$0")/.."
rsync -az video-archive:/srv/media/dev-archive/games_miseenmosh/assets ./
echo "assets/ restored ($(du -sh assets | cut -f1))"
