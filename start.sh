#!/bin/bash
export PATH="/opt/homebrew/bin:$PATH"
cd /Users/mrassie1/Projects/mission-control

# 1. Convex dev (backend + functions, stays running)
npx convex dev --local --local-force-upgrade &
sleep 8
sed -i '' 's|http://127.0.0.1:|http://100.96.31.17:|g' .env.local

# 2. Next.js
rm -f .next/lock
node ./node_modules/next/dist/bin/next build
node ./node_modules/next/dist/bin/next start --hostname 0.0.0.0
