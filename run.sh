#!/bin/bash
L=~/lanes-import/labas-en
for i in $(seq 1 96); do
  out=$(~/.local/share/javis/bin/javis-capacity acquire --who labas-en); if [ $? -eq 0 ]; then
    tok=$(echo "$out" | python3 -c 'import sys,json;print(json.load(sys.stdin).get("token",""))')
    cd $L; codex exec --skip-git-repo-check --sandbox workspace-write -C $L - < BRIEF-EN.md > codex.log 2>&1 &
    pid=$!; [ -n "$tok" ] && ~/.local/share/javis/bin/javis-capacity bind "$tok" --pid $pid
    wait $pid; echo $? > EXIT; [ -n "$tok" ] && ~/.local/share/javis/bin/javis-capacity release "$tok"; exit 0; fi
  echo "$(date +%H:%M) wartet"; sleep 300; done; echo 75 > $L/EXIT
