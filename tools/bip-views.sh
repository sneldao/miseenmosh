#!/usr/bin/env bash
# Free view check for a posted TikTok, via Monid's free social tier ($0/call).
# Usage: tools/bip-views.sh <tiktok-url-or-id>
# Appends a row to docs/devlog/research/trend-08/views.csv and prints a summary.
set -euo pipefail

video="${1:?usage: bip-views.sh <tiktok-url-or-id>}"
root="$(cd "$(dirname "$0")/.." && pwd)"
dir="$root/docs/devlog/research/trend-08"
out="$dir/views-latest.json"

body=$(printf '{"video":"%s"}' "$video")
id=$(NO_COLOR=1 monid run -p sft -e /free/tiktok/video -i "$body" 2>&1 \
     | grep -oE '[0-9A-HJKMNP-TV-Z]{26}' | head -1 || true)

if [ -z "$id" ]; then
  # A 504 on create can still mean the run exists; adopt the newest video run.
  id=$(NO_COLOR=1 monid runs list -l 10 2>/dev/null \
       | grep '/free/tiktok/video' | head -1 | awk '{print $1}' || true)
  [ -n "$id" ] || { echo "Could not create or find a run. Check: monid runs list"; exit 1; }
  echo "adopted run $id"
else
  echo "run $id"
fi

for _ in $(seq 1 24); do
  NO_COLOR=1 monid runs get -r "$id" -o "$out" >/dev/null 2>&1 && break
  sleep 15
done
[ -s "$out" ] || { echo "Run $id not done yet. Finish with: monid runs get -r $id -o $out"; exit 1; }

python3 - "$out" "$video" <<'PY'
import datetime, json, os, sys
f, video = sys.argv[1:3]
d = json.load(open(f))
ts = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%d %H:%MZ')
print(f"{ts}  views={d.get('views')}  likes={d.get('likes')}  comments={d.get('comments')}  shares={d.get('shares')}")
csv = os.path.join(os.path.dirname(f), 'views.csv')
new = not os.path.exists(csv)
with open(csv, 'a') as fh:
    if new:
        fh.write('utc,video,views,likes,comments,shares\n')
    fh.write(f"{ts},{video},{d.get('views')},{d.get('likes')},{d.get('comments')},{d.get('shares')}\n")
PY
