import {
  icon,
  brand,
  h,
  fmt,
  compact,
  nf,
  date,
  usd,
  path,
  target,
  choices,
  dot,
  palette,
} from './ui.js'
import { lookup, estimate, citation } from './indexing.js'
import {
  suites,
  archive,
  keys,
  names,
  index,
  ordered,
  distribution,
  ref,
  feedback,
  recommend,
} from './insights.js'
import { frontier, radar, radarSuites, bars, ring, scatter, spark, labs } from './charts.js'

const $ = (s) => document.querySelector(s)
const main = $('main'),
  modal = $('#modal')
const sections = [
  [
    ['', 'Overview', 'overview'],
    ['models', 'Model explorer', 'models'],
    ['benchmarks', 'Benchmarks', 'benchmarks'],
    ['compare', 'Compare', 'compare'],
    ['pricing', 'API pricing', 'pricing'],
  ],
  [
    ['releases', 'New releases', 'releases'],
    ['publishers', 'Publishers', 'publishers'],
    ['timeline', 'AI timeline', 'timeline'],
  ],
  [
    ['personal', 'For you', 'personal'],
    ['saved', 'Saved', 'saved'],
  ],
]
const titles = Object.fromEntries(sections.flat().map(([p, t]) => [p, t]))
Object.assign(titles, { '': 'AI overview', sources: 'Data sources', search: 'Search', ai: 'AI catalog' })
const compactChart = matchMedia('(max-width:600px)')
let pack,
  bench,
  historyRows,
  data,
  all = [],
  byId,
  section,
  params,
  rows = [],
  listKey,
  sort,
  asc,
  currentPage = 1,
  filter = '',
  search = '',
  metric = -1
let years = 2,
  hidden = [],
  sourceState = 'Checking',
  lastChecked = '',
  busy = false,
  noticeTimer,
  volumes = [1000000, 250000],
  show = 20
const read = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback
  } catch {
    return fallback
  }
}
const write = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    toast('Storage unavailable. Changes will last only in this tab.')
  }
}
let book = new Map(),
  votes = read('rb.preference.1', [])
try {
  const stored = read('redbrowser.saved.2', null)
  book = new Map(stored || read('rb1', []).map((id) => [id, null]))
} catch {}
if (
  !Array.isArray(votes) ||
  votes.some((v) => !v || !Array.isArray(v.features) || !v.features.every((f) => typeof f === 'string'))
)
  votes = []
const saved = () =>
  [...book]
    .reverse()
    .filter(([id]) => keys.includes(id.split(':')[0]))
    .map(([id, r]) => byId.get(id) || r)
    .filter((r) => r && keys.includes(r.key))
function toast(msg) {
  clearTimeout(noticeTimer)
  $('#toast').hidden = false
  $('#toast').textContent = msg
  noticeTimer = setTimeout(() => ($('#toast').hidden = true), 3100)
}
function showDialog(html) {
  modal.innerHTML =
    '<button class="icon dismiss" data-close aria-label="Close">' + icon('close') + '</button>' + html
  if (!modal.open) modal.showModal()
  modal.scrollTop = 0
}
const button = (action, label, glyph, cls = 'icon') =>
  '<button class="' +
  cls +
  '" ' +
  action +
  ' aria-label="' +
  h(label) +
  '" title="' +
  h(label) +
  '">' +
  icon(glyph) +
  '</button>'
const select = (id, label, list, value) =>
  '<select id="' + id + '" aria-label="' + label + '">' + choices(list, value) + '</select>'
const rowTitle = (r) => (r.key === 'runs' ? r.model || r.name : r.name)
const original = (r) =>
  r.key === 'history'
    ? r.source
    : r.key === 'eci'
      ? 'https://epoch.ai/eci'
      : r.key === 'runs'
        ? 'https://epoch.ai/benchmarks'
        : (r.key === 'api' ? 'https://openrouter.ai/' : 'https://huggingface.co/') +
          r.id.split('/').map(encodeURIComponent).join('/')
const nav = (p, n, i) =>
  '<a href="/' +
  p +
  '" class="' +
  (section === p ? 'active' : '') +
  '" ' +
  (section === p ? 'aria-current="page"' : '') +
  ' title="' +
  n +
  '">' +
  icon(i, 19) +
  '<span>' +
  n +
  '</span>' +
  (p === 'saved' ? '<b id="savedCount">' + saved().length + '</b>' : '') +
  '</a>'
const mark =
  '<a href="/" class="brand"><img alt="" width="33" height="33" src="/mark.svg"><strong>RedBrowser</strong></a>'
