// Build a compact numerical snapshot from one specific leaderboard revision.
import { writeFile } from 'node:fs/promises'
const revision = '9c09a7cae43334062a82cb164f2ef255013dafa2'
const base =
  'https://datasets-server.huggingface.co/filter?dataset=open-llm-leaderboard%2Fcontents&config=default&split=train&where=%22Official%20Providers%22%3Dtrue&length=100&offset='
const rows = []
const ids = new Set()
for (let offset = 0; offset < 470; offset += 100) {
  let res
  for (const suffix of [String(offset), String(offset) + '&format=json']) {
    try {
      res = await fetch(base + suffix, { signal: AbortSignal.timeout(16000) })
      console.log(offset, res.status, res.headers.get('x-revision'))
      if (res.ok) break
    } catch (e) {
      console.warn(e.message)
    }
  }
  if (!res?.ok || res.headers.get('x-revision') !== revision)
    throw Error('Review the dataset revision before replacing scores')
  const batch = await res.json()
  if (batch.num_rows_total !== 470 || batch.rows.length !== Math.min(100, 470 - offset))
    throw Error('Incomplete dataset')
  for (const { row: r } of batch.rows) {
    if (
      r.Flagged ||
      !r['Official Providers'] ||
      r['Weight type'] !== 'Original' ||
      r.Precision !== 'bfloat16'
    )
      continue
    const id = r.fullname
    const scores = ['IFEval', 'BBH', 'MATH Lvl 5', 'GPQA', 'MUSR', 'MMLU-PRO'].map((name) => r[name])
    const avg = Object.entries(r).find(([key]) => key.startsWith('Average'))?.[1]
    if (![...scores, avg, r['#Params (B)']].every(Number.isFinite)) continue
    if (!id.includes('/')) continue
    if (!/^[\w.-]+\/[\w.-]+$/.test(id) || ids.has(id)) throw Error('Unexpected identifier ' + id)
    ids.add(id)
    const round = (x) => Number(x.toFixed(3))
    const [org, name] = id.split('/')
    rows.push({
      id,
      org,
      name,
      tag: r.Architecture,
      day: r['Submission Date'],
      params: r['#Params (B)'] > 0 ? r['#Params (B)'] : null,
      avg: round(avg),
      scores: scores.map(round),
    })
  }
}
if (rows.length < 100) throw Error('Review coverage')
rows.sort((a, b) => b.avg - a.avg)
await writeFile('public/bench.json', JSON.stringify({ revision, at: '2025-03-20T12:17:27.000Z', rows }))
console.log(rows.length, rows[0])
