# Sponsor tech fact sheet (researched 2026-12-03, ~10:30 EET)

Checked against live docs by research agents. "Unverified" means it was not confirmed at the source.
Hackathon rule: main track = build with **both CREEM and Keenable**. Team choice: **Verda in the same solution** (also enters the Verda bounty, which requires a Verda service to *run* the solution, a process write-up, and a summary posted in their Discord channel).

## Keenable (web search / fetch for AI agents)

| Fact | Source |
| --- | --- |
| Base `https://api.keenable.ai/v1`, header `X-API-Key` (or `Authorization: Bearer`), env `KEENABLE_API_KEY` | docs.keenable.ai/api-reference/search |
| SDKs: npm `keenable`, pip `keenable`, Go, Rust, CLI (`keenable login`, `keenable search`) | docs.keenable.ai |
| MCP: `claude mcp add keenable --transport http https://api.keenable.ai/mcp --scope user` (tool `search_web_pages`) | docs.keenable.ai |
| **Search** `POST /v1/search`: `query`, `site`, `exclude_domains`, `published_after/before`, `acquired_after/before`, `query_time` (index as of a time), `max_results` 1–50, `snippet_max_length`. Returns `results[{title,url,snippet,published_at,acquired_at}]`. `mode:"realtime"` is fast, `pro` (default) ranks better | api-reference/search |
| **Fetch** `POST /v1/fetch`: `urls` (1–20), `content.{max_chars,prompt,schema,links,images}`; a JSON Schema fills `structured` per page; `retrieval.max_age_hours` -1..720 (cache vs live). Returns markdown, title, author, published_at | api-reference/fetch |
| **SELECT**: MCP only, `https://select.keenable.ai/mcp`, one tool `select`: DuckDB SQL over `WEB_SEARCH()` / `WEB_FETCH()` plus per-row LLM functions like `SEM_EXTRACT` (`evidence := true` gives verbatim quotes). Every row has its url. $0.10/query, seconds to minutes. No REST-with-key path (only x402) | docs.keenable.ai/select.md |
| **Time Machine**: EARLY ACCESS, must be enabled per org (403 `Feature not enabled` otherwise). Ask support@keenable.ai. `/v1/time-machine/search` (`query`, `as_of`), `/fetch` (`urls`, `as_of`), `/versions` (free; lists capture times). Range depends on the page; docs example uses 2019-09-01 | api-reference/time-machine.md |
| **Monitors** `POST /v1/monitors`: watch a topic search or one page on cron/interval; signed webhooks `monitor.result.found`, `monitor.page.changed` with summary + diff. Free for now, 100/org | docs.keenable.ai/products/monitors |
| Keyless `/v1/search/public`, `/v1/fetch/public` with `X-Keenable-Title` header; 1,000 req/h, 10/s per IP | api-reference/search |
| Pricing $4 / 1,000 calls; free key 100k req/month. Out of credits → HTTP 402 with `billing_url`. x402 pay-per-call endpoints exist (`/v1/x402/search`, `/fetch`, ~$0.01 USDC, unverified) | docs.keenable.ai/credits.md, jentic.com |
| **Promo code `[promo code removed]`** = $300 (75k requests), Billing page, by Dec 6 23:59. Winning team gets $10k extra credits. Contact the Keenable team | artifacts.keenable.ai/arctic |
| Company: founders Andrey Styskin (ex-CEO Yandex Search, Amazon AGI) and Matthias Petri (Amazon AGI). $26M seed (Accel, Conviction), out of stealth 2026-08-25. Own index 100B+ docs. "Web Query Language" coming. Styskin's angle: cost per query, Google is "beatable" on agentic queries | techcrunch.com 2026-08-25 |
| Distinctive vs Exa/Tavily/Firecrawl (our inference): SQL over the live web with sourced rows, point-in-time search (`query_time`, Time Machine), free page-change monitors, keyless search | — |

## CREEM (merchant-of-record billing for AI-native software)

