import { h, fmt, compact, icon, date, shortName, target, dot, palette } from './ui.js'
import { suites, peaks, monthly, distribution, archive } from './insights.js'
const svg = (w, H, content, name, cls = '') =>
  '<svg class="' +
  cls +
  '" viewBox="0 0 ' +
  w +
  ' ' +
  H +
  '" role="img" aria-label="' +
  h(name) +
  '">' +
  content +
  '</svg>'
const line = (x, y, x1, y1, cls = 'gridline') =>
  '<line class="' + cls + '" x1="' + x + '" y1="' + y + '" x2="' + x1 + '" y2="' + y1 + '"/>'
const txt = (x, y, t, a = 'middle') =>
  '<text x="' + x + '" y="' + y + '" text-anchor="' + a + '">' + h(t) + '</text>'
const fill = (id, color, alpha) =>
  '<defs><linearGradient id="' +
  id +
  '" x2="0" y2="1"><stop stop-color="' +
  color +
  '" stop-opacity="' +
  alpha +
  '"/><stop offset="1" stop-color="' +
  color +
  '" stop-opacity=".01"/></linearGradient></defs>'
const point = (x, y, r, col, title) =>
  '<circle cx="' +
  x +
  '" cy="' +
  y +
  '" r="' +
  r +
  '" fill="' +
  col +
  '"><title>' +
  h(title) +
  '</title></circle>'
