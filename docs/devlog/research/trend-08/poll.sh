#!/bin/bash
ids="01M9DERTPBPTZXM4J7G3PQV4A0 01M9DEWM8YH4ENSGFBNWZANXS5 01M9DEXMMWCJ7WNJ2MA2NVTB5A 01M9DEXMDPK90Y51BQKC0CKF1H 01M9DEXMXPMEQYF3YPYGSVHJJ7 01M9DEXN5KY9CR2P5VY2WM6HQ4 01M9DEXN4EAYC29F6WRYB0W1VD 01M9DEXMFB21PJMH92XXV15Z9R"
for i in $(seq 1 60); do
  pending=0
  for id in $ids; do
    st=$(NO_COLOR=1 monid runs get -r $id 2>/dev/null | grep -m1 -oE '(COMPLETED|FAILED|RUNNING|READY|STOPPED)')
    [ "$st" = "RUNNING" ] || [ "$st" = "READY" ] && pending=1
  done
  [ $pending -eq 0 ] && break
  sleep 20
done
for id in $ids; do NO_COLOR=1 monid runs get -r $id --save $id.run.json >/dev/null 2>&1 && NO_COLOR=1 monid runs get -r $id -o $id.out.json >/dev/null 2>&1; done
echo all-fetched
