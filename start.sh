#!/bin/bash
export PATH="/opt/homebrew/bin:$PATH"
cd /Users/mrassie1/.openclaw/mission-control

NEXT_BIN="./node_modules/next/dist/bin/next"

echo "[mission-control] Building..."
node $NEXT_BIN build

echo "[mission-control] Starting..."
node $NEXT_BIN start --hostname 0.0.0.0
