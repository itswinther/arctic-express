# Evidence: does a firm's web history separate regulator-warned firms from legitimate fintechs?

**Result file:** `eval-202612031002.json` (shape `EvalFile` in `shared/contract.ts`), run 2026-12-03 10:02–10:18 UTC against the live API
(Keenable Time Machine + search, Verda Inference). Full run records with every flag's sources: `runs/<verificationId>.json`.

| | Raised a finding (Review or Escalate) | Escalate | Errors |
| --- | --- | --- | --- |
| FCA-warned firms | **33 / 33** | 32 / 33 | 0 |
| Legitimate fintechs | **13 / 30** | 5 / 30 | 0 |

"Raised a finding" = `riskBand !== 'no_findings'` (the proof screen's definition). Without adverse media (so without the
regulator's own warning page): 32 / 33 warned vs 11 / 30 legitimate; with only the history checks (site age, business line,
name, address, team): 31 / 33 vs 11 / 30.

## Who is in the set (`data/labelled/firms.json`)
- **Regulator-warned (33):** the 30 newest entries of the FCA warnings listing sorted newest first
  (`https://www.fca.org.uk/news/search-results?n_search_term=&category=warnings&sort_by=dmetaZ`, results 1–30, fetched 2026-12-03),
  in that order, with the first website each warning page lists (all 30 list one; none skipped), plus the 3 FCA-warned firms
  already frozen in `data/cases/`. `labelSource` is the warning page.
- **Legitimate (30):** 15 UK and 15 EU authorised e-money/payment institutions and neobanks, fixed before any run (includes holvi.com).
  `labelSource` names the register and legal entity to look up; entries were not re-opened one by one during the hackathon.
- Selection never looked at outcomes, and the pipeline was not tuned to these labels.

## Reading the numbers honestly
- **Most warned firms are brand new.** 29 of 33 have a young site (< 180 days) or no usable capture at all (6 have zero captures);
  median 2 captures vs 12 for legitimate firms. The 30 new warnings were 1–7 days old, so this is the "scam site is a sapling" signal.
- **Adverse media is partly the label itself:** search finds adverse media (mostly the regulator's own warning page) for 33 / 33. That is why the
  history-only numbers are given above; they barely change the warned side.
- **False positives on legitimate firms (13):** address changes between captures (10 firms, e.g. office moves or a new legal
  footer: revolut, monzo, starlingbank, allica, zopa, clear.bank, modulrfinance, gocardless, adyen, treezor), real regulator
  actions found as adverse media (monzo, starlingbank: FCA fines; ebury, trustly: medium items), one business/name change
  (paysera), one team-page removal (clear.bank). Review, not Escalate, for 8 of the 13.
- **Misses:** none at "raised a finding"; niovi-cap.com ended Review, not Escalate (one capture; the FCA warning was found only as reported by a third-party site, medium).
- **Run noise:** Verda grouping is not deterministic. interactivecrypto.com's frozen case has a business-line change; its
  evaluation run did not. Two runs (satispay, treezor) were first incomplete after Verda 429 rate limits and were re-run once
  each, whatever the outcome; runs lost to dev-server restarts were started again (`run-eval.ts`).

## Reproduce
`npx tsx evidence/run-eval.ts --new` (API on :8787; charges the separate `local-eval` ledger, needs `ALLOW_EVAL_OVERDRAFT=1` in dev).
Resume an unfinished file: `npx tsx evidence/run-eval.ts`; re-run failed rows: `--retry-errors`.
