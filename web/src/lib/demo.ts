// Demo constants (brief section 7, hero moment). Picked from the evaluation (evidence/eval-202612031002.json).

/**
 * The domain typed into "New check" during the hero moment.
 * shumbazs.com is on the FCA warning list (2026-11-26). Its Time Machine history shows an MBA education centre (2018),
 * a domain for sale (2024-11), then "Shumba Capital Ltd", crypto investment trading (since 2026-06): the transaction-
 * laundering pattern of a bought, aged domain. Three live runs on 2026-12-03 took 10.9 s, 25.8 s and 19.5 s (8 captures),
 * each ended Escalate with Business line Failed (high business_change). The FCA warning was found in 2 of the 3 runs, so the
 * script's line rests on the business change, which appeared every time. Frozen as data/cases/v_shumbazs.com_202612031019.json.
 */
export const HERO_DOMAIN = 'shumbazs.com'