function rail() {
  $('#rail').innerHTML =
    mark +
    '<nav>' +
    sections
      .map(
        (items, i) =>
          '<div class="navlabel">' +
          ['Platform', 'Discover', 'Workspace'][i] +
          '</div>' +
          items.map((a) => nav(...a)).join(''),
      )
      .join('') +
    '</nav><div class="foot">' +
    nav('sources', 'Data sources', 'sources') +
    '<button data-collapse>' +
    icon('sidebar') +
    '<span>Collapse sidebar</span></button></div>'
}
function shell() {
  document.body.classList.toggle('light', read('rb.light', false))
  document.body.classList.toggle('mini', read('rb.mini', false))
  $('header').innerHTML =
    button('data-menu', 'Open navigation', 'menu', 'icon mobile') +
    mark +
    '<button class="find" aria-label="Search all AI data" data-find>' +
    icon('search', 19) +
    '<span>Search models, labs, benchmarks…</span><kbd>Ctrl K</kbd></button><div class="end"><a href="/sources" id="status"></a>' +
    button('data-sync', 'Check for updated data', 'refresh') +
    '<i class="separator"></i>' +
    button('data-theme', 'Switch theme', document.body.classList.contains('light') ? 'moon' : 'sun') +
    '<a class="btn primary compare" href="/compare">' +
    icon('compare', 16) +
    'Compare</a></div>'
  status()
}
function status() {
  if (!$('#status') || !pack) return
  const age = (Date.now() - Date.parse(pack.at)) / 3600000
  $('#status').className = age > 48 || sourceState === 'Offline' ? 'old' : ''
  $('#status').textContent = busy
    ? 'Checking…'
    : sourceState === 'Offline'
      ? 'Offline copy'
      : age > 48
        ? 'Older snapshot'
        : age < 1
          ? 'Updated <1h ago'
          : 'Updated ' + Math.floor(age) + 'h ago'
  $('#status').title = pack.at
  $('[data-sync]').classList.toggle('spin', busy)
}
async function json(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(14000) })
  if (!res.ok) throw Error('Unavailable')
  return res.json()
}
function build(p) {
  pack = p
  data = index(pack, bench, historyRows)
  all = keys.flatMap((k) => data[k])
  byId = new Map(all.map((r) => [ref(r), r]))
}
async function sync(manual = false) {
  if (busy || !pack) return
  busy = true
  status()
  try {
    const next = await json('/api/catalog?source=all')
    const fresh = next.version === 1 && next.at > pack.at
    if (fresh) {
      build(next)
      if (!modal.open) render()
      else modal.addEventListener('close', render, { once: true })
    }
    sourceState = 'Checked'
    lastChecked = new Date().toLocaleTimeString()
    if (manual) toast(fresh ? 'New data loaded' : 'You have the latest published data.')
  } catch {
    sourceState = 'Offline'
    if (manual) toast('Refresh unavailable. Showing the last validated snapshot.')
  } finally {
    busy = false
    status()
    if (section === 'sources') render()
  }
}
function go(to, replace = false) {
  if (modal.open) modal.close()
  menu(false)
  history[replace ? 'replaceState' : 'pushState'](null, '', to)
  render()
  window.scrollTo(0, 0)
}
function menu(open) {
  document.body.classList.toggle('drawer', open)
  $('#veil').hidden = !open
  $('#desk').inert = open
  $('[data-menu]')?.setAttribute('aria-expanded', String(open))
  if (open) $('#rail a').focus()
}
matchMedia('(min-width:1051px)').addEventListener('change', () => menu(false))
const save = (r) =>
  '<button class="icon bookmark" data-save="' +
  h(ref(r)) +
  '" aria-label="' +
  (book.has(ref(r)) ? 'Unsave ' : 'Save ') +
  h(rowTitle(r)) +
  '" aria-pressed="' +
  book.has(ref(r)) +
  '">' +
  icon('saved', 17) +
  '</button>'
function toggle(id) {
  const r = byId.get(id) || book.get(id)
  if (!r) return
  const removing = book.has(id)
  if (removing) book.delete(id)
  else book.set(id, r)
  toast(removing ? 'Removed from Saved' : 'Saved on this device')
  write('redbrowser.saved.2', [...book])
  $('#savedCount').textContent = saved().length
  document.querySelectorAll('[data-save]').forEach((b) => {
    if (b.dataset.save === id) {
      b.setAttribute('aria-pressed', String(!removing))
      b.setAttribute('aria-label', (removing ? 'Save ' : 'Unsave ') + rowTitle(r))
    }
  })
  if (section === 'saved') {
    rows = saved()
    paint()
  }
}
const nameCell = (r, sub) =>
  '<a href="' +
  target(r) +
  '" class="model">' +
  brand(r.org) +
  '<span><strong>' +
  h(rowTitle(r)) +
  '</strong>' +
  (sub ? '<small>' + h(sub) + '</small>' : '') +
  '</span></a>'
const action = (r) =>
  '<a title="Compare" aria-label="Compare ' +
  h(r.name) +
  '" href="' +
  h(path('compare', { set: r.key, left: r.id })) +
  '" class="icon">' +
  icon('compare', 16) +
  '</a>'
const actionCell = (r) =>
  '<div class="actions">' +
  (['eci', 'api', 'hub', 'bench'].includes(r.key) ? action(r) : '') +
  save(r) +
  '</div>'
const title = (label, side = '') => '<div class="title"><h1>' + h(label) + '</h1>' + side + '</div>'
const pill = (v, kind = '') => '<span class="pill ' + kind + '">' + h(v) + '</span>'
const tabs = (links, which) =>
  '<div class="segment">' +
  links
    .map(
      ([k, text, url]) =>
        '<a class="' + (k === which ? 'on' : '') + '" href="' + h(url) + '">' + text + '</a>',
    )
    .join('') +
  '</div>'
