import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { index, suites, ref, ordered, peaks, monthly, feedback, recommend } from './public/insights.js'
import { frontier, radar, radarSuites, scatter, ring, bars, spark } from './public/charts.js'
import { estimate, lookup, citation } from './public/indexing.js'
import { target, choices } from './public/ui.js'
const json = (file) => JSON.parse(readFileSync(file, 'utf8'))
const pack = json('public/pack.json')
const data = index(pack, json('public/bench.json'), json('public/history.json'))
test('AI catalog retains distinct records and traceable archive and timeline sources', () => {
  const all = Object.values(data).flat()
  assert.equal(all.length, new Set(all.map(ref)).size)
  assert.ok(
    data.history.length > 0 && data.history.every((r) => new URL(r.source).protocol === 'https:'),
  )
  assert.ok(data.bench.length > 300 && data.bench.every((r) => r.scores.length === 6))
  assert.ok(data.eci[0].avg >= data.eci.at(-1).avg)
  assert.deepEqual(Object.keys(data).sort(), ['api', 'bench', 'eci', 'history', 'hub', 'runs'])
})
test('each Epoch test uses the best matching reported mean, including zero', () => {
  const runs = [
    { model: 'a', tag: suites[0], score: 1 },
    { model: 'a', tag: suites[0], score: 17 },
    { model: 'a', tag: suites[1], score: 0 },
    { model: 'alias', tag: suites[0], score: 100 },
  ]
  const {
    eci: [r],
  } = index({ api: [], hub: [], eci: [{ id: 'a' }], runs }, { rows: [] }, [])
  assert.equal(r.gpqa, 17)
  assert.equal(r.aime, 0)
  assert.equal(r.tests[suites[2]], undefined)
})
test('radar labels represent the six correct suites and gaps remain missing', () => {
  assert.deepEqual(radarSuites, [
    'GPQA Diamond',
    'OTIS Mock AIME',
    'SimpleQA Verified',
    'Chess puzzles',
    'Mystery Game',
    'FrontierMath 4 v2',
  ])
  const model = {
    key: 'eci',
    id: 'a',
    name: 'a',
    tests: { 'SimpleQA Verified': 33, 'FrontierMath 1–3 v2': 77 },
  }
  const graph = radar([model])
  assert.match(graph, /SimpleQA Verified · 33.00/)
  assert.doesNotMatch(graph, /77.00|fill-opacity|undefined|NaN/)
})
test('frontier retains earlier records, suppresses ties and excludes future releases', () => {
  const events = [1, 4, 3, 4, 6, 8].map((avg, i) => ({
    org: 'OpenAI',
    day: '2025-0' + (i + 1) + '-01',
    avg,
  }))
  assert.deepEqual(
    peaks(events, 'OpenAI', '2025-03-01', '2025-05-01').map((r) => [r.when, r.avg]),
    [
      ['2025-03-01', 4],
      ['2025-05-01', 6],
    ],
  )
  const model = monthly(events, '2025-05-31', true)
  assert.equal(model.values.length, 18)
  assert.deepEqual(model.values.slice(-4), [4, 4, 4, 6])
  assert.deepEqual(monthly(events, '2025-05-31').values.slice(-4), [1, 1, 1, 1])
})
test('generated visualizations contain finite points and real links', () => {
  const content = [
    frontier(data.eci, pack.at, 2),
    frontier(data.eci, pack.at, 1, ['OpenAI'], true),
    radar(data.eci.slice(0, 2)),
    radar(data.bench.slice(0, 3)),
    scatter(data.api, 'api'),
    scatter(data.bench, 'bench'),
    ring('Tasks', data.hub, 'tag'),
    spark(data.runs, pack.at, 2),
  ].join('')
  assert.match(content, /href="\/ai\?set=eci/)
  assert.doesNotMatch(content, /NaN|Infinity|undefined/)
  assert.doesNotMatch(frontier(data.eci, pack.at, 2, ['OpenAI']), /id="line0"/)
})
test('untrusted labels are escaped in chart content, selects and links', () => {
  const unsafe = '"><svg onload="test">'
  for (const html of [
    choices([unsafe]),
    target({ id: unsafe, key: 'api' }),
    bars(unsafe, [[unsafe, 3]]),
  ])
    assert.doesNotMatch(html, /<svg onload/)
})
test('token estimate uses listed prices and keeps unknown rates distinct from free', () => {
  const r = { input: 0.3, output: 1.2 }
  assert.equal(estimate(r, 1e6, 250000), 0.6)
  assert.equal(estimate({ ...r, input: null }, 0, 1), null)
  assert.equal(estimate(r, -1, 2), null)
  assert.equal(estimate({ input: 0, output: 0 }, 1000, 5000), 0)
})
test('relevance search, citations and sort preserve source values', () => {
  const rows = [
    { id: 'org/a', org: 'A', name: 'Café-2.0 preview', avg: null },
    { id: 'b', name: 'Cafe 2.0', avg: 2 },
  ]
  assert.deepEqual(
    lookup(rows, 'cafe-2_0').map((r) => r.id),
    ['b', 'org/a'],
  )
  assert.deepEqual(lookup(rows, 'org preview'), [rows[0]])
  assert.match(citation(rows[0], 'https://example.org/'), /Café-2.0 preview · https:/)
  assert.equal(ordered(rows, 'avg', true)[1].id, 'org/a')
  assert.equal(ordered(rows, 'avg')[1].id, 'org/a')
  assert.equal(rows[0].avg, null)
})
test('personal recommendations adapt to explicit feedback and undo restores ranking', () => {
  const rows = ['A', 'B', 'B'].map((org, i) => ({
    id: i,
    key: 'hub',
    name: 'Item ' + i,
    org,
    tag: 'Model',
  }))
  const voted = feedback([], rows[1], 1)
  assert.deepEqual(
    recommend(rows, voted).map((x) => x.r.id),
    [2, 0],
  )
  assert.equal(recommend(rows, voted)[0].reason, 'B')
  const changed = feedback(voted, rows[1], -1)
  assert.equal(changed.length, 1)
  assert.equal(recommend(rows, changed)[0].r.id, 0)
  assert.deepEqual(recommend(rows, feedback(changed, rows[1], 0)), recommend(rows, []))
})
test('AI routes support direct links to dashboards and legacy model details', () => {
  const routes = json('vercel.json').rewrites.map((r) => r.source)
  assert.deepEqual(routes.sort(), [
    '/ai',
    '/benchmarks',
    '/compare',
    '/models',
    '/personal',
    '/pricing',
    '/publishers',
    '/releases',
    '/saved',
    '/search',
    '/sources',
    '/timeline',
  ])
})

test('Vercel resolves every direct view to the static shell without stripping its extension', () => {
  const config = json('vercel.json')
  assert.notEqual(config.cleanUrls, true)
  assert.ok(config.rewrites.every(({ destination }) => destination === '/index.html'))
  assert.match(readFileSync(config.outputDirectory + '/index.html', 'utf8'), /src="\/app.js"/)
})
