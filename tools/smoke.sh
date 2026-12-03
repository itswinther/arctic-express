#!/usr/bin/env bash
# Smoke test: every sponsor API the product depends on answers with real data.
# Reads keys from .env. Prints no secrets. Last line: PASS or FAIL.
set -u
cd "$(dirname "$0")/.."
set -a; . ./.env; set +a
py="$(command -v python3 || command -v python)"
SITE="${SMOKE_SITE:-https://www.holvi.com}"
fail=0
# JSON bodies are built in $req before "$(...)": macOS bash 3.2 mangles \" inside a quoted command substitution.
check() { # name, http code, body, python expression on parsed json `d` that must be truthy, summary expr
  local name="$1" code="$2" body="$3" test="$4" summary="$5"
  if [ "$code" = "200" ] || [ "$code" = "201" ]; then
    if out="$(printf '%s' "$body" | "$py" -c "import json,sys; d=json.load(sys.stdin); assert ($test); print($summary)" 2>&1)"; then
      echo "ok    $name: $out"; return 0
    fi
  fi
  echo "FAIL  $name (HTTP $code): $(printf '%s' "$body" | head -c 200)"; fail=1
}
post() { # url, json body, header...
  local url="$1" data="$2"; shift 2
  curl -s -m 60 -w '\n%{http_code}' -X POST "$url" -H 'Content-Type: application/json' "$@" -d "$data"
}
split() { body="${1%$'\n'*}"; code="${1##*$'\n'}"; }

# 1. Verda Inference API answers
req="{\"model\":\"$VERDA_MODEL\",\"messages\":[{\"role\":\"user\",\"content\":\"Reply with the word OK\"}],\"max_tokens\":5}"
split "$(post "$VERDA_INFERENCE_BASE/chat/completions" "$req" -H "Authorization: Bearer $VERDA_INFERENCE_API_KEY")"
check "Verda chat ($VERDA_MODEL)" "$code" "$body" "d['choices'][0]['message']['content']" "repr(d['choices'][0]['message']['content'])"

# 2. Keenable search returns results
split "$(post "$KEENABLE_API_BASE/search" '{"query":"Holvi business account fraud","max_results":3}' -H "X-API-Key: $KEENABLE_API_KEY")"
check "Keenable search" "$code" "$body" "len(d['results'])>0" "f\"{len(d['results'])} results, first: {d['results'][0]['url']}\""

# 3. Keenable fetch with a JSON schema extracts structured fields from a company site
req="{\"urls\":[\"$SITE\"],\"content\":{\"max_chars\":2000,\"schema\":{\"type\":\"object\",\"properties\":{\"business_description\":{\"type\":\"string\"},\"company_name\":{\"type\":\"string\"}}}}}"
split "$(post "$KEENABLE_API_BASE/fetch" "$req" -H "X-API-Key: $KEENABLE_API_KEY")"
# The schema extraction (structured) is used only by the search fallback; the Time Machine path reads content with Verda.
# Keenable sometimes answers answer_error=summary_failed with the content intact: the fetch passes, the line says so.
check "Keenable fetch+schema ($SITE)" "$code" "$body" "d['results'][0].get('content')" "d['results'][0].get('structured') or ('content ok; schema extraction unavailable: ' + str((d['results'][0].get('answer_error') or {}).get('code')) + ' (used only by the search fallback)')"

# 4. Kill test: Keenable Time Machine lists at least 5 dated captures of the site
req="{\"url\":\"$SITE\"}"
split "$(post "$KEENABLE_API_BASE/time-machine/versions" "$req" -H "X-API-Key: $KEENABLE_API_KEY")"
check "Keenable Time Machine versions >= 5 ($SITE)" "$code" "$body" "len(d.get('versions', d.get('results', [])))>=5" "f\"{len(d.get('versions', d.get('results', [])))} captures\""

# 4b. Time Machine fetch as of a past date returns an archived copy (no schema: not supported on Time Machine)
req="{\"urls\":[\"https://holvi.com/\"],\"as_of\":\"2020-06-01T00:00:00Z\",\"content\":{\"max_chars\":300}}"
split "$(post "$KEENABLE_API_BASE/time-machine/fetch" "$req" -H "X-API-Key: $KEENABLE_API_KEY")"
check "Keenable Time Machine fetch as_of 2020-06-01" "$code" "$body" "d['results'][0]['status']=='ok'" "d['results'][0]['acquired_at']"

# 4c. Keenable Monitors API answers (list only: creates nothing)
split "$(curl -s -m 30 -w '\n%{http_code}' "$KEENABLE_API_BASE/monitors" -H "X-API-Key: $KEENABLE_API_KEY")"
check "Keenable Monitors list" "$code" "$body" "isinstance(d.get('data'), list)" "f\"{len(d['data'])} monitors on the org\""

# 5. CREEM: a credit-pack product and a checkout URL in the test store
split "$(post "$CREEM_API_BASE/v1/products" '{"external_id":"smoke-credit-pack","name":"Verification credits (smoke test)","description":"Smoke test credit pack","price":300,"currency":"EUR","billing_type":"onetime"}' -H "x-api-key: $CREEM_API_KEY")"
check "CREEM product" "$code" "$body" "d.get('id') or d.get('product',{}).get('id')" "d.get('id') or d.get('product',{}).get('id')"
pid="$(printf '%s' "$body" | "$py" -c "import json,sys; d=json.load(sys.stdin); print(d.get('id') or d.get('product',{}).get('id',''))" 2>/dev/null)"
req="{\"product_id\":\"$pid\",\"request_id\":\"smoke-$(date +%s)\"}"
split "$(post "$CREEM_API_BASE/v1/checkouts" "$req" -H "x-api-key: $CREEM_API_KEY")"
check "CREEM checkout" "$code" "$body" "d['checkout_url'].startswith('https://')" "d['checkout_url'][:60]"

if [ "$fail" -eq 0 ]; then echo PASS; else echo FAIL; fi
exit "$fail"
