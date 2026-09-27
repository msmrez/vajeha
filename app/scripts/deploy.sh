#!/usr/bin/env bash
# Test, build and publish Vajeha to /var/www/vajeha — on this machine, or on a server over SSH.
#
#   npm run deploy                                   # run on the server itself
#   DEPLOY_HOST=root@vajeha.com npm run deploy       # from your computer, over SSH
#
# Options (environment variables):
#   DEPLOY_HOST   user@host to deploy to over SSH. Empty = this machine.
#   DEPLOY_DIR    web root (default /var/www/vajeha)
#   SITE_URL      checked after deploying (default https://vajeha.com; set to "" to skip)
#   KEEP_DAYS     files of older versions are kept at least this many days after (default 14)
#   SKIP_TESTS=1  skip the test run (not recommended)
#
# Families keep the app open for days, so a deploy must never pull files out from under them:
#  1. hashed files (scripts, styles, fonts, icons) go up first and old ones are kept, so a copy of
#     the previous version that is still open can load anything it asks for;
#  2. only then index.html, the manifest and the service worker, which is what points devices at
#     the new version;
#  3. files of older versions are removed only once no deploy from the last KEEP_DAYS days uses them
#     (the previous deploy's files are always kept).
# Devices pick the new version up quietly and switch over next time the app is closed (src/update.ts).
set -euo pipefail
cd "$(dirname "$0")/.."

DEPLOY_HOST="${DEPLOY_HOST:-}"
DEPLOY_DIR="${DEPLOY_DIR:-/var/www/vajeha}"
SITE_URL="${SITE_URL-https://vajeha.com}"
KEEP_DAYS="${KEEP_DAYS:-14}"

step() { printf '\n\033[1m▸ %s\033[0m\n' "$*"; }
fail() { printf '\033[31m✗ %s\033[0m\n' "$*" >&2; exit 1; }

# Runs a shell command where the site lives.
on_target() {
  if [[ -n "$DEPLOY_HOST" ]]; then ssh "$DEPLOY_HOST" "$1"; else bash -c "$1"; fi
}
target() { if [[ -n "$DEPLOY_HOST" ]]; then echo "$DEPLOY_HOST:$DEPLOY_DIR"; else echo "$DEPLOY_DIR"; fi; }

command -v rsync >/dev/null || fail "rsync is not installed"
[[ "$KEEP_DAYS" =~ ^[0-9]+$ ]] || fail "KEEP_DAYS must be a number"

if [[ -n "$(git status --porcelain 2>/dev/null)" ]]; then
  echo "Note: there are uncommitted changes; they will be deployed too."
fi

if [[ "${SKIP_TESTS:-}" != "1" ]]; then
  step "Tests"
  npx vitest run --coverage
fi

VERSION="$(git rev-parse --short HEAD 2>/dev/null || echo unknown)"
[[ -z "$(git status --porcelain 2>/dev/null)" ]] || VERSION="$VERSION-modified"

step "Build $VERSION"
VAJEHA_VERSION="$VERSION" npm run build

step "Check the build"
for f in index.html sw.js manifest.webmanifest; do
  [[ -s "dist/$f" ]] || fail "dist/$f is missing"
done
# Every file index.html points to must exist, or the new version would open to a blank page.
while read -r ref; do
  [[ -f "dist/$ref" ]] || fail "index.html references $ref, which is not in the build"
done < <(grep -oE '(src|href)="/[^"]+"' dist/index.html | sed -E 's/^(src|href)="\///; s/"$//' | sed 's/[?#].*//')
printf '{"version":"%s","builtAt":"%s"}\n' "$VERSION" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" > dist/version.json
ENTRY_JS="$(grep -oE 'assets/index-[^"]+\.js' dist/index.html | head -1)"
echo "Version $VERSION, entry $ENTRY_JS"