| Fact | Source |
| --- | --- |
| Live `https://api.creem.io`, test `https://test-api.creem.io`, header `x-api-key` | docs.creem.io/getting-started/test-mode.md |
| **Sandbox store with no account or key:** `curl -X POST https://test-api.creem.io/v1/sandboxes -H "User-Agent: my-agent/1.0"` returns `apiKey` (`creem_test_…`), `storeId`, `claimToken`, `claimUrl`, `expiresAt` (7 days). Must send a custom User-Agent (default Python UA gets 403). Supports products, checkouts, webhooks, subscriptions, discounts, license keys | docs.creem.io/ai/for-agents/sandbox.md |
| Test cards: `4111 1111 1111 1111` succeeds, `4507 9900 0000 0028` declines; any future date, any CVV | test-mode.md |
| Product: `POST /v1/products` `{"external_id","name","price"(cents),"currency":"USD|EUR","billing_type":"onetime|recurring","billing_period":"every-month"}`; upserts by `external_id` | creem.io/SKILL.md |
| Checkout: `POST /v1/checkouts` `product_id` (+ `units`, `custom_price`, `discount_code`, `customer`, `success_url`, `metadata`, `request_id`) → `checkout_url` | docs.creem.io/api-reference/endpoint/create-checkout.md |
| Also: customers + billing portal, subscriptions cancel/pause/resume/upgrade, `/v1/discounts`, license keys activate/validate/deactivate | SKILL.md |
| **Credits ledger:** `POST /v1/customer-credits/accounts` `{customer_id,name,unit_label}` → `cca_…`; `/credit`, `/debit`, `/reverse` with `{amount:"<string>", idempotency_key}`; `GET …/balance` | docs.creem.io/features/customer-credits |
| **Meters:** `POST /v1/meters`, `POST /v1/events/ingest` (≤100 events/call, idempotent on `event_id`); count/sum/avg/min/max/unique | SKILL.md |
| "Sell to AI agents": `customer_credits` delivery via `marketplace.grant.requested` webhook; agents can buy one-time products only; "agent pays itself" rolling out | docs.creem.io/features/agentic-marketplace.md |
| Webhooks: `checkout.completed`, `subscription.*` (active, paid, canceled, scheduled_cancel, past_due, …), `refund.created`, `dispute.created`, `credits.granted/consumed/reversed`, `customer_credits.exhausted`. Header `creem-signature` = HMAC-SHA256(raw body, secret) hex; may deliver twice → idempotent | docs.creem.io/code/webhooks.md |
| npm: `creem` 2.3.0 (`server:"test"`), `@creem_io/nextjs` 0.7.0, `@creem_io/cli` 0.14.0 (Node 22+, `creem listen --forward-to …`) | npm view, 2026-12-03 |
| Hosted MCP: `claude mcp add --transport http creem https://mcp.creem.io/mcp` (OAuth, 25 tools, test mode). Skills: `creem.io/SKILL.md`, `docs.creem.io/llms.txt` | docs.creem.io/ai/for-agents/hosted-mcp.md |
| **Promo `[promo code removed]`** = $10k fee-free volume (Settings → Billing → Promo code). Up to $2k live payments before verification | creem.io/arctic-express-26 |
| Company: Tallinn; Gabriel Ferraz (CEO) and Alec Erasmus, ex-Google/Adyen. €5M seed (Inovo, angel Markus Villig) 2026-09-17. CREEM 2.0: usage pricing, credit wallets, prepaid credits, revenue splits, affiliates | therecursive.com, tech.eu 2026-09-17 |
| **Sponsor's own words (CEO):** "A lot of startups are racing to build agent workflows or agentic payments." CREEM wants agents that set up and optimise stores so founders grow revenue "without growing headcount." Blog theme all 2026: pricing and monetising AI agents | tech.eu; creem.io/blog/how-to-monetize-ai-agents |

## Verda (full-stack AI cloud, Helsinki)

