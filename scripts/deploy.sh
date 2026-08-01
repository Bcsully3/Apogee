#!/usr/bin/env bash
#
# deploy.sh — gate, build, and ship Apogee to Firebase Hosting.
#
# Mirrors the CI pipeline (typecheck -> unit tests -> build -> headless route
# smoke test -> deploy) so a manual deploy can't ship something CI would reject.
#
#   ./scripts/deploy.sh                  # live channel
#   ./scripts/deploy.sh --preview        # ephemeral preview channel (7 days)
#   ./scripts/deploy.sh --preview demo   # named preview channel
#   ./scripts/deploy.sh --skip-checks    # build + deploy only
#
set -euo pipefail

cd "$(dirname "$0")/.."

PREVIEW=""
RUN_CHECKS=1
PREVIEW_EXPIRES="7d"
SMOKE_PORT="${SMOKE_PORT:-4173}"

usage() {
  sed -n '2,12p' "$0" | sed 's/^# \{0,1\}//'
  exit "${1:-0}"
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    -p | --preview)
      # Optional channel name; defaults to the current branch.
      if [[ -n "${2:-}" && "$2" != -* ]]; then
        PREVIEW="$2"
        shift
      else
        PREVIEW="$(git rev-parse --abbrev-ref HEAD | tr '/_' '--' | tr '[:upper:]' '[:lower:]')"
      fi
      ;;
    -s | --skip-checks) RUN_CHECKS=0 ;;
    -h | --help) usage 0 ;;
    *)
      echo "deploy: unknown option '$1'" >&2
      usage 1 >&2
      ;;
  esac
  shift
done

step() { printf '\n\033[36m==>\033[0m %s\n' "$1"; }

# Project comes from .firebaserc, hosting site from firebase.json — single
# source of truth, so this script needs no editing when either changes.
read_json() { node -p "JSON.parse(require('fs').readFileSync('$1','utf8'))$2"; }
PROJECT="$(read_json .firebaserc .projects.default)"
SITE="$(read_json firebase.json ".hosting.site || '$PROJECT'")"

step "Target: project '$PROJECT', site '$SITE'"

if [[ $RUN_CHECKS -eq 1 ]]; then
  step "Typecheck (tsc -b)"
  npm run typecheck

  step "Unit tests (Vitest)"
  npm test
fi

step "Production build"
npm run build

if [[ $RUN_CHECKS -eq 1 ]]; then
  step "Route smoke test (headless Chromium against the built bundle)"
  npm run preview -- --port "$SMOKE_PORT" --strictPort >/tmp/apogee-preview.log 2>&1 &
  PREVIEW_PID=$!
  # Kill the preview server however this script exits.
  trap 'kill "$PREVIEW_PID" 2>/dev/null || true' EXIT

  for _ in $(seq 1 30); do
    curl -sf "http://localhost:$SMOKE_PORT" >/dev/null && break
    sleep 1
  done

  BASE="http://localhost:$SMOKE_PORT" npm run verify

  kill "$PREVIEW_PID" 2>/dev/null || true
  trap - EXIT
fi

if [[ -n "$PREVIEW" ]]; then
  step "Deploying to preview channel '$PREVIEW' (expires in $PREVIEW_EXPIRES)"
  npx firebase hosting:channel:deploy "$PREVIEW" \
    --project "$PROJECT" --only "$SITE" --expires "$PREVIEW_EXPIRES"
else
  step "Deploying to the live channel"
  npx firebase deploy --only hosting --project "$PROJECT"
  printf '\n\033[32m✔\033[0m Live at https://%s.web.app\n' "$SITE"
fi
