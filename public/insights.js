export const suites = [
  'GPQA Diamond',
  'OTIS Mock AIME',
  'SimpleQA Verified',
  'FrontierMath 1–3 v2',
  'FrontierMath 4 v2',
  'Chess puzzles',
  'Mystery Game',
  'MirrorCode',
  'SWE-bench Verified',
  'MATH Level 5',
]
export const archive = ['IFEval', 'BBH', 'MATH L5', 'GPQA', 'MUSR', 'MMLU-Pro']
export const keys = ['eci', 'hub', 'api', 'runs', 'bench', 'history']
export const names = {
  eci: 'Capabilities',
  hub: 'Hugging Face',
  api: 'OpenRouter',
  runs: 'Benchmark runs',
  bench: 'Open LLM v2',
  history: 'Milestones',
}
export function index(pack, bench, history) {
  const data = {
    bench: bench.rows,
    history: history.map((r) => ({
      ...r,
      id: String(r.id),
      name: r.entity + ' · ' + r.event,
      org: r.organization,
      day: r.date,
      tag: r.scope,
    })),
  }
  for (const key of keys) data[key] = (data[key] || pack[key]).map((r) => ({ ...r, key }))
  const scores = new Map()
  for (const r of data.runs) {
    if (!r.model) continue
    if (!scores.has(r.model)) scores.set(r.model, {})
    const set = scores.get(r.model)
    set[r.tag] = Math.max(set[r.tag] ?? 0, r.score)
  }
  for (const r of data.eci) r.tests = scores.get(r.id) || {}
  for (const r of data.eci) {
    r.gpqa = r.tests[suites[0]]
    r.aime = r.tests[suites[1]]
  }
  for (const r of data.bench)
    r.scores.forEach((v, i) => {
      r['test' + i] = v
    })
  data.eci.sort((a, b) => b.avg - a.avg)
  return data
}
export function distribution(rows, key) {
  const groups = new Map()
  for (const r of rows) groups.set(r[key], (groups.get(r[key]) || 0) + 1)
  return [...groups].sort((a, b) => b[1] - a[1])
}
export function monthly(rows, latest, highest = false) {
  const start = new Date(latest)
  start.setUTCDate(1)
  start.setUTCMonth(start.getUTCMonth() - 17)
  const months = Array.from({ length: 18 }, (_, i) =>
    new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + i, 1)).toISOString().slice(0, 7),
  )
  const values = months.map((month) =>
    highest
      ? Math.max(0, ...rows.filter((x) => x.day.slice(0, 7) <= month).map((x) => x.avg))
      : rows.filter((x) => x.day?.startsWith(month)).length,
  )
  return { months, values }
}
export function peaks(rows, org, from, end) {
  const ordered = rows
    .filter((x) => x.org === org && x.day && x.day <= end)
    .sort((a, b) => a.day.localeCompare(b.day) || b.avg - a.avg)
  const result = []
  let best
  for (const r of ordered) {
    if (best && best.avg >= r.avg) continue
    best = r
    if (r.day < from) result[0] = { ...r, when: from }
    else result.push({ ...r, when: r.day })
  }
  return result
}
export function ordered(rows, column, ascending = false) {
  return [...rows].sort((a, b) => {
    const x = a[column],
      y = b[column]
    if (x == null || y == null) return (x == null) - (y == null)
    return (ascending ? 1 : -1) * (typeof x === 'number' ? x - y : x.localeCompare(y))
  })
}
// A device-local preference model. Each explicit reward updates a beta posterior
// per source, author and task. A small uncertainty bonus avoids a fixed shortlist.
const features = (r) => ['source:' + r.key, 'publisher:' + r.org, 'task:' + r.tag]
export const ref = (r) => r.key + ':' + r.id
export function feedback(votes, r, value) {
  const keep = votes.filter((x) => x.id !== ref(r))
  return value === 0
    ? keep
    : [{ id: ref(r), name: r.name, features: features(r), value }, ...keep].slice(0, 500)
}
export function recommend(rows, votes) {
  const stats = new Map()
  for (const vote of votes)
    for (const feature of vote.features) {
      const pair = stats.get(feature) || [1, 1]
      pair[vote.value === 1 ? 0 : 1]++
      stats.set(feature, pair)
    }
  const seen = new Set(votes.map((v) => v.id))
  return rows
    .filter((r) => !seen.has(ref(r)))
    .map((r, i) => {
      let total = 0,
        reason = '',
        best = 0
      features(r).forEach((f, j) => {
        const [yes, no] = stats.get(f) || [1, 1]
        const signal = (yes / (yes + no) - 0.5) * [0.5, 1.4, 1][j]
        total += signal + 0.04 / Math.sqrt(yes + no)
        if (signal > best) {
          reason = j === 0 ? names[r.key] : f.split(':').slice(1).join(':')
          best = signal
        }
      })
      return { r, reason, total: total + 0.03 / (1 + i / 20) }
    })
    .sort((a, b) => b.total - a.total)
}
