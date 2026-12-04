#!/usr/bin/env bash
# One command that says whether the whole project works. Last line: PASS or FAIL.
# The two README checks below fail until the README is filled in and the diagram is generated.
# Add this project's real checks as `step` lines.
set -u
cd "$(dirname "$0")"
log="$(mktemp)"
trap 'rm -f "$log"' EXIT
fail=0
steps=0
step() {
  local name="$1"; shift
  steps=$((steps + 1))
  if "$@" >"$log" 2>&1; then
    echo "ok    $name"
  else
    echo "FAIL  $name"
    tail -n 15 "$log" | sed 's/^/      /'
    fail=1
  fi
}
py="$(command -v python3 || command -v python)"

# README placeholders left (<...> anywhere but comments, code blocks included): fill them or delete the section.
readme_filled() {
  ! sed -e '/<!--/,/-->/d' README.md | grep -oE '<[^<>]+>' |
    grep -vE '^</?(p|img|b|br|sub|sup|td|tr|th|table|picture|source|a|div|hr|details|summary|em|strong|code|kbd)( |/|>)'
}
# README is filled in at the end: run `FINAL=1 ./verify.sh` for the submission checks.
[ "${FINAL:-0}" = 1 ] && step "README placeholders filled" readme_filled

# The architecture SVGs match their JSON spec.
diagram_current() {
  tmp="$(mktemp -d)"
  "$py" docs/diagrams/architecture.py docs/diagrams/architecture.json "$tmp" >/dev/null &&
    cmp -s "$tmp/architecture.svg" docs/media/architecture.svg &&
    cmp -s "$tmp/architecture-dark.svg" docs/media/architecture-dark.svg
}
[ "${FINAL:-0}" = 1 ] && step "architecture diagram up to date" diagram_current

# Nothing stray at the repo root: tracked or about-to-be-committed root files must be on this list.
root_clean() {
  allowed=" .claude .env.example .gitattributes .gitignore CLAUDE.md CONTRACT.md README.md STARTER.md LICENSE data docs evidence package-lock.json package.json server shared tools tsconfig.json verify.sh vite.config.ts web "
  bad=0
  for f in $( { git ls-files; git diff --cached --name-only; } | cut -d/ -f1 | sort -u ); do
    case "$allowed" in *" $f "*) ;; *) echo "stray at repo root: $f"; bad=1 ;; esac
  done
  return $bad
}
step "repo root clean" root_clean

step "typecheck" npx tsc --noEmit -p .
step "unit: sanitizer" npx tsx server/sanitize.test.ts
step "unit: credits" npx tsx server/credits.test.ts
step "unit: monitoring billing (CREEM meter)" npx tsx server/billing.test.ts
step "unit: keenable limiter" npx tsx server/keenable.test.ts
step "unit: monitors" npx tsx server/monitors.test.ts
step "unit: public site (tunnel guard, limiter, persisted runs, Verda price)" npx tsx server/public.test.ts
step "unit: eval fixes (address, grouping, fines, Verda limiter)" npx tsx server/evalfixes.test.ts
step "unit: register lookup" npx tsx server/register.test.ts
step "unit: FIN-FSA register + warning list (fixtures, cache, failure = incomplete)" npx tsx server/registerfi.test.ts
step "unit: logic fixes (progress, decisions, sources, English first)" npx tsx server/logicfixes.test.ts
step "unit: review fixes (public customer, buyer cookie, .env switch, pack product, limiter deadline, ledger)" npx tsx server/reviewfixes.test.ts
step "unit: security pass (rate limits, 413/415, field limits, headers, robots, SSRF, checkout binding)" npx tsx server/securitypass.test.ts
step "unit: forest + watchlist (groups, rings, alerts, review, SSE)" npx tsx server/forest.test.ts
step "unit: sales (CREEM live/test switch, mode-keyed products, founder pre-check, sales ledger)" npx tsx server/sales.test.ts
step "unit: train fixes (adverse media about this firm, placeholder sites, memo words, gloss, per-browser decisions, no free checks)" npx tsx server/trainfixes.test.ts
step "unit: batch checks (validation, dedupe, 250 cap, 402, refunds, buyer-only read, CSV)" npx tsx server/batch.test.ts
step "unit: sweep sample (band counts = eval file, ranking, CSV, no verdict words, public routes)" npx tsx server/sweepsample.test.ts
step "unit: per-step Verda models (fallback, reasoning budget, cost per model, label)" npx tsx server/verdamodels.test.ts
step "unit: sister sites (fingerprints, wallet/IBAN checks, linking, MinHash, roots, shared_operator flag)" npx tsx server/network.test.ts
step "unit: derivations" npx tsx web/src/lib/derive.test.ts
step "unit: accounts (Google sign-in, CREEM customer, welcome credits once)" npx tsx server/accounts.test.ts
step "unit: sign-in return path stays on tervas.app (no open redirect)" npx tsx web/src/screens/safenext.test.ts
step "unit: packs (Team/Growth/Sweep products, grants once, sweeps.jsonl)" npx tsx server/packs.test.ts
step "unit: audit trail (evidence fingerprint, decisions against it, /audit access)" npx tsx server/audit.test.ts

# Every sponsor API the product depends on answers with real data (needs .env).
step "sponsor APIs (tools/smoke.sh)" bash tools/smoke.sh

# step "tests"            <test command>
# step "build"            <build command>
# step "main flow"        <scripted end-to-end run>

if [ "$steps" -eq 0 ]; then
  echo "FAIL  no checks configured yet: add at least one step line to verify.sh"
  fail=1
fi
if [ "$fail" -eq 0 ]; then echo PASS; else echo FAIL; fi
exit "$fail"