const compareUrl = (key) => path('compare', { set: key })
const help = (id, label) => button('data-help="' + id + '"', label, 'info', 'hint')
const sectionLink = {
  hub: '/models',
  api: '/pricing',
  bench: '/benchmarks?set=bench',
  eci: '/benchmarks',
  runs: '/benchmarks?set=runs',
  history: '/timeline',
}
const resetList = () => {
  sort = params.get('sort') || ''
  asc = params.get('dir') === 'up'
  search = params.get('q') || ''
  filter = params.get('filter') || ''
  currentPage = Math.max(1, parseInt(params.get('page')) || 1)
  metric = archive.indexOf(params.get('metric'))
  show = section === '' ? 8 : 20
}
function render() {
  section = location.pathname.slice(1)
  params = new URLSearchParams(location.search)
  if (section === 'ai' && !params.has('id')) {
    const set = params.get('set') || 'hub'
    const url = new URL(
      params.get('view') === 'compare'
        ? '/compare'
        : params.get('view') === 'publishers'
          ? '/publishers'
          : Object.hasOwn(sectionLink, set)
            ? sectionLink[set]
            : '/models',
      location.origin,
    )
    for (const [k, v] of params) url.searchParams.set(k, v)
    history.replaceState(null, '', url)
    section = url.pathname.slice(1)
    params = url.searchParams
  }
  rail()
  resetList()
  document.title = (titles[section] || 'AI overview') + ' · RedBrowser'
  if (section === 'ai') return detail()
  if (section === 'sources') return sources()
  if (section === 'personal') return personal()
  if (section === 'compare') return compare()
  if (section === 'publishers') return publishers()
  if (!section) return dashboard()
  const key = {
    models: 'hub',
    benchmarks: ['runs', 'bench'].includes(params.get('set')) ? params.get('set') : 'eci',
    pricing: 'api',
    releases: 'new',
    saved: 'saved',
    timeline: 'history',
    search: 'search',
  }[section]
  if (!key) return go('/', true)
  listKey = key
  rows =
    key === 'search'
      ? all
      : key === 'saved'
        ? saved()
        : key === 'new'
          ? [...data.eci, ...data.api].sort((a, b) => b.day.localeCompare(a.day))
          : data[key]
  if (params.get('org')) rows = rows.filter((r) => r.org === params.get('org'))
  if (key === 'runs' && !filter) filter = suites[0]
  if (key === 'bench' && !sort && metric >= 0) sort = 'test' + metric
  let top = ''
  if (section === 'benchmarks')
    top = tabs(
      [
        ['eci', 'ECI rankings', '/benchmarks'],
        ['runs', 'Test scores', '/benchmarks?set=runs'],
        ['bench', 'Open LLM v2 · Archive', '/benchmarks?set=bench'],
      ],
      key,
    )
  const extra =
    key === 'api'
      ? '<a class="btn" href="/compare?set=api">' + icon('pricing') + 'Cost calculator</a>'
      : ''
  main.innerHTML =
    title(params.get('org') || titles[section], top || extra) +
    '<div id="graphs"></div><section class="panel listing">' +
    toolbar(key) +
    '<div id="results"></div></section>'
  paint()
  if (key === 'search' && !search) $('#q').focus()
}
compactChart.addEventListener('change', () => {
  if ($('#front'))
    $('#front').innerHTML = frontier(data.eci, pack.at, years, hidden, compactChart.matches)
})
function dashboard() {
  const cards = [
    ['hub', 'HF models', 'models', nf(data.hub.length), 'Top repositories by rolling downloads'],
    ['api', 'API listings', 'code', nf(data.api.length), 'OpenRouter model IDs'],
    ['runs', 'Benchmark runs', 'benchmarks', nf(data.runs.length), 'Evaluations across ten test suites'],
    ['eci', 'Highest ECI', 'rankings', fmt(data.eci[0].avg, 2), 'Highest Epoch Capabilities Index'],
  ]
  const metrics = cards
    .map(
      ([key, label, glyph, n, desc], i) =>
        '<a class="panel stat" style="--color:' +
        palette[i] +
        '" href="' +
        sectionLink[key] +
        '" title="' +
        desc +
        '"><span>' +
        icon(glyph, 17) +
        label +
        '</span><div><strong>' +
        n +
        '</strong>' +
        spark(data[key], pack.at, i) +
        '</div></a>',
    )
    .join('')
  const best = data.eci.filter((r) => radarSuites.every((k) => Number.isFinite(r.tests[k])))
  const second = best.find((r) => r.org !== best[0]?.org)
  const right = second ? radar([best[0], second], true) : ring('Model access', data.eci, 'tag')
  listKey = 'eci'
  rows = data.eci
  main.innerHTML =
    title(
      'AI overview',
      '<a class="asof" href="/sources">' + icon('calendar', 16) + date(pack.at) + '</a>',
    ) +
    '<div class="stats">' +
    metrics +
    '</div><div class="split feature"><div id="front">' +
    frontier(data.eci, pack.at, years, hidden, compactChart.matches) +
    '</div>' +
    right +
    '</div>' +
    '<section class="panel listing"><div class="row listhead"><h2>Model leaderboard</h2><div class="end"><div id="leaders" class="segment">' +
    [
      ['', 'All'],
      ['Open weights', 'Open'],
      ['Closed weights', 'Closed'],
    ]
      .map(
        ([key, n]) =>
          '<button data-weight="' + key + '" aria-pressed="' + (filter === key) + '">' + n + '</button>',
      )
      .join('') +
    '</div><a class="view" href="/benchmarks">View all ' +
    icon('arrow', 15) +
    '</a></div></div><div id="results"></div></section>'
  paint()
}
function toolbar(k) {
  const cats = ['search', 'saved', 'new'].includes(k)
  const opts = cats
    ? (k === 'new' ? ['eci', 'api'] : keys).map((x) => [x, names[x]])
    : k === 'runs'
      ? suites
      : distribution(rows, 'tag')
          .map(([t]) => t)
          .sort()
  return (
    '<div class="toolbar"><label>' +
    icon('search', 17) +
    '<input type="search" maxlength="140" autocomplete="off" id="q" placeholder="Search ' +
    (k === 'search' ? 'all records' : h(titles[section].toLowerCase())) +
    '…" value="' +
    h(search) +
    '" aria-label="Search records"></label>' +
    (k === 'bench' ? select('metric', 'Metric', [['', 'Average'], ...archive], archive[metric]) : '') +
    select(
      'group',
      'Filter records',
      k === 'runs'
        ? opts
        : [
            [
              '',
              cats
                ? 'All catalogs'
                : k === 'hub'
                  ? 'All tasks'
                  : k === 'api'
                    ? 'All modalities'
                    : k === 'eci'
                      ? 'All access'
                      : 'All categories',
            ],
            ...opts,
          ],
      filter,
    ) +
    '<button class="btn" data-reset>Reset</button><button class="btn" data-export>' +
    icon('download', 15) +
    'Export</button></div>'
  )
}
const score = (v, max = 100) =>
  v == null
    ? '—'
    : '<span class="meter" title="' +
      h(v) +
      '"><i><b style="width:' +
      Math.min(100, (100 * v) / max) +
      '%"></b></i>' +
      fmt(v, 2) +
      '</span>'
