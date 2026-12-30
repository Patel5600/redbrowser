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
import { sectionRows } from './lib/sections.js'
test('reject incomplete and unknown sections', () => {
  assert.throws(() => sectionRows('health', '{"studies":[]}'))
  assert.throws(() => sectionRows('robotics', '<feed></feed>'))
  assert.throws(() => sectionRows('other', ''))
})