step "Upload to $(target)"
MANIFESTS="${DEPLOY_DIR%/}.deploys"
on_target "mkdir -p '$DEPLOY_DIR' '$MANIFESTS'"
# First deploy with this script: remember what is live now, so its files get the same grace period.
on_target "cd '$MANIFESTS' && if ! ls -- *.txt >/dev/null 2>&1; then (cd '$DEPLOY_DIR' && find . -type f | sed 's|^\\./||' | sort) > \"\$(date -u +%Y%m%dT%H%M%SZ)-before.txt\"; fi"
# 1) Everything except the entry points, keeping files from older versions.
rsync -a --exclude='/index.html' --exclude='/sw.js' --exclude='/manifest.webmanifest' --exclude='/version.json' \
  dist/ "$(target)/"
# 2) The entry points last: from this moment devices see the new version.
rsync -a dist/manifest.webmanifest dist/index.html dist/version.json "$(target)/"
rsync -a dist/sw.js "$(target)/"

step "Tidy files no recent version uses"
# Each deploy's file list is kept next to the web root (not inside it). A file is removed only when
# neither this deploy, the previous one, nor any deploy from the last KEEP_DAYS days uses it.
STAMP="$(date -u +%Y%m%dT%H%M%SZ)-$VERSION"
(cd dist && find . -type f | sed 's|^\./||' | sort) > "/tmp/vajeha-$STAMP.txt"
if [[ -n "$DEPLOY_HOST" ]]; then
  rsync -a "/tmp/vajeha-$STAMP.txt" "$DEPLOY_HOST:$MANIFESTS/$STAMP.txt"
else
  cp "/tmp/vajeha-$STAMP.txt" "$MANIFESTS/$STAMP.txt"
fi
rm -f "/tmp/vajeha-$STAMP.txt"
TIDY=$(cat <<'REMOTE'
set -euo pipefail
dir="$1"; manifests="$2"; keep_days="$3"
cd "$manifests"
if [ "$(find . -maxdepth 1 -name '*.txt' | wc -l)" -lt 2 ]; then
  echo "  first deploy with this script: keeping every existing file"
  exit 0
fi
recent="$( { ls -1t -- *.txt | head -2; find . -maxdepth 1 -name '*.txt' -mtime -"$keep_days" | sed 's|^\./||'; } | sort -u)"
keep="$(mktemp)"; have="$(mktemp)"
echo "$recent" | while IFS= read -r m; do cat -- "$m"; done | sort -u > "$keep"
(cd "$dir" && find . -type f | sed 's|^\./||' | sort) > "$have"
removed=0
while IFS= read -r f; do
  [ -n "$f" ] || continue
  echo "  removing $f"; rm -f -- "$dir/$f"; removed=1
done < <(comm -23 "$have" "$keep")
[ "$removed" = 1 ] || echo "  nothing to remove"
# Forget old deploy lists (always keeping the two newest).
old="$(comm -23 <(ls -1 -- *.txt | sort) <(echo "$recent"))"
[ -z "$old" ] || echo "$old" | while IFS= read -r m; do rm -f -- "$m"; done
rm -f "$keep" "$have"
REMOTE
)
if [[ -n "$DEPLOY_HOST" ]]; then
  ssh "$DEPLOY_HOST" bash -s -- "$DEPLOY_DIR" "$MANIFESTS" "$KEEP_DAYS" <<< "$TIDY"
else
  bash -s -- "$DEPLOY_DIR" "$MANIFESTS" "$KEEP_DAYS" <<< "$TIDY"
fi

if [[ -n "$SITE_URL" ]]; then
  step "Check $SITE_URL"
  LIVE="$(curl -fsS --max-time 20 "$SITE_URL/version.json?nocache=$(date +%s)" || true)"
  if [[ "$LIVE" == *"\"$VERSION\""* ]]; then
    echo "✓ $SITE_URL is serving version $VERSION"
  else
    fail "$SITE_URL answered '${LIVE:-nothing}', expected version $VERSION"
  fi
  curl -fsS --max-time 20 "$SITE_URL/$ENTRY_JS" -o /dev/null || fail "$SITE_URL/$ENTRY_JS is not reachable"
  echo "✓ the new app files are reachable"
fi

printf '\n\033[32mDeployed %s to %s\033[0m\n' "$VERSION" "$(target)"
echo "Open apps switch to it the next time they are closed and reopened."