| Fact | Source |
| --- | --- |
| Inference API, OpenAI-compatible: `https://inference.verda.com/v1` (`/chat/completions`, `/responses`, `/models`); Anthropic-compatible endpoint also exists. No embeddings/images/audio (404) | docs.verda.com/inference/openai-compatibility |
| Models: `kimi-k3-1-pro`, `deepseek-4-1-flash-1017`, `glm-5-4`. Tool calls + JSON mode on models that list them; streaming; non-streaming times out at 60 s | docs.verda.com/inference/models |
| Needs an *inference* API key (not the Cloud API credential). Per-token pricing only in Console or `GET /v1/inference/models` | docs.verda.com |
| Promo `[promo code removed]` = €500 compute | hackathon brief |
| Bounty needs: Verda runs the solution (not a side feature), documented process (idea → prototype, why each Verda product), summary link posted in their Discord | hackathon brief |

GPU instances, serverless containers and open 3D models: see "3D" below.

## 3D (Verda compute, open models, browser stack)

| Fact | Source |
| --- | --- |
| Verda GPU on-demand $/GPU-h: L40S 48GB 2.079, A100 80GB 2.545, RTX PRO 6000 96GB 3.041, H100 5.508, H200 7.184, B200 10.19. Boot "as little as 30 s" (marketing). Images: Ubuntu or JupyterLab + startup script, no ready ComfyUI/vLLM image named | verda.com/gpu-instances, docs.verda.com/instances/create-an-instance |
| Verda Serverless Containers: any Docker image (Hub, GHCR, private), scale to zero, billed per replica in 10-min blocks, spot ~50 % off; GPUs B300..L40S (H100 $6.059/h, L40S $2.287/h); health check on a port+path; called with the Inference API key as Bearer. No cold-start numbers | verda.com/serverless-containers, docs.verda.com/serverless-containers/quickstart |
| Verda Inference models are text only as far as documented (no image or 3D model) | docs.verda.com/inference/models |
| **TRELLIS.2** (Microsoft, MIT; nvdiffrast deps have own licences): image-to-3D, 4B, >=24 GB VRAM, H100 ~3 s at 512³, ~17 s at 1024³; exports PBR GLB. No Docker/ComfyUI path in README: budget ~1 h for a CUDA Dockerfile | github.com/microsoft/TRELLIS.2 |
| Pixal3D (TencentARC, MIT, 2026-05) on TRELLIS.2 backbone, single or multi-view images | huggingface.co/TencentARC/Pixal3D |
| Hunyuan3D 2.1: Tencent Community License, reportedly not valid in EU/UK (unverified) → avoid in Finland | app.cinevva.com timeline |
| Text-to-3D in practice = text → image → TRELLIS.2. Image feeders: Z-Image Turbo (Apache 2.0), Qwen-Image (Apache 2.0); FLUX.2 dev is non-commercial | andrew.ooo roundup (check model cards) |
| npm today: three 0.187.0, @react-three/fiber 9.8.2, @react-three/drei 10.7.9, @react-three/postprocessing 3.2.2, @sparkjsdev/spark 2.4.0 (Gaussian splats) | npm view, 2026-12-03 |
| Not new: hosted "prompt in, pay per GLB" (Meshy, Tripo, Rodin, fal.ai TRELLIS 2 at $0.25–0.35/model); World Labs Marble sells generated worlds (~$1.20 each). No dedicated AI 3D asset marketplace found (one search) | docs.meshy.ai/api/pricing, 3daistudio.com, metavert.io |

## Landscape: what is not new

- Agents paying per call over HTTP 402 (x402) is mainstream: Brave, Exa and Keenable already sell search that way; Vercel `x402-mcp` wraps paid MCP tools; Stripe MPP, Google AP2, Visa and Mastercard agent tokens exist. Still open: spend controls and budgets for agents. (workos.com, dev.to, brave.com, 2026)
- No earlier Arctic Express winners or CREEM/Keenable hackathon results were found online.
- Judges not found; likely CREEM and Keenable founders or devrel (unverified).

## Judging (main track, 100 pts)

Technical execution 20 · CREEM + Keenable integration 20 · Business logic 20 · Creativity 20 · Demo 20.
Submit by **18:00 EET**: 2-min YouTube video, short description, public GitHub repo. Round 1 at 18:15: 1:30 pitch+demo, 1:30 Q&A. Finals 20:00: 2:30.

