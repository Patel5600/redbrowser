import { recordTitle, recordDay } from './indexing.js'
export const metrics = ['IFEval', 'BBH', 'MATH L5', 'GPQA', 'MUSR', 'MMLU-Pro']
const esc = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';')
const compact = (n) => n.toLocaleString('en', { notation: 'compact', maximumFractionDigits: 1 })
const score = (n) => n.toFixed(2)
const ink = ['#e82e22', '#202126', '#ff8975', '#737986', '#bec4cc', '#a11613', '#f7be75', '#737467']
const idLink = (r) =>
  '/' +
  (['health', 'robotics'].includes(r.key) ? r.key : 'ai') +
  '?set=' +
  r.key +
  '&amp;id=' +
  encodeURIComponent(r.id)
export function groups(rows, get) {
  const counts = new Map()
  for (const r of rows) {
    const key = get(r)
    if (key != null) counts.set(key, (counts.get(key) || 0) + 1)
  }
  return [...counts].sort((a, b) => b[1] - a[1])
}
function panel(title, unit, html) {
  return (
    '<section class="plot"><div class="plothead"><h3>' +
    title +
    '</h3><span>' +
    unit +
    '</span></div>' +
    html +
    '</section>'
  )
}
function bars(pairs, fmt = compact) {
  const high = Math.max(...pairs.map((p) => p[1]), 1)
  return (
    '<div class="bars">' +
    pairs
      .slice(0, 6)
      .map(([label, n, link]) => {
        const tag = link ? 'a' : 'div'
        return (
          '<' +
          tag +
          (link ? ' href="' + link + '"' : '') +
          ' class="hbar" title="' +
          esc(label) +
          ' · ' +
          n +
          '"><span>' +
          esc(label) +
          '</span><div><b style="width:' +
          (100 * n) / high +
          '%"></b></div><strong>' +
          fmt(n) +
          '</strong></' +
          tag +
          '>'
        )
      })
      .join('') +
    '</div>'
  )
}
function ring(pairs) {
  const total = pairs.reduce((sum, p) => sum + p[1], 0)
  const parts = pairs.slice(0, 6)
  if (pairs.length > 6) parts.push(['Other groups', pairs.slice(6).reduce((sum, p) => sum + p[1], 0)])
  let offset = 0
  const segments = parts.map(([name, n], i) => {
    const len = (100 * n) / total
    const arc =
      '<circle r="45" cx="56" cy="56" pathLength="100" fill="none" stroke="' +
      ink[i] +
      '" stroke-width="14" stroke-dasharray="' +
      Math.max(len * 0.94, len - 0.45) +
      ' 100" stroke-dashoffset="' +
      -offset +
      '"><title>' +
      esc(name) +
      ' · ' +
      n +
      '</title></circle>'
    offset += len
    return arc
  })
  const items = parts.map(
    ([name, n], i) =>
      '<div><i style="background:' +
      ink[i] +
      '"></i><span>' +
      esc(name) +
      '</span><b>' +
      n +
      '</b></div>',
  )
  return (
    '<div class="ring"><div><svg viewBox="0 0 112 112" aria-hidden="true"><g transform="rotate(-90 56 56)">' +
    segments.join('') +
    '</g></svg><strong>' +
    total +
    '</strong></div><div class="key">' +
    items.join('') +
    '</div></div>'
  )
}
function points(rows, axisX, axisY, xlab, ylab, formatX, formatY) {
  const points = rows.filter(
    (r) => Number.isFinite(axisX(r)) && Number.isFinite(axisY(r)) && axisX(r) >= 0 && axisY(r) >= 0,
  )
  if (!points.length) return '<p class="note">No numeric pairs in this selection.</p>'
  const maxX = Math.max(...points.map(axisX), 1),
    maxY = Math.max(...points.map(axisY), 1)
  const xs = (n) => 50 + (374 * Math.log1p(n)) / Math.log1p(maxX)
  const ys = (n) => 174 - (154 * n) / maxY
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => {
    const x = 50 + 374 * f,
      y = ys(f * maxY)
    return (
      '<path d="M50 ' +
      y +
      'H424M' +
      x +
      ' 20V174" stroke="#e4e5e9" stroke-dasharray="3 3"/><text x="43" y="' +
      (y + 4) +
      '" text-anchor="end">' +
      formatY(f * maxY) +
      '</text><text x="' +
      x +
      '" y="193" text-anchor="middle">' +
      formatX(Math.expm1(Math.log1p(maxX) * f)) +
      '</text>'
    )
  })
  const marks = points.map((r) => {
    const x = axisX(r),
      y = axisY(r)
    const label = esc(recordTitle(r)) + ' · ' + xlab + ' ' + x + ' / ' + ylab + ' ' + y
    return (
      '<a href="' +
      idLink(r) +
      '" aria-label="' +
      label +
      '" tabindex="-1" data-value="' +
      label +
      '"><circle cx="' +
      xs(x) +
      '" cy="' +
      ys(y) +
      '" r="4"><title>' +
      label +
      '</title></circle></a>'
    )
  })
  return (
    '<div class="scatter"><svg viewBox="0 0 456 207" role="img" aria-label="' +
    ylab +
    ' by ' +
    xlab +
    '">' +
    ticks.join('') +
    marks.join('') +
    '</svg><span class="readout">' +
    xlab +
    ' (log 1+x) · ' +
    ylab +
    '</span></div>'
  )
}
function shares(rows, prop) {
  return groups(rows, (r) => r[prop]).map(([name, n]) => [name, n])
}
function histogram(sets) {
  const max = Math.max(...sets.map((p) => p[1]), 1)
  return (
    '<div class="hist">' +
    sets
      .map(
        ([k, n]) =>
          '<div><strong>' +
          n +
          '</strong><b style="height:' +
          (n * 70) / max +
          '%"></b><span>' +
          esc(k) +
          '</span></div>',
      )
      .join('') +
    '</div>'
  )
}
export function charts(k, rows, metric = -1) {
  if (!rows.length) return ''
  let left, right
  if (k === 'bench') {
    const get = (r) => (metric === -1 ? r.avg : r.scores[metric])
    const name = metrics[metric] || 'Average'
    const order = [...rows].sort((a, b) => get(b) - get(a))
    left = panel(
      name + ' ranking',
      'Normalized',
      bars(
        order.map((r) => [r.name, get(r), idLink(r)]),
        score,
      ),
    )
    right = panel(
      'Scale vs. score',
      rows.filter((r) => r.params > 0).length + ' models',
      points(rows, (r) => r.params, get, 'Parameters (B)', name, compact, score),
    )
  } else if (k === 'hub') {
    left = panel(
      'Most downloaded',
      '30 days',
      bars(
        [...rows].sort((a, b) => b.downloads - a.downloads).map((r) => [r.name, r.downloads, idLink(r)]),
      ),
    )
    right = panel('Model tasks', 'Repositories', ring(shares(rows, 'tag')))
  } else if (k === 'api') {
    const price = (n) => '$' + Number(n.toPrecision(3))
    left = panel(
      'Token pricing',
      'USD / 1M',
      points(
        rows,
        (r) => r.input,
        (r) => r.output,
        'Input',
        'Output',
        price,
        price,
      ),
    )
    right = panel(
      'Context windows',
      'Models',
      histogram(
        [
          [0, 32000, '<32k'],
          [32000, 128000, '32k+'],
          [128000, 256000, '128k+'],
          [256000, 1e6, '256k+'],
          [1e6, Infinity, '1M+'],
        ].map(([a, b, name]) => [
          name,
          rows.filter((r) => r.context != null && r.context >= a && r.context < b).length,
        ]),
      ),
    )
  } else if (k === 'health') {
    left = panel('Recruitment status', 'Studies', ring(shares(rows, 'group')))
    right = panel(
      'Enrollment size',
      'Actual + estimated',
      histogram(
        [
          [0, 10, '<10'],
          [10, 50, '10–49'],
          [50, 100, '50–99'],
          [100, 500, '100–499'],
          [500, Infinity, '500+'],
        ].map(([a, b, name]) => [
          name,
          rows.filter(
            (r) => r.enrollment?.count != null && r.enrollment.count >= a && r.enrollment.count < b,
          ).length,
        ]),
      ),
    )
  } else if (k === 'robotics') {
    left = panel('Primary subject', 'Papers', ring(shares(rows, 'group')))
    right = panel(
      'Team size',
      'Authors per paper',
      histogram(
        [1, 2, 3, 4, 5, 6, 7, 8].map((n) => [
          n === 8 ? '8+' : n,
          rows.filter((r) => (n === 8 ? r.authors.length >= n : r.authors.length === n)).length,
        ]),
      ),
    )
  } else if (k === 'history') {
    const pairs = groups(rows, (r) => recordDay(r).slice(0, 4)).sort(([a], [b]) => a.localeCompare(b))
    left = panel(
      'Milestones',
      'Selected years',
      histogram(pairs.map(([year, n]) => ['’' + year.slice(2), n])),
    )
    right = panel('Organizations', 'Events', bars(shares(rows, 'organization')))
  } else return ''
  return '<div class="plots">' + left + right + '</div>'
}
export function radar(rows) {
  const point = (i, r) => [170 + Math.sin((i * Math.PI) / 3) * r, 128 - Math.cos((i * Math.PI) / 3) * r]
  const polygon = (scores) => scores.map((n, i) => point(i, Math.max(0, n)).join(',')).join(' ')
  const rings = [20, 40, 60, 80, 100].map(
    (n) => '<polygon fill="none" stroke="#dddfe4" points="' + polygon(metrics.map(() => n)) + '"/>',
  )
  const axes = metrics.map((name, i) => {
    const [x, y] = point(i, 125)
    return (
      '<path d="M170 128L' +
      point(i, 100).join(' ') +
      '" stroke="#dddfe4"/><text x="' +
      x +
      '" y="' +
      (i === 0 ? 13 : i === 3 ? 251 : y + 3) +
      '" text-anchor="middle">' +
      name +
      '</text>'
    )
  })
  const shapes = rows.map(
    (r, i) =>
      '<polygon fill="' +
      ink[i] +
      '" fill-opacity=".12" points="' +
      polygon(r.scores) +
      '" stroke="' +
      ink[i] +
      '" stroke-width="2"/>',
  )
  return (
    '<div class="radar"><svg aria-label="Six benchmark axes, zero to 100" role="img" viewBox="0 0 340 266">' +
    rings.join('') +
    axes.join('') +
    shapes.join('') +
    '</svg><div>' +
    rows.map((r, i) => '<p><i style="background:' + ink[i] + '"></i>' + esc(r.name) + '</p>').join('') +
    '</div></div>'
  )
}
export function profile(rows, selected) {
  const kind = selected[0].key
  if (kind === 'bench') return radar(selected)
  // Compare a record in context. Each bar uses the maximum of its own unit.
  const stats = {
    hub: [
      ['Downloads · 30 days', (r) => r.downloads],
      ['Likes', (r) => r.likes],
    ],
    api: [
      ['USD / 1M input', (r) => r.input],
      ['USD / 1M output', (r) => r.output],
      ['Context tokens', (r) => r.context],
    ],
    health: [
      ['Enrollment', (r) => r.enrollment?.count],
      ['Countries listed', (r) => r.countries.length],
    ],
    robotics: [['Authors', (r) => r.authors.length]],
  }[kind]
  if (!stats) return ''
  const parts = stats
    .map(([label, value]) => {
      const amount = selected.map(value)
      const sample = rows.map(value).filter(Number.isFinite)
      const max = Math.max(0, ...sample, ...amount.filter(Number.isFinite))
      if (!max) return ''
      return (
        '<div class="measure"><div class="plothead"><h3>' +
        label +
        '</h3><span>Max ' +
        compact(max) +
        '</span></div>' +
        amount
          .map(
            (n, i) =>
              '<div class="scale" title="' +
              esc(recordTitle(selected[i])) +
              '"><div><b style="width:' +
              (100 * (n || 0)) / max +
              '%;background:' +
              ink[i] +
              '"></b></div><strong>' +
              (Number.isFinite(n) ? n.toLocaleString('en-US', { maximumFractionDigits: 9 }) : '—') +
              '</strong></div>',
          )
          .join('') +
        '</div>'
      )
    })
    .join('')
  if (!parts) return ''
  const legend =
    selected.length > 1
      ? '<div class="key">' +
        selected
          .map(
            (r, i) => '<div><i style="background:' + ink[i] + '"></i>' + esc(recordTitle(r)) + '</div>',
          )
          .join('') +
        '</div>'
      : ''
  return (
    '<section class="profile"><div class="kicker">Relative to catalog maximum</div>' +
    legend +
    '<div class="gauges">' +
    parts +
    '</div></section>'
  )
}

export function breakdown(rows, labels) {
  const entries = groups(rows, (r) => r.key)
  if (entries.length < 2) return ''
  const segments = entries.map(
    ([key, n], i) =>
      '<button data-scope="' +
      key +
      '" aria-label="' +
      esc(labels[key][0]) +
      ' · ' +
      n +
      '" style="width:' +
      (100 * n) / rows.length +
      '%;background:' +
      ink[i] +
      '"></button>',
  )
  const legend = entries.map(
    ([key, n], i) =>
      '<button data-scope="' +
      key +
      '"><i style="background:' +
      ink[i] +
      '"></i>' +
      esc(labels[key][0]) +
      ' <b>' +
      n +
      '</b></button>',
  )
  return (
    '<div class="breakdown"><div aria-hidden="true">' +
    segments.join('').replaceAll('<button ', '<button tabindex="-1" ') +
    '</div>' +
    legend.join('') +
    '</div>'
  )
}