const coords = (points) => points.map(([x, y]) => [+x.toFixed(2), +y.toFixed(2)].join(',')).join(' ')
export function spark(rows, at, i) {
  const { values, months } = monthly(rows, at, i === 3)
  const lo = Math.min(...values),
    hi = Math.max(...values)
  const points = values.map((v, j) => [j * 6 + 1, 34 - (29 * (v - lo)) / (hi - lo || 1)])
  const id = 'spark' + i,
    col = palette[i]
  const label =
    (i === 3
      ? 'Best ECI through each month'
      : ['Repositories by creation month', 'Listings by creation month', 'Runs by model release month'][
          i
        ]) +
    ' · ' +
    months[0] +
    ' – ' +
    months.at(-1)
  let content =
    fill(id, col, 0.34) +
    '<path fill="url(#' +
    id +
    ')" d="M1 40 L' +
    coords(points) +
    ' L103 40Z"/><polyline fill="none" stroke="' +
    col +
    '" points="' +
    coords(points) +
    '" stroke-width="1.8" stroke-linejoin="round"/>'
  if (i === 2)
    content = points
      .map(
        ([x, y], k) =>
          '<rect x="' +
          x +
          '" y="' +
          y +
          '" width="3.8" height="' +
          (39 - y) +
          '" rx="1" fill="' +
          col +
          '" opacity="' +
          (0.45 + (0.55 * k) / 17) +
          '"/>',
      )
      .join('')
  return '<span class="spark" title="' + label + '">' + svg(106, 40, content, label) + '</span>'
}
export const labs = ['OpenAI', 'Anthropic', 'Google DeepMind', 'Alibaba']
export function frontier(data, at, years, hidden = [], small = false) {
  const last = new Date(at),
    end = last.toISOString().slice(0, 10)
  last.setUTCFullYear(last.getUTCFullYear() - years)
  const from = last.toISOString().slice(0, 10)
  const pad = small ? 35 : 43,
    right = small ? 368 : 668,
    top = 14,
    bottom = small ? 185 : 202
  const x = (d) =>
    pad + ((Date.parse(d) - Date.parse(from)) / (Date.parse(end) - Date.parse(from))) * (right - pad)
  const series = labs.map((org) => peaks(data, org, from, end))
  const scores = series.flat().map((r) => r.avg)
  const lo = Math.floor(Math.min(...scores) / 10) * 10,
    hi = Math.ceil(Math.max(...scores) / 10) * 10
  const y = (n) => bottom - ((n - lo) / (hi - lo || 1)) * (bottom - top)
  let content = ''
  for (let i = 0; i <= 4; i++) {
    const n = lo + (i * (hi - lo)) / 4
    content += line(pad, y(n), right, y(n)) + txt(pad - 8, y(n) + 4, Number(n.toFixed(1)), 'end')
  }
  const ticks = small ? 3 : 6
  for (let i = 0; i <= ticks; i++) {
    const t = Date.parse(from) + ((Date.parse(end) - Date.parse(from)) * i) / ticks
    const month = new Date(t).toLocaleDateString('en-US', {
      month: 'short',
      year: '2-digit',
      timeZone: 'UTC',
    })
    content += txt(x(tToISO(t)), bottom + 26, month, i === ticks ? 'end' : i === 0 ? 'start' : 'middle')
  }
  function tToISO(t) {
    return new Date(t).toISOString().slice(0, 10)
  }
  const tags = []
  series.forEach((rows, i) => {
    if (!rows.length || hidden.includes(labs[i])) return
    const col = palette[i],
      id = 'line' + i
    const points = rows.map((r) => [x(r.when), y(r.avg)])
    const trail = coords(points)
    content +=
      fill(id, col, 0.15) +
      '<path d="M' +
      points[0][0] +
      ' ' +
      bottom +
      ' L' +
      trail +
      ' L' +
      points.at(-1)[0] +
      ' ' +
      bottom +
      'Z" fill="url(#' +
      id +
      ')"/><polyline class="path" stroke="' +
      col +
      '" points="' +
      trail +
      '" />'
    points.forEach(([px, py], j) => {
      const r = rows[j],
        label = r.name + ' · ' + fmt(r.avg, 2) + ' ECI · ' + date(r.day)
      const last = j === rows.length - 1
      tags.push(
        '<a href="' +
          target(r) +
          '" data-tip="' +
          h(label) +
          '" tabindex="-1" aria-label="' +
          h(label) +
          '">' +
          (last ? point(px, py, 8, col + '36', label) : '') +
          point(px, py, last ? 4.5 : 3.1, col, label) +
          point(px, py, 9, 'transparent', label) +
          '</a>',
      )
    })
  })
  const plot = svg(
    right + 12,
    bottom + 38,
    content + tags.join(''),
    'Successive best ECI scores by release date',
    'trend',
  )
  const legend = labs
    .map(
      (n, i) =>
        '<button class="series" data-lab="' +
        i +
        '" aria-pressed="' +
        !hidden.includes(n) +
        '">' +
        dot(i) +
        shortName(n) +
        '</button>',
    )
    .join('')
  const options = [1, 2, 4]
    .map(
      (n) => '<button data-range="' + n + '" aria-pressed="' + (years === n) + '">' + n + 'Y</button>',
    )
    .join('')
  return (
    '<div class="panel performance"><div class="row"><h2>Capability frontier <button class="hint" data-help="frontier" aria-label="About the frontier">' +
    icon('info', 15) +
    '</button></h2><div class="segment">' +
    options +
    '</div></div><div class="legends">' +
    legend +
    '</div><div class="plot">' +
    plot +
    '</div></div>'
  )
}
export const radarSuites = [suites[0], suites[1], suites[2], suites[5], suites[6], suites[4]]
export function radar(rows, preview = false) {
  const classic = rows[0]?.key === 'bench'
  const metrics = classic ? archive : radarSuites
  const labels = classic ? archive : ['GPQA', 'AIME', 'SimpleQA', 'Chess', 'Mystery', 'FM T4']
  const pointAt = (i, r) => [
    180 + Math.sin((i * Math.PI) / 3) * r,
    117 - Math.cos((i * Math.PI) / 3) * r,
  ]
  const poly = (seq) => coords(seq.map((n, i) => pointAt(i, n)))
  let content = [20, 40, 60, 80, 100]
    .map((n) => '<polygon class="web" points="' + poly(metrics.map(() => n * 0.88)) + '"/>')
    .join('')
  content += labels
    .map((name, i) => {
      const [a, b] = pointAt(i, 88),
        [x, y] = pointAt(i, 104)
      return (
        line(180, 117, a, b, 'axis') +
        txt(x, y + 4, name, i === 0 || i === 3 ? 'middle' : i < 3 ? 'start' : 'end')
      )
    })
    .join('')
  rows.forEach((r, i) => {
    const values = classic ? r.scores : metrics.map((m) => r.tests?.[m])
    const col = palette[i]
    if (values.every(Number.isFinite))
      content +=
        '<polygon points="' +
        poly(values.map((v) => v * 0.88)) +
        '" fill="' +
        col +
        '" fill-opacity=".16" stroke="' +
        col +
        '" stroke-width="2.2"/>'
    values.forEach((v, j) => {
      if (!Number.isFinite(v)) return
      const [x, y] = pointAt(j, v * 0.88)
      content +=
        '<g data-tip="' +
        h(r.name + ' · ' + metrics[j] + ' · ' + fmt(v, 2)) +
        '">' +
        point(x, y, 3.6, col, fmt(v, 2)) +
        point(x, y, 9, 'transparent', fmt(v, 2)) +
        '</g>'
    })
  })
  return (
    '<div class="panel radar"><div class="row"><h2>Benchmark radar <button class="hint" data-help="radar" aria-label="About the radar">' +
    icon('info', 15) +
    '</button></h2>' +
    (preview
      ? '<a class="action" aria-label="Compare these models" href="/compare?set=eci&ids=' +
        encodeURIComponent(JSON.stringify(rows.map((r) => r.id))) +
        '">' +
        icon('external') +
        '</a>'
      : '') +
    '</div><div class="plot">' +
    svg(360, 235, content, 'Six benchmark comparison') +
    '</div><div class="legends">' +
    rows.map((r, i) => '<a href="' + target(r) + '">' + dot(i) + h(r.name) + '</a>').join('') +
    '</div></div>'
  )
}
export function bars(title, items, unit = '') {
  const mx = Math.max(...items.map((x) => x[1]), 0.001)
  return (
    '<div class="panel"><div class="row"><h2>' +
    h(title) +
    '</h2><small>' +
    h(unit) +
    '</small></div><div class="bars">' +
    items
      .slice(0, 6)
      .map(([label, n, r], i) => {
        const tag = r ? 'a' : 'div'
        return (
          '<' +
          tag +
          (r ? ' href="' + target(r) + '"' : '') +
          ' class="bar" title="' +
          h(label) +
          ' · ' +
          h(n ?? 'Unavailable') +
          '"><span>' +
          h(label) +
          '</span><div><b style="--pct:' +
          (100 * (n ?? 0)) / mx +
          '%;--color:' +
          palette[0] +
          '"></b></div><strong>' +
          compact(n) +
          '</strong></' +
          tag +
          '>'
        )
      })
      .join('') +
    '</div></div>'
  )
}
export function ring(title, rows, key) {
  const groups = distribution(rows, key)
  const items = groups.slice(0, 5)
  if (groups.length > 5)
    items.push(['All others', groups.slice(5).reduce((sum, item) => sum + item[1], 0)])
  let a = 0
  const arcs = items.map(([name, n], i) => {
    const len = (100 * n) / rows.length
    const el =
      '<circle cx="64" cy="64" r="53" fill="none" stroke="' +
      palette[i] +
      '" stroke-width="14" pathLength="100" stroke-dasharray="' +
      Math.max(len - 0.35, len * 0.85) +
      ' 100" stroke-dashoffset="' +
      -a +
      '"><title>' +
      h(name) +
      ' · ' +
      n +
      '</title></circle>'
    a += len
    return el
  })
  return (
    '<div class="panel"><h2>' +
    h(title) +
    '</h2><div class="ring"><div>' +
    svg(128, 128, '<g transform="rotate(-90 64 64)">' + arcs.join('') + '</g>', title) +
    '<strong>' +
    compact(rows.length) +
    '</strong></div><div>' +
    items
      .map(
        ([l, n], i) =>
          '<div>' + dot(i) + '<span title="' + h(l) + '">' + h(l) + '</span><b>' + n + '</b></div>',
      )
      .join('') +
    '</div></div></div>'
  )
}
export function scatter(rows, type) {
  const price = type === 'api',
    ax = price ? 'input' : 'params',
    ay = price ? 'output' : 'avg'
  const pairs = rows.filter((r) => Number.isFinite(r[ax]) && Number.isFinite(r[ay]))
  if (!pairs.length) return '<div class="panel">No numeric pairs</div>'
  const mx = Math.log1p(Math.max(...pairs.map((r) => r[ax]), 1))
  const transform = (v) => (price ? Math.log1p(v) : v)
  const my = transform(Math.max(...pairs.map((r) => r[ay]), 1))
  let content = ''
  for (let i = 0; i <= 4; i++) {
    const f = i / 4,
      y = 180 - 160 * f,
      x = 48 + 410 * f
    content +=
      line(48, y, 458, y) +
      txt(40, y + 4, compact(price ? Math.expm1(my * f) : my * f), 'end') +
      txt(x, 201, compact(Math.expm1(mx * f)))
  }
  content += pairs
    .map((r) => {
      const tip = h(r.name + ' · ' + r[ax] + ' / ' + r[ay])
      return (
        '<a data-tip="' +
        tip +
        '" tabindex="-1" href="' +
        target(r) +
        '">' +
        point(
          48 + (410 * Math.log1p(r[ax])) / mx,
          180 - (160 * transform(r[ay])) / my,
          4.2,
          '#ff5b4da1',
          tip,
        ) +
        '</a>'
      )
    })
    .join('')
  return (
    '<div class="panel"><h2>' +
    (price ? 'Input vs. output price' : 'Parameters vs. score') +
    '</h2>' +
    svg(490, 210, content, 'Scatterplot', 'scatter') +
    '<small>' +
    (price
      ? 'USD per 1M tokens · log(1+x) axes'
      : 'Billions of parameters · log(1+x) horizontal scale') +
    '</small></div>'
  )
}