const types = {
  eci: 'ECI',
  api: 'API listing',
  runs: 'Test',
  hub: 'Repository',
  bench: 'Open LLM',
  history: 'Milestone',
}
function fields(key) {
  const cols = {
    eci: [
      ['avg', 'ECI score', (r) => score(r.avg, Math.max(180, data.eci[0].avg))],
      ['gpqa', 'GPQA', (r) => (r.gpqa == null ? '—' : fmt(r.gpqa) + '%')],
      ['aime', 'AIME', (r) => (r.aime == null ? '—' : fmt(r.aime) + '%')],
      [
        'tag',
        'Access',
        (r) => pill(r.tag.replace(' weights', ''), r.tag === 'Open weights' ? 'open' : ''),
      ],
      ['day', 'Released', (r) => date(r.day)],
    ],
    runs: [
      ['score', 'Mean score', (r) => score(r.score)],
      ['name', 'Version', (r) => h(r.name)],
      ['day', 'Released', (r) => date(r.day)],
    ],
    hub: [
      ['downloads', 'Downloads · 30d', (r) => nf(r.downloads)],
      ['likes', 'Likes', (r) => nf(r.likes)],
      ['tag', 'Task', (r) => h(r.tag)],
      ['license', 'License', (r) => h(r.license)],
      ['day', 'Created', (r) => date(r.day)],
    ],
    api: [
      ['input', 'Input / 1M', (r) => usd(r.input)],
      ['output', 'Output / 1M', (r) => usd(r.output)],
      ['context', 'Context', (r) => compact(r.context)],
      ['tag', 'Modality', (r) => h(r.tag)],
      ['day', 'Listed', (r) => date(r.day)],
    ],
    history: [
      ['day', 'Event date', (r) => date(r.day)],
      ['tag', 'Scope', (r) => h(r.tag)],
    ],
    bench: [
      ['avg', 'Average', (r) => score(r.avg)],
      ['params', 'Size · B', (r) => nf(r.params)],
      ...archive.map((m, i) => [
        'test' + i,
        m,
        (r) =>
          '<span class="heat" style="--alpha:' + r.scores[i] / 155 + '">' + fmt(r.scores[i]) + '</span>',
      ]),
    ],
  }
  if (key === 'bench' && metric >= 0) cols.bench.unshift(cols.bench.splice(2 + metric, 1)[0])
  return (
    cols[key] || [
      ['key', 'Catalog', (r) => pill(types[r.key])],
      ['tag', 'Category', (r) => h(r.tag)],
      ['day', 'Date', (r) => date(r.day)],
    ]
  )
}
function filtered() {
  const k = listKey
  const sub = lookup(rows, search).filter(
    (r) => !filter || (['saved', 'new', 'search'].includes(k) ? r.key : r.tag) === filter,
  )
  const by = fields(k)
    .map(([key]) => key)
    .concat(k === 'runs' ? 'model' : 'name')
    .includes(sort)
    ? sort
    : { eci: 'avg', runs: 'score', bench: 'avg', api: 'day', history: 'day', hub: 'downloads' }[k]
  return by ? ordered(sub, by, asc) : sub
}
function paint() {
  const k = listKey,
    list = filtered(),
    graph = $('#graphs')
  if (graph) {
    const top = (field, caption) =>
      bars(
        caption,
        ordered(list, field)
          .slice(0, 6)
          .map((r) => [rowTitle(r), r[field], r]),
      )
    let plot = ''
    if (list.length) {
      if (k === 'eci') plot = top('avg', 'Top capabilities') + ring('Access mix', list, 'tag')
      if (k === 'api') plot = scatter(list, 'api') + ring('Modalities', list, 'tag')
      if (k === 'hub') plot = top('downloads', 'Top downloads · 30 days') + ring('Task mix', list, 'tag')
      if (k === 'runs') plot = top('score', filter + ' · %') + ring('Evaluations by lab', list, 'org')
      if (k === 'bench')
        plot =
          top(metric < 0 ? 'avg' : 'test' + metric, archive[metric] || 'Average score') +
          scatter(list, 'bench')
      if (k === 'new') {
        const recent = ordered(list, 'day')
          .slice(0, 100)
          .map((r) => ({ ...r, key: names[r.key] }))
        plot = ring('By publisher', recent, 'org') + ring('By source', recent, 'key')
      }
    }
    graph.innerHTML = plot ? '<div class="split">' + plot + '</div>' : ''
  }
  const total = Math.max(1, Math.ceil(list.length / show))
  currentPage = Math.min(total, currentPage)
  const start = (currentPage - 1) * show
  const columns = fields(k)
  const header = (id, label) =>
    '<th><button data-sort="' +
    id +
    '">' +
    label +
    ' ' +
    (sort === id ? (asc ? '↑' : '↓') : '') +
    '</button></th>'
  const head =
    '<thead><tr><th>#</th>' +
    header(k === 'runs' ? 'model' : 'name', k === 'history' ? 'Milestone' : 'Model') +
    columns.map(([id, label]) => header(id, label)).join('') +
    '<th></th></tr></thead>'
  const body = list
    .slice(start, start + show)
    .map(
      (r, i) =>
        '<tr><td class="rank">' +
        (start + i + 1) +
        '</td><td>' +
        nameCell(r, r.org) +
        '</td>' +
        columns.map(([id, label, fn]) => '<td data-col="' + id + '">' + fn(r) + '</td>').join('') +
        '<td>' +
        actionCell(r) +
        '</td></tr>',
    )
    .join('')
  const nav = section
    ? '<div class="row pagination"><span>' +
      nf(list.length) +
      ' records</span><div class="end">' +
      button('data-page="-1" ' + (currentPage === 1 ? 'disabled' : ''), 'Previous page', 'left') +
      currentPage +
      ' / ' +
      total +
      button('data-page="1" ' + (currentPage === total ? 'disabled' : ''), 'Next page', 'right') +
      '</div></div>'
    : ''
  const note = {
    eci: 'Epoch AI · Highest reported version mean per test · GPQA Diamond and OTIS Mock AIME',
    api: 'USD per million tokens · Extra fees excluded · — means unavailable',
    bench: 'Open LLM Leaderboard v2 · March 2025 archive',
    runs: 'Epoch AI · Each row is a reported version run. Different runs may share a model name.',
    new: 'Model releases and API listing dates · Charts cover the latest 100 results',
  }[k]
  $('#results').innerHTML = body
    ? '<div class="scroll" tabindex="0"><table class="' +
      k +
      '">' +
      head +
      '<tbody>' +
      body +
      '</tbody></table></div>' +
      nav +
      (note ? '<a class="note" href="/sources">' + note + '</a>' : '')
    : '<div class="empty"><h2>' +
      (k === 'saved' && !rows.length ? 'Your watchlist is empty' : 'No matching records') +
      '</h2><a href="/models">Explore models →</a></div>'
  const exp = $('[data-export]')
  if (exp) exp.disabled = !list.length
}
function queryState() {
  const p = new URLSearchParams(params)
  for (const [k, v] of Object.entries({
    q: search,
    filter,
    sort,
    dir: asc ? 'up' : '',
    page: currentPage === 1 ? '' : currentPage,
    metric: archive[metric],
  })) {
    if (v) p.set(k, v)
    else p.delete(k)
  }
  history.replaceState(null, '', location.pathname + (p.size ? '?' + p : ''))
}
function facts(r) {
  if (r.key === 'eci')
    return {
      'ECI score': fmt(r.avg, 2),
      'Reported interval': fmt(r.low, 2) + ' – ' + fmt(r.high, 2),
      Access: r.tag,
      ...Object.fromEntries(
        suites.map((m) => [m, r.tests?.[m] == null ? '—' : fmt(r.tests[m], 2) + '%']),
      ),
    }
  if (r.key === 'hub')
    return {
      'Downloads · 30 days': nf(r.downloads),
      Likes: nf(r.likes),
      License: r.license,
      Task: r.tag,
      Repository: r.id,
    }
  if (r.key === 'api')
    return {
      'Input / 1M': usd(r.input),
      'Output / 1M': usd(r.output),
      Context: nf(r.context),
      Modality: r.tag,
      Parameters: r.features?.join(', '),
      'Model ID': r.id,
    }
  if (r.key === 'bench')
    return {
      'Normalized average': fmt(r.avg, 2),
      'Parameters · B': nf(r.params),
      ...Object.fromEntries(archive.map((n, i) => [n, fmt(r.scores[i], 2)])),
    }
  if (r.key === 'runs')
    return {
      Benchmark: r.tag,
      Version: r.name,
      'Mean score': fmt(r.score, 2) + '%',
      'Run ID': r.id.split('@').pop(),
    }
  return { Event: r.detail, Scope: r.scope }
}
function factRows(r) {
  return Object.entries(facts(r))
    .map(
      ([k, v]) =>
        '<div class="fact"><span>' + h(k) + '</span><strong>' + h(v || '—') + '</strong></div>',
    )
    .join('')
}
function detail() {
  const key = params.get('set') || 'hub',
    id = key + ':' + params.get('id')
  const r = byId.get(id) || book.get(id)
  if (!r || !keys.includes(r.key))
    return (main.innerHTML =
      '<div class="empty">Outside the current AI catalog. <a href="/models">Explore models →</a></div>')
  document.title = rowTitle(r) + ' · RedBrowser'
  const link = sectionLink[r.key]
  const siblings = data[r.key].filter((x) => x.org === r.org && x.id !== r.id).slice(0, 5)
  const runs = r.key === 'eci' ? data.runs.filter((x) => x.model === r.id) : []
  const charts = r.key === 'eci' || r.key === 'bench' ? radar([r]) : ''
  main.innerHTML =
    '<a class="back" href="' +
    link +
    '">' +
    icon('left', 16) +
    names[r.key] +
    '</a><div class="title"><h1>' +
    brand(r.org) +
    h(rowTitle(r)) +
    '</h1>' +
    actionCell(r) +
    '</div>' +
    '<div class="subrow">' +
    h(r.org) +
    ' · ' +
    date(r.day) +
    (byId.has(id) ? '' : ' · Saved copy') +
    '</div><div class="buttons">' +
    '<a class="btn primary" href="' +
    h(original(r)) +
    '" rel="noopener noreferrer" target="_blank">Source ' +
    icon('external', 15) +
    '</a><button class="btn" data-cite="' +
    h(id) +
    '">' +
    icon('copy', 15) +
    'Copy reference</button>' +
    (['eci', 'api', 'hub', 'bench'].includes(r.key)
      ? '<a class="btn" href="' +
        h(path('compare', { set: r.key, left: r.id })) +
        '">' +
        icon('compare') +
        'Compare</a>'
      : '') +
    '</div>' +
    '<div class="split detail"><div class="panel"><h2>Model data</h2>' +
    factRows(r) +
    '</div><div>' +
    charts +
    (siblings.length
      ? '<div class="panel related"><h2>More from ' +
        h(r.org) +
        '</h2>' +
        siblings.map((x) => nameCell(x)).join('') +
        '</div>'
      : '') +
    '</div></div>' +
    (runs.length
      ? '<div class="panel related"><h2>Reported runs</h2>' +
        runs
          .map(
            (x) =>
              '<a class="fact" href="' +
              target(x) +
              '"><span>' +
              h(x.tag) +
              ' · ' +
              h(x.name) +
              '</span><strong>' +
              fmt(x.score, 2) +
              '%</strong></a>',
          )
          .join('') +
        '</div>'
      : '')
}
function costBox(picks) {
  const amounts = picks.map((r) => estimate(r, ...volumes))
  const max = Math.max(...amounts.filter(Number.isFinite), 0.001)
  return picks
    .map(
      (r, i) =>
        '<div class="bar"><span>' +
        h(r.name) +
        '</span><div><b style="--color:' +
        palette[i] +
        ';--pct:' +
        (100 * (amounts[i] || 0)) / max +
        '%"></b></div><strong>' +
        usd(amounts[i]) +
        '</strong></div>',
    )
    .join('')
}
let picks = []
function compare() {
  const k = ['hub', 'api', 'bench', 'eci'].includes(params.get('set')) ? params.get('set') : 'eci'
  let ids = [params.get('left'), params.get('right')]
  try {
    if (params.has('ids')) ids = JSON.parse(params.get('ids'))
  } catch {}
  if (!Array.isArray(ids)) ids = []
  ids = ids.filter((id) => typeof id === 'string')
  picks = [...new Set(ids.map((id) => byId.get(k + ':' + id)).filter(Boolean))].slice(0, 3)
  for (const r of data[k]) {
    if (picks.length >= 2) break
    if (
      !picks.includes(r) &&
      (k !== 'eci' || (picks[0]?.org !== r.org && radarSuites.every((m) => r.tests[m] != null)))
    )
      picks.push(r)
  }
  for (const r of data[k]) {
    if (picks.length >= 2) break
    if (!picks.includes(r)) picks.push(r)
  }
  const choicesList = data[k].map((r) => [r.id, r.name + ' · ' + r.org])
  const selectors = picks
    .map(
      (r, i) =>
        '<label>' +
        dot(i) +
        select(
          'pick' + i,
          'Model ' + (i + 1),
          choicesList.filter(([id]) => !picks.some((x, j) => j !== i && id === x.id)),
          r.id,
        ) +
        '</label>',
    )
    .join('')
  let charts = ''
  if (k === 'eci' || k === 'bench') charts = radar(picks)
  if (k === 'api')
    charts =
      '<div class="panel"><h2>Token cost</h2><div class="buttons">' +
      ['Input tokens', 'Output tokens']
        .map(
          (label, i) =>
            '<label>' +
            label +
            '<input required type="number" data-volume="' +
            i +
            '" min="0" max="100000000000" step="1" value="' +
            volumes[i] +
            '"></label>',
        )
        .join('') +
      '</div><div id="estimates" class="bars">' +
      costBox(picks) +
      '</div><small>USD · Text tokens only. Additional fees excluded.</small></div>'
  if (k === 'hub')
    charts =
      '<div class="split">' +
      bars(
        'Downloads · 30 days',
        picks.map((r) => [r.name, r.downloads, r]),
      ) +
      bars(
        'Likes',
        picks.map((r) => [r.name, r.likes, r]),
      ) +
      '</div>'
  main.innerHTML =
    title(
      'Compare models',
      tabs(
        ['eci', 'hub', 'api', 'bench'].map((x) => [x, names[x], compareUrl(x)]),
        k,
      ),
    ) +
    '<div class="pickers">' +
    selectors +
    button(
      'data-third',
      picks.length === 2 ? 'Add third model' : 'Remove third model',
      picks.length === 2 ? 'plus' : 'close',
      'btn',
    ) +
    '</div>' +
    charts +
    '<div class="comparisons" style="--n:' +
    picks.length +
    '">' +
    picks
      .map(
        (r, i) =>
          '<div class="panel"><div class="row">' +
          nameCell(r, r.org) +
          save(r) +
          '</div>' +
          factRows(r) +
          '</div>',
      )
      .join('') +
    '</div>'
}
function changePicks() {
  go(path('compare', { set: picks[0].key, ids: JSON.stringify(picks.map((r) => r.id)) }), true)
}
function publishers() {
  const k = ['eci', 'hub', 'api', 'bench'].includes(params.get('set')) ? params.get('set') : 'eci'
  main.innerHTML =
    title(
      'Publishers',
      tabs(
        ['eci', 'hub', 'api', 'bench'].map((x) => [x, names[x], '/publishers?set=' + x]),
        k,
      ),
    ) +
    '<div class="panel"><label class="find">' +
    icon('search') +
    '<input id="publisher" placeholder="Find a publisher" aria-label="Find a publisher"></label><div id="orgs"></div></div>'
  const stats = distribution(data[k], 'org')
  const paintOrgs = () => {
    $('#orgs').innerHTML =
      stats
        .filter(([n]) => n.toLowerCase().includes($('#publisher').value.toLowerCase()))
        .map(
          ([n, v]) =>
            '<a href="' +
            h(path('ai', { set: k, org: n })) +
            '" class="fact"><span>' +
            brand(n) +
            h(n) +
            '</span><strong>' +
            v +
            ' ' +
            icon('right', 14) +
            '</strong></a>',
        )
        .join('') || '<p>No publishers found.</p>'
  }
  $('#publisher').oninput = paintOrgs
  paintOrgs()
}
function personal() {
  const base = ['eci', 'api', 'hub', 'bench']
  const pool = []
  const groups = base.map((key) => data[key].slice(0, 500))
  for (let i = 0; i < 500; i++) for (const g of groups) if (g[i]) pool.push(g[i])
  const list = recommend(pool, votes).slice(0, 12)
  main.innerHTML =
    title('For you', votes.length ? '<button class="btn" data-clear>Reset feedback</button>' : '') +
    '<div class="subrow">Rate models to tune your suggestions on this device. Public rankings stay the same.</div>' +
    (votes.length
      ? '<div class="feedback">' +
        pill(votes.filter((v) => v.value === 1).length + ' useful', 'open') +
        pill(votes.filter((v) => v.value === -1).length + ' less relevant') +
        '<button class="view" data-undo>Undo last</button></div>'
      : '') +
    '<div class="cards">' +
    list
      .map(
        ({ r, reason }) =>
          '<article class="panel pick"><div class="row">' +
          nameCell(r, names[r.key]) +
          save(r) +
          '</div><p>' +
          h(reason ? 'Based on ' + reason : r.tag) +
          '</p><div class="voting"><button class="btn" data-vote="' +
          h(ref(r)) +
          '" data-value="1">' +
          icon('check', 15) +
          'Useful</button><button class="btn" data-vote="' +
          h(ref(r)) +
          '" data-value="-1">' +
          icon('close', 15) +
          'Less like this</button></div></article>',
      )
      .join('') +
    '</div>'
}
function sources() {
  const feeds = [
    [
      'hub',
      'Hugging Face',
      'https://huggingface.co/docs/hub/models-download-stats',
      'Most downloaded public repositories. Rolling 30-day downloads can include repeated requests.',
    ],
    [
      'api',
      'OpenRouter',
      'https://openrouter.ai/api/v1/models',
      'Catalog prices in USD per million text tokens. Other fees and variable rates can apply.',
    ],
    [
      'eci',
      'Epoch Capabilities Index',
      'https://epoch.ai/eci',
      'General capability estimates. Model pages include reported intervals. Lines connect successive records by release date.',
    ],
    [
      'runs',
      'Epoch AI · Capabilities & benchmarking',
      'https://epoch.ai/benchmarks',
      'Ten evaluation suites. Run means are scaled to percent. ECI model profiles use the highest observed mean per matching model group.',
    ],
    [
      'bench',
      'Open LLM Leaderboard v2',
      'https://huggingface.co/datasets/open-llm-leaderboard/contents',
      'Fixed March 2025 archive. Six normalized scores, separate from Epoch AI.',
    ],
    [
      'history',
      'Selected milestones',
      '/timeline',
      'Curated AI history. Each record includes a source.',
    ],
  ]
  main.innerHTML =
    title('Data sources', '<button class="btn" data-sync>' + icon('refresh') + 'Check now</button>') +
    '<div class="subrow">Snapshot · ' +
    h(pack.at.replace('T', ' ').slice(0, 16)) +
    ' UTC · ' +
    h(sourceState) +
    ' ' +
    h(lastChecked) +
    '</div>' +
    '<div class="panel"><h2>Daily refresh</h2><p>Scheduled daily at 03:23 UTC. The overview mini charts group current records by month, including the partial current month. A failed validation keeps the previous snapshot. Counts are source records and may overlap.</p>' +
    feeds
      .map(
        ([key, name, url, desc]) =>
          '<div class="fact source"><div><a href="' +
          url +
          '" ' +
          (url.startsWith('http') ? 'target="_blank" rel="noreferrer"' : '') +
          '>' +
          name +
          ' ' +
          icon('external', 14) +
          '</a><p>' +
          desc +
          '</p></div><a href="' +
          sectionLink[key] +
          '">' +
          nf(data[key].length) +
          ' →</a></div>',
      )
      .join('') +
    '<p>Epoch AI, “Capabilities &amp; benchmarking” · <a href="https://epoch.ai/benchmarks">epoch.ai</a> · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. Selected, grouped and reformatted by RedBrowser.</p><p><a href="/icons-license.txt">Lobe Icons</a> · <a href="/Inter-OFL.txt">Inter</a></p></div>' +
    '<div class="panel changelog"><h2>Recent snapshots</h2>' +
    pack.days
      .slice(-7)
      .reverse()
      .map(
        (d) =>
          '<div class="fact"><span>' +
          date(d.date) +
          '</span><strong>' +
          d.hub +
          ' repositories · ' +
          d.api +
          ' API listings · ' +
          d.eci +
          ' ECI models · ' +
          d.runs +
          ' runs</strong></div>',
      )
      .join('') +
    Object.entries(pack.changes || {})
      .map(
        ([key, v]) =>
          '<p>' +
          h(names[key]) +
          ' · ' +
          v.added +
          ' new entries</p>' +
          v.sample
            .map((id) => byId.get(key + ':' + id))
            .filter(Boolean)
            .map((r) => nameCell(r, r.org))
            .join(''),
      )
      .join('') +
    '</div>'
}
function find() {
  showDialog(
    '<h2>Search all AI data</h2><form id="lookup"><label class="find">' +
      icon('search') +
      '<input id="term" autocomplete="off" placeholder="Model, publisher, benchmark…" maxlength="140" aria-label="Search models"></label></form><div id="hits"></div>',
  )
  const input = $('#term')
  const suggest = () => {
    const q = input.value.trim()
    const matches = q ? lookup(all, q) : data.eci
    $('#hits').innerHTML =
      '<small>' +
      (q ? nf(matches.length) + ' matches' : 'Top ECI models') +
      '</small>' +
      matches
        .slice(0, 7)
        .map((r) => nameCell(r, names[r.key] + ' · ' + r.org))
        .join('') +
      '<a class="view" href="' +
      h(path('search', { q })) +
      '">All results ' +
      icon('arrow', 16) +
      '</a>'
  }
  input.oninput = suggest
  $('#lookup').onsubmit = (e) => {
    e.preventDefault()
    go(path('search', { q: input.value.trim() }))
  }
  suggest()
  input.focus()
}
const messages = {
  frontier: [
    'Capability frontier',
    'Successive all-time best Epoch Capabilities Index scores by model release date. Select a lab to hide or restore it. Lines connect observations. The first point can carry in an earlier record.',
  ],
  radar: [
    'Benchmark radar',
    'The overview compares leading models from two labs with scores on all six tests. Each axis runs from 0 to 100. GPQA Diamond, OTIS Mock AIME, SimpleQA Verified, Chess puzzles, Mystery Game and FrontierMath 4 v2 use the best reported version mean. A missing value leaves a gap. Open LLM v2 uses separate normalized scores.',
  ],
}
function download() {
  const results = filtered().map((r) => ({ ...r, source: original(r) }))
  const a = document.createElement('a')
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify({ asOf: pack.at, records: results }, null, 2)], {
      type: 'application/json',
    }),
  )
  a.download = 'redbrowser-' + listKey + '.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}
