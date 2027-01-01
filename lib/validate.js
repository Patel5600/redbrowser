import { suites } from '../public/insights.js'
const feeds = ['hub', 'api', 'eci', 'runs']
const day = /^\d{4}-\d{2}-\d{2}$/
const finite = (n) => Number.isFinite(n) && n >= 0
const label = (v) => typeof v === 'string' && v.trim() && v.length < 400 && !/[\u0000-\u001f<>]/.test(v)
function check(pass, msg) {
  if (!pass) throw Error(msg)
}
export function validate(bundle, prior, now = Date.now()) {
  check(bundle.version === 1, 'Unsupported data')
  check(
    typeof bundle.at === 'string' &&
      Date.parse(bundle.at) <= now + 300000 &&
      new Date(bundle.at).toISOString() === bundle.at &&
      (!prior || bundle.at >= prior.at),
    'Invalid refresh time',
  )
  const checkRows = (key, min, max, valid) => {
    const rows = bundle[key]
    check(Array.isArray(rows) && rows.length >= min && rows.length <= max, 'Size out of range ' + key)
    if (prior) {
      const ids = new Set(rows.map((r) => r.id))
      const matched = prior[key].filter((r) => ids.has(r.id))
      check(matched.length >= prior[key].length * 0.8, 'Excessive churn ' + key)
    }
    check(new Set(rows.map((r) => r.id)).size === rows.length, 'Duplicates ' + key)
    for (const r of rows) {
      check(
        label(r.name) &&
          label(r.org) &&
          label(r.id) &&
          !r.id.split('/').some((x) => x === '.' || x === '..') &&
          typeof r.tag === 'string' &&
          r.tag.trim() &&
          r.tag.length <= 220 &&
          !/[\u0000-\u001f<]/.test(r.tag),
        'Unexpected text ' + key + ' ' + r.id,
      )
      check(
        (key === 'runs' && r.day === '') ||
          (day.test(r.day) &&
            Date.parse(r.day) <= Date.parse(bundle.at) + 86400000 &&
            new Date(r.day).toISOString().slice(0, 10) === r.day),
        'Invalid date ' + r.id,
      )
      check(valid(r), 'Invalid measurements ' + key + ' ' + r.id)
    }
  }
  checkRows(
    'hub',
    4700,
    5000,
    (r) =>
      Number.isSafeInteger(r.downloads) &&
      finite(r.downloads) &&
      (r.likes === null || finite(r.likes)) &&
      label(r.license),
  )
  checkRows(
    'api',
    200,
    3000,
    (r) =>
      [r.input, r.output, r.context].every((n) => n === null || finite(n)) &&
      Array.isArray(r.features) &&
      r.features.every(label),
  )
  checkRows(
    'eci',
    170,
    2000,
    (r) =>
      finite(r.avg) &&
      r.avg < 1000 &&
      (r.low === null || (Number.isFinite(r.low) && r.low <= r.avg)) &&
      (r.high === null || (Number.isFinite(r.high) && r.high >= r.avg)),
  )
  checkRows(
    'runs',
    900,
    10000,
    (r) =>
      finite(r.score) && r.score <= 100 && (r.model === '' || label(r.model)) && suites.includes(r.tag),
  )
  check(new Set(bundle.runs.map((r) => r.tag)).size === 10, 'Missing benchmark suite')
  check(
    bundle.api.filter((r) => finite(r.input) && finite(r.output)).length >= bundle.api.length * 0.75,
    'Missing API prices',
  )
  check(
    Array.isArray(bundle.days) &&
      bundle.days.length > 0 &&
      bundle.days.length <= 31 &&
      bundle.days.every(
        (d, i) =>
          day.test(d.date) &&
          Date.parse(d.date) <= Date.parse(bundle.at) &&
          new Date(d.date).toISOString().slice(0, 10) === d.date &&
          (!i || d.date > bundle.days[i - 1].date) &&
          feeds.every((k) => Number.isSafeInteger(d[k]) && finite(d[k])),
      ),
    'Invalid history',
  )
  const current = bundle.days.at(-1)
  check(
    current.date === bundle.at.slice(0, 10) && feeds.every((k) => current[k] === bundle[k].length),
    'Incorrect daily totals',
  )
  check(
    bundle.changes && typeof bundle.changes === 'object' && !Array.isArray(bundle.changes),
    'Invalid changes',
  )
  for (const [key, change] of Object.entries(bundle.changes)) {
    check(
      feeds.includes(key) &&
        Number.isSafeInteger(change.added) &&
        finite(change.added) &&
        change.added <= bundle[key].length,
      'Invalid additions',
    )
    const sample = change.sample
    check(
      Array.isArray(sample) &&
        sample.length === Math.min(change.added, 6) &&
        new Set(sample).size === sample.length &&
        sample.every((id) => bundle[key].some((r) => r.id === id)),
      'Unexpected change sample',
    )
  }
  check(Buffer.byteLength(JSON.stringify(bundle)) < 3200000, 'Bundle too large')
  return bundle
}