## B2B problems by industry (researched 11:00; sources are mostly vendor, regulator and trade pages, not practitioner forums; prices marked ~ are unverified)

| Industry · role | Problem | Evidence | Incumbents, price | 3D fit |
| --- | --- | --- | --- | --- |
| Finance · KYC/KYB analyst | Tracing ultimate beneficial owners through registries and offshore filings takes hours per entity; UK register has no search-by-owner API | sayari.com/enterprise/kyc-beneficial-ownership (vendor), openownership.org blog | Sayari median ~$61k/yr (vendr.com), Orbis ~$20–100k/yr | Ownership graph, jurisdiction layers |
| Finance · private credit monitoring | Covenant breaches surface 45–60 days after quarter end, when the certificate arrives | kore1.com (paraphrase), covenant-monitoring job posts | S&P CreditCompanion, KBRA, CRISIL (prices n/a) | Portfolio constellation by risk |
| Finance · commodity analyst | Port, border, supply disruption news is scattered | capterra (SupplyMaven) | SupplyMaven $299–499/mo, SVEye ~$19.8k/yr | Globe with route arcs |
| AI labs · compute lead | Same H100 ranges ~$2–12/GPU-h by region, commitment, egress, minimums; free trackers cover list price, not all-in cost, availability or deal alerts | intuitionlabs.ai (search summary), silicondata.com | SkyPilot GPU Compass and GetDeploying (free), Shadeform, Silicon Data index (Bloomberg SDH100RT); CME compute futures | Globe of datacentres, price columns, time axis |
| AI labs · platform owner | Model retirements and breaking changes land in scattered changelogs (xAI gave 9 days' notice once) | dev.to/modeldeprecation | Model Radar (free), DriftWatch (paid) | Dependency graph + timeline |
| AI labs · data lead | >70 % of 1,800 audited datasets omit licences, >50 % mislabel them | arXiv 2310.16787 | Data Provenance Explorer (free) | Lineage graph |
| Electronics · component engineer/buyer | PCN/EOL notices arrive late or never; one EOL part stops a line; small firms have no PCN process | resources.altium.com (PCN playbook), resources.pcb.cadence.com | Z2Data, SiliconExpert, Octopart/Altium 365 (~$5–50k/yr) | Board with at-risk parts lit, replacement footprint |
| RF/EMC · hardware lead | A failed formal EMC test costs a re-spin and a rebooked lab (~$3–8k test, $450/h chamber) | resources.altium.com, iemsl.engr.tamu.edu/fees | Labs (Element, TÜV, Intertek), Ansys/Cadence | Board/enclosure near-field hotspot |
| RF · module integrator | A module's certification depends on its tested antenna; layout changes can void it; other countries need own tests | tuvsud.com knowledge hub | CST/HFSS (HFSS $3k+ min, forum) | Radiation pattern around board |
| RF · compliance engineer | FCC, RED cyber (from 2025-08-01), CRA (2027-12) rules shift; sources scattered | govinfo.gov FR 2025-21001, digital.gob.es EN 18031 guide | Consultancies per project | Weak (world map) |
| Energy · siting analyst | Load/interconnection queues spread over ISO and utility pages; 3–4 year waits; speculative filings | carbon-direct.com PJM/ERCOT report | LandGate, Enverus, S&P (~$10–100k/yr) | Terrain, substations, queue heat |
| Construction · estimator | Checks a dozen bid portals daily; ~5 h/week manual search | rapidcanvas.ai, buildingradar.com (vendor) | Building Radar, ConstructConnect (~$3–15k/yr) | City with tender sites |
| Defence · capture manager | SAM.gov, DIBBS, agency portals checked separately; amendments missed | samsearch.co, highergov.com | GovWin (~$10–30k/yr), HigherGov | Globe of bases |
| Shipping · forwarder ops | Hours a day on carrier sites; anchorage delays show 36 h late | gofreight.com, kpler.com | Kpler, project44, ShipsGo | Globe, port queues |