function repick() {
  const name = $('#group')
  filter = name?.value || ''
  search = $('#q')?.value || ''
  currentPage = 1
  queryState()
  paint()
}
main.oninput = (e) => {
  if (e.target.id === 'q') repick()
  if (e.target.hasAttribute('data-volume')) {
    const fields = [...main.querySelectorAll('[data-volume]')]
    if (fields.some((f) => !f.validity.valid)) {
      $('#estimates').textContent = 'Use non-negative whole token counts.'
      return
    }
    volumes = fields.map((f) => f.valueAsNumber)
    $('#estimates').innerHTML = costBox(picks)
  }
}
main.onchange = (e) => {
  const t = e.target
  if (t.id.startsWith('pick')) {
    picks[Number(t.id.slice(4))] = byId.get(picks[0].key + ':' + t.value)
    changePicks()
  }
  if (t.id === 'metric') {
    metric = archive.indexOf(t.value)
    sort = metric === -1 ? 'avg' : 'test' + metric
    asc = false
    repick()
  }
  if (t.id === 'group') repick()
}
document.addEventListener('click', (e) => {
  const a = e.target.closest('a')
  if (a) {
    const u = new URL(a.getAttribute('href'), location.href)
    if (
      u.origin === location.origin &&
      !e.ctrlKey &&
      !e.metaKey &&
      !e.shiftKey &&
      !a.target &&
      !u.hash &&
      !u.pathname.includes('.')
    ) {
      e.preventDefault()
      go(u.pathname + u.search)
    }
    return
  }
  const b = e.target.closest('button')
  if (!b) {
    if (e.target === modal) modal.close()
    return
  }
  const d = b.dataset
  if ('menu' in d || b.id === 'veil') menu('menu' in d)
  if ('collapse' in d) {
    write('rb.mini', document.body.classList.toggle('mini'))
  }
  if ('theme' in d) {
    write('rb.light', document.body.classList.toggle('light'))
    shell()
  }
  if ('find' in d) find()
  if ('sync' in d) sync(true)
  if ('close' in d) modal.close()
  if ('help' in d) {
    const [t, desc] = messages[d.help]
    showDialog(
      '<h2>' + t + '</h2><p>' + desc + '</p><a class="view" href="/sources">View methodology →</a>',
    )
  }
  if (d.save) toggle(d.save)
  if (d.cite) {
    const r = byId.get(d.cite) || book.get(d.cite)
    const text = citation(r, original(r))
    if (navigator.clipboard)
      navigator.clipboard
        .writeText(text)
        .then(() => toast('Reference copied'))
        .catch(() => showDialog('<p>' + h(text) + '</p>'))
    else showDialog('<p>' + h(text) + '</p>')
  }
  if ('weight' in d) {
    filter = d.weight
    queryState()
    document
      .querySelectorAll('[data-weight]')
      .forEach((node) => node.setAttribute('aria-pressed', node === b))
    paint()
  }
  if ('range' in d || 'lab' in d) {
    if (d.range) years = Number(d.range)
    else {
      const lab = labs[Number(d.lab)]
      if (hidden.includes(lab)) hidden = hidden.filter((n) => n !== lab)
      else if (hidden.length < 3) hidden.push(lab)
    }
    $('#front').innerHTML = frontier(data.eci, pack.at, years, hidden, compactChart.matches)
  }
  if ('third' in d) {
    if (picks.length === 3) picks.pop()
    else picks.push(data[picks[0].key].find((x) => !picks.includes(x)))
    changePicks()
  }
  if ('vote' in d || 'undo' in d || 'clear' in d) {
    if (d.vote) votes = feedback(votes, byId.get(d.vote), Number(d.value))
    if ('undo' in d) votes = votes.slice(1)
    if ('clear' in d && confirm('Clear all recommendation feedback on this device?')) votes = []
    write('rb.preference.1', votes)
    personal()
  }
  if ('reset' in d) {
    go(path(section, ['bench', 'runs'].includes(listKey) ? { set: listKey } : {}), true)
  }
  if ('export' in d) download()
  if ('page' in d) {
    currentPage += Number(d.page)
    paint()
    queryState()
    $('.listing').scrollIntoView({ block: 'start' })
  }
  if (d.sort) {
    asc =
      sort === d.sort
        ? !asc
        : ['name', 'model', 'org', 'input', 'output', 'tag', 'license', 'key'].includes(d.sort)
    sort = d.sort
    currentPage = 1
    paint()
    queryState()
  }
})
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && document.body.classList.contains('drawer')) {
    menu(false)
    $('[data-menu]').focus()
  }
  if (
    pack &&
    !modal.open &&
    ((e.key === '/' && !e.target.matches('input,textarea,select')) ||
      ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k'))
  ) {
    e.preventDefault()
    find()
  }
})
const tip = document.createElement('div')
tip.className = 'tooltip'
tip.hidden = true
document.body.append(tip)
document.addEventListener('pointermove', (e) => {
  const el = e.target.closest('[data-tip]')
  tip.hidden = !el
  if (!el) return
  tip.textContent = el.dataset.tip
  tip.style.left = Math.max(4, Math.min(e.clientX + 10, innerWidth - tip.offsetWidth - 10)) + 'px'
  tip.style.top = Math.max(4, e.clientY - tip.offsetHeight - 12) + 'px'
})
document.addEventListener('scroll', () => (tip.hidden = true), true)
document.addEventListener('pointerdown', () => (tip.hidden = true))
addEventListener('popstate', () => {
  modal.close()
  menu(false)
  render()
})
async function boot() {
  const [local, b, hist] = await Promise.all([
    json('/pack.json').catch(() => json('/api/catalog?source=all')),
    json('/bench.json'),
    json('/history.json'),
  ])
  bench = b
  historyRows = hist
  build(local)
  shell()
  render()
  sync()
  setInterval(() => {
    if (!document.hidden) sync()
  }, 3600000)
}
boot().catch((err) => {
  console.error(err)
  main.innerHTML =
    '<div class="empty">Could not open this snapshot. <button class="view" id="retry">Retry</button></div>'
  $('#retry').onclick = () => location.reload()
})
