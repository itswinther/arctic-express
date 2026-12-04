// Self-check: npx tsx server/verdamodels.test.ts
// Per-step Verda models (VERDA_MODEL_MEMO / _CHANGES / _RELEVANCE, each falling back to VERDA_MODEL): which model a call
// uses, the reasoning-model request shape, cost priced per model, the model label on the Verification, and a reasoning
// model that answers nothing is a failure. No network (fetch is stubbed).
import assert from 'node:assert/strict'
import { _setVerdaPrices, Usage, VERDA_ASSUMED_USD_PER_1M } from './clients/usage.ts'
import { chat, chatBody, REASONING_HEADROOM, verdaModelFor } from './clients/verda.ts'
import { verdaModelsLabel } from './pipeline.ts'
import { loadEnv } from './env.ts'

loadEnv() // .env first, so the overrides below are not undone by a late load

const ok = (m: string) => console.log(`ok  ${m}`)
const KEYS = ['VERDA_MODEL', 'VERDA_MODEL_MEMO', 'VERDA_MODEL_CHANGES', 'VERDA_MODEL_RELEVANCE', 'VERDA_REASONING_EFFORT', 'VERDA_INFERENCE_API_KEY'] as const
const saved = Object.fromEntries(KEYS.map((k) => [k, process.env[k]]))
const setEnv = (vars: Partial<Record<(typeof KEYS)[number], string>>) => {
  for (const k of KEYS) if (k !== 'VERDA_INFERENCE_API_KEY') delete process.env[k]
  Object.assign(process.env, vars)
}
_setVerdaPrices(new Map()) // assumed prices only

try {
  {
    setEnv({ VERDA_MODEL: 'deepseek-4-1-flash-1017' })
    for (const st of ['facts', 'changes', 'relevance', 'memo', 'register', undefined] as const) assert.equal(verdaModelFor(st), 'deepseek-4-1-flash-1017')
    assert.equal(verdaModelsLabel(), 'deepseek-4-1-flash-1017')
    setEnv({ VERDA_MODEL: 'deepseek-4-1-flash-1017', VERDA_MODEL_MEMO: 'kimi-k3-1-pro', VERDA_MODEL_CHANGES: 'kimi-k3-1-pro' })
    assert.equal(verdaModelFor('memo'), 'kimi-k3-1-pro')
    assert.equal(verdaModelFor('changes'), 'kimi-k3-1-pro')
    assert.equal(verdaModelFor('relevance'), 'deepseek-4-1-flash-1017')
    assert.equal(verdaModelFor('facts'), 'deepseek-4-1-flash-1017')
    assert.equal(verdaModelsLabel(), 'kimi-k3-1-pro (changes, memo) + deepseek-4-1-flash-1017')
    ok('per-step model: VERDA_MODEL_<STEP> wins, every other step falls back to VERDA_MODEL; the label names both')
  }
  {
    setEnv({ VERDA_MODEL_MEMO: 'glm-5-4' })
    const memo = chatBody([{ role: 'user', content: 'x' }], { maxTokens: 500, step: 'memo' })
    assert.equal(memo.model, 'glm-5-4')
    assert.equal(memo.max_tokens, 500 + REASONING_HEADROOM)
    assert.equal(memo.reasoning_effort, 'low')
    const facts = chatBody([{ role: 'user', content: 'x' }], { maxTokens: 900, json: true, step: 'facts' })
    assert.equal(facts.model, 'deepseek-4-1-flash-1017')
    assert.equal(facts.max_tokens, 900)
    assert.equal(facts.reasoning_effort, undefined)
    assert.deepEqual(facts.response_format, { type: 'json_object' })
    ok('reasoning models get reasoning_effort low and token headroom; the flash model is sent exactly as before')
  }
  {
    const u = new Usage()
    u.addVerda('deepseek-4-1-flash-1017', 'facts', { prompt: 1_000_000, cached: 0, completion: 1_000_000, ms: 10 })
    u.addVerda('kimi-k3-1-pro', 'memo', { prompt: 1_000_000, cached: 0, completion: 1_000_000, ms: 20 })
    const d = VERDA_ASSUMED_USD_PER_1M['deepseek-4-1-flash-1017']
    const k = VERDA_ASSUMED_USD_PER_1M['kimi-k3-1-pro']
    assert.ok(Math.abs(u.verdaUsd() - (d.input + d.output + k.input + k.output)) < 1e-9)
    assert.equal(u.verdaPromptTokens, 2_000_000)
    assert.equal(u.verdaByStep.memo.model, 'kimi-k3-1-pro')
    assert.equal(u.verdaByStep.facts.calls, 1)
    assert.equal(verdaModelsLabel(u), 'kimi-k3-1-pro (memo) + deepseek-4-1-flash-1017')
    // Tokens set directly (older callers) are still priced at verdaModel's price.
    const old = new Usage()
    old.verdaPromptTokens = 1_000_000
    old.verdaCompletionTokens = 1_000_000
    assert.ok(Math.abs(old.verdaUsd() - (d.input + d.output)) < 1e-9)
    for (const row of Object.values(VERDA_ASSUMED_USD_PER_1M)) assert.match(row.source, /^https:\/\/verda\.com\/pricing/)
    ok('cost: each model at its own price (one table line per model, with its source); the label comes from the calls made')
  }
  {
    setEnv({ VERDA_MODEL_MEMO: 'kimi-k3-1-pro', VERDA_INFERENCE_API_KEY: process.env.VERDA_INFERENCE_API_KEY || 'test-key' })
    const realFetch = globalThis.fetch
    let sent: any
    globalThis.fetch = (async (url: string, init?: RequestInit) => {
      if (!String(url).includes('/chat/completions')) return new Response('no', { status: 404 })
      sent = JSON.parse(String(init?.body))
      return new Response(
        JSON.stringify({ choices: [{ message: { content: '', reasoning_content: 'thinking...' }, finish_reason: 'length' }], usage: { prompt_tokens: 10, completion_tokens: 2500 } }),
        { status: 200 },
      )
    }) as typeof fetch
    try {
      const u = new Usage()
      await assert.rejects(chat([{ role: 'user', content: 'x' }], { maxTokens: 500, step: 'memo' }, u), /no answer within 2500 tokens/)
      assert.equal(sent.model, 'kimi-k3-1-pro')
      assert.equal(u.verdaByStep.memo.completion, 2500) // the tokens were spent and are counted
    } finally {
      globalThis.fetch = realFetch
    }
    ok('a reasoning model that spends its budget thinking and answers nothing fails (never an empty memo), tokens still counted')
  }
} finally {
  for (const k of KEYS) {
    if (saved[k] === undefined) delete process.env[k]
    else process.env[k] = saved[k]
  }
  _setVerdaPrices(undefined)
}
