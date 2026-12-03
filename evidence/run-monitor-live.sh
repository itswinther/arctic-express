#!/usr/bin/env bash
# Live test of "Site changed after approval": a real check of the demo merchant, Approve (Keenable monitor with a webhook to
# hooks.tervas.app through the Cloudflare tunnel), the merchant flips shop -> crypto, Check now, and we wait for the signed
# Keenable webhook. Spends 1 local demo credit per round, Keenable and Verda calls. Usage: bash evidence/run-monitor-live.sh [rounds]
set -u
cd "$(dirname "$0")/.."
set -a; . ./.env; set +a
API=${API:-http://localhost:8787}; ROUNDS=${1:-3}
M=${DEMO_MERCHANT_URL%/}; DOMAIN=$(python -c "import sys;from urllib.parse import urlparse;print(urlparse(sys.argv[1]).hostname)" "$M")
OUT=evidence/monitor-live-$(date -u +%Y%m%d%H%M).json; echo '[]' > "$OUT"
flip() { curl -s -X POST -H "x-demo-key: $DEMO_MERCHANT_KEY" -H 'content-type: application/json' -d "{\"state\":\"$1\"}" "$M/admin/state" >/dev/null; }
j() { python -c "import sys,json;d=json.load(sys.stdin);print($1)"; }
for r in $(seq 1 "$ROUNDS"); do
  echo "== round $r"; t0=$(date +%s)
  curl -s -X DELETE "$API/api/monitors/$DOMAIN" >/dev/null; flip shop
  curl -s -X POST "$API/api/credits/reset" >/dev/null
  id=$(curl -s -X POST "$API/api/verify" -H 'content-type: application/json' -d "{\"url\":\"$M\"}" | j "d.get('verificationId') or d.get('id') or d")
  echo "check $id"
  for i in $(seq 1 60); do st=$(curl -s "$API/api/verify/$id" | j "d.get('status')"); [ "$st" = done ] || [ "$st" = error ] && break; sleep 3; done
  band=$(curl -s "$API/api/verify/$id" | j "d.get('riskBand')"); echo "status $st band $band"
  mon=$(curl -s -X POST "$API/api/monitors" -H 'content-type: application/json' -d "{\"verificationId\":\"$id\"}")
  echo "approve: $(echo "$mon" | j "d.get('monitorId') or d")"
  flip crypto; t1=$(date +%s)
  cn=$(curl -s -m 150 -X POST "$API/api/monitors/$DOMAIN/check"); t2=$(date +%s)
  echo "check now ($((t2-t1)) s): $(echo "$cn" | j "(d.get('checks') or [{}])[0]" 2>/dev/null)"
  hook=""; for i in $(seq 1 40); do
    hook=$(curl -s "$API/api/monitors/$DOMAIN" | j "next((c for c in (d or {}).get('checks',[]) if c['via']=='webhook'), '')"); [ -n "$hook" ] && break; sleep 3; done
  t3=$(date +%s); echo "webhook: ${hook:-none within 120 s} ($((t3-t1)) s after the flip)"
  final=$(curl -s "$API/api/monitors/$DOMAIN")
  python - "$OUT" "$r" "$id" "$st" "$band" "$((t2-t1))" "$((t3-t1))" "$final" <<'PY'
import sys,json
out,r,vid,st,band,cn_s,hook_s,final=sys.argv[1:9]
rows=json.load(open(out)); m=json.loads(final) if final.strip() not in ('','null') else None
rows.append({'round':int(r),'verificationId':vid,'status':st,'riskBand':band,'checkNowSeconds':int(cn_s),
  'webhookArrived':any(c['via']=='webhook' for c in (m or {}).get('checks',[])),'secondsFlipToWebhookOrGiveUp':int(hook_s),
  'checks':[{k:c.get(k) for k in ('at','changed','via','summary')} for c in (m or {}).get('checks',[])],
  'monitorId':(m or {}).get('monitorId')})
json.dump(rows,open(out,'w'),indent=2)
PY
  flip shop; echo "round $r: $(( $(date +%s)-t0 )) s"
done
curl -s -X DELETE "$API/api/monitors/$DOMAIN" >/dev/null; curl -s -X POST "$API/api/credits/reset" >/dev/null
echo "wrote $OUT"
