import test from 'node:test'
import assert from 'node:assert/strict'
import { parse } from './lib/catalog.js'
const rows = Array.from({ length: 100 }, (_, i) => ({
  id: 'x/' + i,
  created: 1750000000,
  pricing: { prompt: '0.000002', completion: '-1' },
  name: 'model',
  downloads: 10,
  createdAt: '2026-01-01',
}))
test('prices are USD per million and variable rates stay unknown', () => {
  const r = parse('api', { data: rows })[0]
  assert.equal(r.input, 2)
  assert.equal(r.output, null)
})
test('reject partial, duplicate and malformed rows', () => {
  assert.throws(() => parse('hub', rows.slice(1)))
  assert.throws(() => parse('hub', [...rows, rows[0]]))
  assert.throws(() => parse('hub', [...rows, { id: 'other' }]))
})
test('stable conversion', () => assert.deepEqual(parse('hub', rows), parse('hub', rows)))

import { validate } from './lib/validate.js'
import { readFileSync } from 'node:fs'
import catalog, { latest } from './api/catalog.js'
import { collect } from './lib/catalog.js'
const raw = readFileSync('public/pack.json', 'utf8')
const pack = JSON.parse(raw)
test('current committed data passes limits, coverage and chronology', () => {
  assert.equal(validate(pack, pack), pack)
})
test('invalid measurements, unsafe names and duplicate IDs fail before publication', () => {
  for (const [key, patch] of [
    ['eci', { high: -1 }],
    ['runs', { score: 100.1 }],
    ['hub', { id: pack.hub[1].id }],
    ['hub', { org: '<script>' }],
    ['api', { context: -1 }],
    ['api', { features: [false] }],
    ['runs', { tag: 'unexpected' }],
    ['hub', { day: '2025-02-30' }],
  ]) {
    const altered = { ...pack, [key]: [{ ...pack[key][0], ...patch }, ...pack[key].slice(1)] }
    assert.throws(() => validate(altered))
  }
})
test('partial, stale, broken aggregate and high-churn snapshots fail closed', () => {
  assert.throws(() => validate({ ...pack, hub: pack.hub.slice(0, 500) }), /Size/)
  assert.throws(() => validate({ ...pack, at: '2000-01-01T00:00:00.000Z' }, pack), /time/)
  assert.throws(() => validate({ ...pack, at: '3000-01-01T00:00:00.000Z' }), /time/)
  assert.throws(() => validate({ ...pack, days: [{ ...pack.days.at(-1), eci: 0 }] }), /totals/)
  assert.throws(() => validate({ ...pack, changes: { api: { added: 1, sample: ['bad'] } } }), /sample/)
  assert.throws(
    () => validate({ ...pack, hub: pack.hub.map((r) => ({ ...r, id: 'new/' + r.id })) }, pack),
    /churn/,
  )
  assert.throws(
    () => validate({ ...pack, api: pack.api.map((r) => ({ ...r, output: null })) }),
    /prices/,
  )
})
test('latest publication is read only from the fixed source and validated again', async () => {
  const fresh = await latest(async (url, options) => {
    assert.equal(url, 'https://raw.githubusercontent.com/Patel5600/redbrowser/main/public/pack.json')
    assert.equal(options.redirect, 'error')
    return new Response(raw)
  })
  assert.equal(fresh.at, pack.at)
  await assert.rejects(() => latest(async () => new Response('{"version":55}')), /Unsupported/)
  await assert.rejects(() => latest(async () => new Response('error', { status: 404 })), /unavailable/)
  await assert.rejects(() => latest(async () => new Response(new Uint8Array(4000001))), /Oversized/)
})
test('unrecognized sources and write operations cannot trigger requests', async () => {
  await assert.rejects(() => collect('external'), /Unknown/)
  for (const req of [
    { method: 'GET', query: { source: 'https://example.org' } },
    { method: 'POST', query: { source: 'hub' } },
  ]) {
    const res = {
      status(n) {
        this.code = n
        return this
      },
      json(body) {
        this.body = body
      },
    }
    await catalog(req, res)
    assert.equal(res.code, 400)
  }
})
test('daily job only stages and commits one validated data artifact', () => {
  const workflow = readFileSync('.github/workflows/catalog.yml', 'utf8')
  assert.match(workflow, /23 3 \* \* \*/)
  assert.match(workflow, /node refresh\.js[\s\S]*node --test[\s\S]*git add -- public\/pack\.json/)
  assert.match(workflow, /git commit .* -- public\/pack\.json/)
})
