#!/usr/bin/env bash
# Build, test and publish Vajeha to the nginx web root.
set -euo pipefail
cd "$(dirname "$0")/.."
npx vitest run --coverage
npm run build
rsync -a --delete dist/ /var/www/vajeha/
echo "Deployed to /var/www/vajeha"
