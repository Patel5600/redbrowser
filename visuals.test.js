import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { groups, charts, radar, profile, breakdown, metrics } from './public/charts.js'
import { lookup, estimate, citation, recent, recordKey } from './public/indexing.js'

function load(key) {
  const payload = JSON.parse(readFileSync('public/' + key + '.json'))
  return (payload.rows || payload).map((r) => ({ ...r, key }))
}
const bench = load('bench')
const all = ['hub', 'api', 'health', 'robotics', 'history', 'bench'].flatMap(load)
test('pinned benchmark sample has six finite scores and unique source IDs', () => {
  assert.equal(bench.length, 349)
  assert.equal(new Set(all.map(recordKey)).size, all.length)
  for (const r of bench) {
    assert.equal(r.scores.length, metrics.length)
    assert.ok(r.scores.every((n) => Number.isFinite(n) && n >= 0 && n <= 100))
    assert.ok(r.params === null || r.params > 0)
    assert.ok(r.avg >= 0 && r.avg <= 100)
  }
})
test('scatter excludes missing size but ranking keeps the score', () => {
  const html = charts('bench', [{ ...bench[0], params: null }, bench[1]])
  assert.equal((html.match(/data-value=/g) || []).length, 1)
  assert.ok(html.includes(bench[0].name))
  assert.doesNotMatch(html, /NaN|Infinity/)
})
test('all benchmark views rank by the requested metric, across the filtered rows', () => {
  const before = bench.slice()
  for (let i = 0; i < 6; i++) {
    const best = Math.max(...bench.map((r) => r.scores[i]))
    const html = charts('bench', bench, i)
    assert.ok(html.includes(metrics[i] + ' ranking'))
    assert.equal(html.match(/<strong>([\d.]+)<\/strong>/)[1], best.toFixed(2))
  }
  assert.deepEqual(bench, before)
})
test('every catalog draws two charts without invalid coordinates', () => {
  for (const key of ['hub', 'api', 'history', 'health', 'robotics', 'bench']) {
    const html = charts(key, load(key))
    assert.equal((html.match(/class="plot"/g) || []).length, 2)
    assert.doesNotMatch(html, /NaN|Infinity|undefined/)
    assert.equal(charts(key, []), '')
  }
  assert.equal(
    groups(load('health'), (r) => r.group).reduce((a, [, n]) => a + n, 0),
    50,
  )
})
test('text from upstream records stays inert in graph labels and links', () => {
  const hostile = {
    ...bench[0],
    name: '<img src=x onerror=alert(1)>',
    id: '"><script>',
    tag: '</span><script>',
  }
  for (const html of [
    radar([hostile]),
    charts('bench', [hostile]),
    profile([hostile], [hostile]),
    breakdown([hostile, load('api')[0]], { bench: ['<script>'], api: ['api'] }),
  ]) {
    assert.doesNotMatch(html, /<script>|<img /i)
  }
})
test('search handles accents, model punctuation, keywords, missing dates and IDs', () => {
  const rows = [
    { id: 'abc', name: 'Other', org: 'Abc', authors: ['José García'] },
    { id: 'xyz', name: 'ABC' },
  ]
  assert.equal(lookup(rows, 'jose garcia').length, 1)
  assert.equal(lookup(bench, 'Qwen2.5 72B Instruct')[0].name, 'Qwen2.5-72B-Instruct')
  assert.equal(lookup(all, load('health')[0].id)[0].key, 'health')
  assert.equal(lookup(all, load('robotics')[0].id)[0].key, 'robotics')
  assert.doesNotMatch(citation(rows[0], 'https://example.com'), /undefined/)
})
test('newest records exclude archival scores and historical events', () => {
  const fresh = recent(all, 'all')
  assert.ok(fresh.every((r) => !['history', 'bench'].includes(r.key)))
  assert.equal(recent(all, 'health').length, 50)
  assert.ok(fresh.every((r, i) => !i || (r.date || r.day) <= (fresh[i - 1].date || fresh[i - 1].day)))
})
test('USD estimate distinguishes free, missing, and different usage volumes', () => {
  assert.equal(estimate({ input: 1, output: 5 }, 1000000, 250000), 2.25)
  assert.equal(estimate({ input: 0, output: 0 }, 1, 1), 0)
  assert.equal(estimate({ input: null, output: 0 }, 1, 1), null)
  assert.equal(estimate({ input: 1, output: 2 }, -1, 1), null)
})
