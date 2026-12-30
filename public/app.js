import { charts, metrics, profile, groups, breakdown } from './charts.js'
import {
  recordTitle as label,
  recordDay as day,
  recordKey as idOf,
  lookup,
  recent,
  estimate,
  citation,
} from './indexing.js'
const $ = (s) => document.querySelector(s),
  main = $('main')
const h = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';')
const params = new URLSearchParams(location.search),
  section = location.pathname
    .slice(1)
    .replace(/\.html$/, '')
    .replace(/^index$/, '')
const catalogs = {
  bench: ['Benchmarks', 'Open LLM Leaderboard v2', 'ai', 'https://huggingface.co/'],
  hub: ['Models', 'Hugging Face', 'ai', 'https://huggingface.co/'],
  api: ['API pricing', 'OpenRouter', 'ai', 'https://openrouter.ai/'],
  history: ['History', 'Selected primary sources', 'ai', ''],
  health: ['Clinical studies', 'ClinicalTrials.gov', 'health', 'https://clinicaltrials.gov/study/'],
  robotics: ['Papers', 'arXiv · cs.RO', 'robotics', 'https://arxiv.org/abs/'],
}
const titles = {
  ai: 'Artificial Intelligence',
  health: 'Health',
  robotics: 'Robotics',
  saved: 'Saved',
  search: 'Search',
  sources: 'Sources',
}
const multi = ['search', 'saved'].includes(section)
const k =
  section === 'ai'
    ? ['api', 'history', 'bench'].includes(params.get('set'))
      ? params.get('set')
      : 'hub'
    : section
const view =
  ['compare', 'publishers'].includes(params.get('view')) && ['hub', 'api', 'bench'].includes(k)
    ? params.get('view')
    : ''
const org = params.get('org'),
  focusID = multi ? null : params.get('id')
const data = new Map(),
  states = new Map()
const by = (r) => r.org || r.by || r.organization
const url = (path, args = {}) => '/' + path + '?' + new URLSearchParams(args)
const link = (path, args, text, active = false) =>
  `<a class="${active ? 'active' : ''}" href="${h(url(path, args))}">${h(text)}</a>`
const target = (r) => h(url(catalogs[r.key][2], { set: r.key, id: r.id }))
const original = (r) =>
  r.key === 'history' ? r.source : catalogs[r.key][3] + r.id.split('/').map(encodeURIComponent).join('/')
const external = (u, t) =>
  !/^https:\/\//.test(u)
    ? ''
    : `<a class="btn" target="_blank" rel="noopener noreferrer" href="${h(u)}">${h(t)} →</a>`
const num = (x) => (x == null ? '—' : Number(x).toLocaleString('en-US', { maximumFractionDigits: 9 }))
const money = (x) => (x == null ? '—' : '$' + num(x))
const opts = (list, v) =>
  list.map((x) => `<option value="${h(x)}" ${x === v ? 'selected' : ''}>${h(x)}</option>`).join('')
const unique = (xs) => [...new Set(xs.filter(Boolean))].sort()
const sets = Object.keys(catalogs)
let book = new Map(),
  storageNotice = ''
try {
  const stored = localStorage.getItem('redbrowser.saved.2')
  if (stored) book = new Map(JSON.parse(stored))
  else {
    for (const key of ['rb1', 'rb-health', 'rb-robotics']) {
      for (const id of JSON.parse(localStorage.getItem(key) || '[]'))
        book.set(key === 'rb1' ? id : key.slice(3) + ':' + id, null)
    }
  }
} catch {
  storageNotice = 'Storage unavailable. Saves will last for this session.'
}
function saveButton(r) {
  const active = book.has(idOf(r))
  return `<button class="save" data-save="${h(idOf(r))}" aria-label="${active ? 'Unsave' : 'Save'} ${h(label(r))}" aria-pressed="${active}">${$('.utils a:last-child svg').outerHTML}</button>`
}
function records() {
  if (!multi) return data.get(k) || []
  const all = sets.flatMap((key) => data.get(key) || [])
  if (section === 'search') return all
  const current = new Map(all.map((r) => [idOf(r), r]))
  return [...book.entries()]
    .reverse()
    .map(([id, row]) => current.get(id) || row)
    .filter((r) => r && sets.includes(r.key))
}
let query = params.get('q') || '',
  filter = params.get('filter') || '',
  extra = params.get('extra') || '',
  since = params.get('since') || '',
  until = params.get('until') || '',
  page = Math.max(0, (parseInt(params.get('page'), 10) || 1) - 1)
let sort = k === 'hub' ? 'downloads' : k === 'api' ? 'day' : k === 'bench' ? 'avg' : 'date',
  sign = -1
const aiTable = ['hub', 'api', 'bench'].includes(k)
let metric = metrics.indexOf(params.get('metric'))
const columns =
  k === 'bench'
    ? {
        name: 'Model',
        avg: 'Average',
        params: 'Size · B',
        ...Object.fromEntries(metrics.map((name, i) => ['s' + i, name])),
      }
    : k === 'hub'
      ? { name: 'Model', downloads: 'Downloads · 30d', likes: 'Likes', tag: 'Task', day: 'Created' }
      : {
          name: 'API model',
          input: 'Input / 1M',
          output: 'Output / 1M',
          context: 'Context',
          day: 'Listed',
        }
if (aiTable && Object.hasOwn(columns, params.get('sort'))) {
  sort = params.get('sort')
  sign = params.get('dir') === '1' ? 1 : -1
}
const cell = (r, c) => (k === 'bench' && /^s[0-5]$/.test(c) ? r.scores[Number(c[1])] : r[c])
const values = (r, c) =>
  k === 'bench' && (c === 'avg' || c.startsWith('s'))
    ? '<span class="heat" style="--v:' + cell(r, c) + '%">' + cell(r, c).toFixed(2) + '</span>'
    : ['input', 'output'].includes(c)
      ? money(r[c])
      : ['downloads', 'likes', 'context', 'params'].includes(c)
        ? num(r[c])
        : h(r[c])
function filtered() {
  const xs = lookup(records(), query).filter((r) => {
    if (org && org !== r.org) return false
    if (filter && filter !== (multi ? catalogs[r.key][0] : r.group || r.tag || r.organization))
      return false
    if (extra && !(r.countries || r.authors || []).includes(extra)) return false
    if ((since && day(r) < since) || (until && day(r) > until)) return false
    return true
  })
  if (multi) return xs
  return xs.sort((a, b) => {
    const x = cell(a, sort),
      y = cell(b, sort)
    if (x == null || y == null) return (x == null) - (y == null)
    return sign * (typeof x === 'number' ? x - y : x.localeCompare(y))
  })
}
function table(rows) {
  const order = Object.keys(columns)
  if (k === 'bench' && metric >= 0) {
    const index = order.indexOf('s' + metric)
    ;[order[1], order[index]] = [order[index], order[1]]
  }
  const head = order
    .map((c) => [c, columns[c]])
    .map(
      ([c, title]) =>
        `<th><button data-sort="${c}">${title} ${sort === c ? (sign === 1 ? '↑' : '↓') : '↕'}</button></th>`,
    )
    .join('')
  return `<table class="table ${k}-table"><thead><tr><th></th>${head}</tr></thead><tbody>${rows
    .map(
      (r, i) =>
        `<tr><td>${saveButton(r)}</td><td><span class="rank">${page * 20 + i + 1}</span><a href="${target(r)}">${h(r.name)}</a><small>${h(r.org)}</small></td>${order
          .slice(1)
          .map((c) => `<td>${values(r, c)}</td>`)
          .join('')}</tr>`,
    )
    .join('')}</tbody></table>`
}
function item(r) {
  const tag = multi ? catalogs[r.key][0] : r.group || r.category
  const desc =
    r.key === 'history'
      ? r.detail
      : r.key === 'health'
        ? r.conditions?.slice(0, 3).join(' · ')
        : r.key === 'robotics'
          ? r.id
          : r.tag
  return `<article class="item"><time class="date">${h(day(r))}</time><div><h3><a href="${target(r)}">${h(label(r))}</a></h3><p>${h(by(r))}</p><small>${h(desc)}</small></div><span class="badge">${h(tag)}</span>${saveButton(r)}</article>`
}
function results() {
  const xs = filtered(),
    n = aiTable ? 20 : 12
  page = Math.min(page, Math.max(0, Math.ceil(xs.length / n) - 1))
  const rows = xs.slice(page * n, page * n + n)
  $('#visuals').innerHTML = multi
    ? section === 'saved' || query.trim()
      ? breakdown(lookup(records(), query), catalogs)
      : ''
    : charts(k, xs, metric)
  $('#total').textContent = xs.length + (xs.length === 1 ? ' result' : ' results')
  $('#export').disabled = !xs.length
  const empty =
    section === 'saved' && !book.size
      ? 'Bookmark a record to save it on this device.'
      : section === 'search' && !query.trim()
        ? 'Enter a model name, sponsor, author or keyword.'
        : 'No matches in this selection.'
  if (!rows.length || (section === 'search' && !query.trim())) {
    $('#result').innerHTML = `<div class="blank">${empty}</div>`
    $('#export').disabled = true
    $('#total').textContent = ''
    return
  }
  $('#result').innerHTML =
    (aiTable ? table(rows) : `<div class="items">${rows.map(item).join('')}</div>`) +
    `<div class="pager"><span>${page * n + 1}–${page * n + rows.length} of ${xs.length}</span><div><button class="btn" data-page="-1" ${page === 0 ? 'disabled' : ''}>Previous</button><button class="btn" data-page="1" ${(page + 1) * n >= xs.length ? 'disabled' : ''}>Next</button></div></div>`
}
function fields(r) {
  switch (r.key) {
    case 'bench':
      return {
        'Average score': r.avg.toFixed(2),
        'Parameters (B)': num(r.params),
        ...Object.fromEntries(metrics.map((m, i) => [m, r.scores[i].toFixed(2)])),
        Architecture: r.tag,
        Submitted: r.day,
      }
    case 'hub':
      return {
        Repository: r.id,
        Publisher: r.org,
        Task: r.tag,
        'Downloads · 30 days': num(r.downloads),
        Likes: num(r.likes),
        'License tag': r.license,
        Created: r.day,
      }
    case 'api':
      return {
        'Model ID': r.id,
        Namespace: r.org,
        'Input / 1M tokens': money(r.input),
        'Output / 1M tokens': money(r.output),
        'Context tokens': num(r.context),
        Modality: r.tag,
        Parameters: r.features?.join(', '),
        Listed: r.day,
      }
    case 'health':
      return {
        'Study ID': r.id,
        Sponsor: r.by,
        'Registry status': r.group,
        'Study type': r.note,
        Conditions: r.conditions?.join(', '),
        Phase: r.phase?.join(', '),
        Enrollment:
          r.enrollment?.count == null
            ? '—'
            : num(r.enrollment.count) + ' · ' + (r.enrollment.type || '').toLowerCase(),
        Countries: r.countries?.join(', '),
        'Start date': r.start,
        'Last update posted': r.date,
      }
    case 'robotics':
      return {
        'arXiv ID': r.id,
        Authors: r.authors?.join(', ') || r.by,
        'Primary category': r.group,
        Submitted: r.date,
        Revised: r.updated,
      }
    default:
      return {
        Organization: r.organization,
        Scope: r.scope,
        'Reported milestone': r.date,
        'Related date': r.related_date,
      }
  }
}
function pairs(r) {
  return Object.entries(fields(r))
    .map(([n, v]) => `<div class="pair"><span>${n}</span><span>${h(v || '—')}</span></div>`)
    .join('')
}
function related(r) {
  const candidates = records().filter((x) => x.id !== r.id)
  const matching = (x) => {
    if (k === 'health')
      return x.conditions?.some((c) => c !== 'Healthy' && r.conditions?.includes(c)) || r.by === x.by
    if (k === 'robotics') return x.authors?.some((a) => r.authors?.includes(a))
    if (k === 'history') return x.entity === r.entity
    return x.org === r.org
  }
  const matches = candidates.filter(matching).slice(0, 4)
  if (!matches.length) return ''
  const title =
    {
      health: 'Same sponsor or condition',
      robotics: 'Papers with shared authors',
      history: 'Other milestones',
    }[k] || 'Other listings by ' + r.org
  return `<section class="related"><h3>${h(title)}</h3>${matches.map((x) => `<a href="${target(x)}">${h(label(x))} →</a>`).join('')}</section>`
}
function detail() {
  const r = records().find((r) => String(r.id) === focusID) || book.get(k + ':' + focusID)
  if (!r) return '<p>Outside the current catalog. Use the section link above to return.</p>'
  document.title = label(r) + ' — RedBrowser'
  return `<section class="detail"><h1>${h(label(r))}</h1>${r.detail ? '<p>' + h(r.detail) + '</p>' : ''}
 ${profile(records(), [r])}
 <div class="line">${saveButton(r)}<button class="btn" id="cite">Copy reference</button>${external(original(r), 'Open ' + (k === 'history' ? 'original source' : catalogs[k][1]))}
 ${k === 'robotics' ? external('https://arxiv.org/pdf/' + encodeURIComponent(r.id), 'Read PDF') : ''}
 ${aiTable ? link('ai', { view: 'compare', set: k, left: r.id }, 'Compare →') + link('ai', { set: k, org: r.org }, 'More by ' + r.org) : ''}</div>
 ${pairs(r)}</section>${related(r)}`
}
let picks = [params.get('left'), params.get('right')]
function comparison() {
  const rows = records(),
    ids = rows.map((r) => r.id).sort()
  if (rows.length < 2) return '<p>Two listings required.</p>'
  if (!ids.includes(picks[0])) picks[0] = rows[0].id
  if (!ids.includes(picks[1]) || picks[0] === picks[1]) picks[1] = rows.find((r) => r.id !== picks[0]).id
  const selected = picks.map((id) => rows.find((r) => r.id === id))
  return `${k === 'api' ? calculator(selected) : profile(rows, selected)}<div class="columns">${picks
    .map((id, i) => {
      const r = rows.find((x) => x.id === id)
      return `<div class="choice"><select data-choice="${i}" aria-label="Model ${i + 1}">${opts(
        ids.filter((x) => x !== picks[1 - i]),
        id,
      )}</select>${pairs(r)}<div class="line">${saveButton(r)}<a href="${target(r)}">Full record →</a></div></div>`
    })
    .join('')}</div>`
}
function publishers() {
  const counts = new Map()
  for (const r of records()) counts.set(r.org, (counts.get(r.org) || 0) + 1)
  return [...counts]
    .sort((a, b) => b[1] - a[1])
    .map(
      ([name, count]) =>
        `<div class="pair">${link('ai', { set: k, org: name }, name)}<span>${count} listings</span></div>`,
    )
    .join('')
}
const descriptions = {
  bench: 'Open LLM v2 · March 2025 archive · Normalized scores',
  hub: 'Top 100 by rolling 30-day downloads.',
  api: 'USD per million tokens. Extra fees may apply. A dash means the rate is variable or unavailable.',
  history: 'Selected AI milestones since 2008. Each entry links to the evidence for its date.',
  health:
    'Registry updates · Estimated or actual enrollment. Status does not establish treatment outcomes.',
  robotics: 'cs.RO · Includes cross-listed papers and unreviewed preprints.',
  search: 'Search across the current catalogs and selected history.',
  saved: 'Bookmarks stay in this browser. Filter by topic or search your saved records.',
}
function sourcePage() {
  const lines = [
    [
      'Open LLM Leaderboard v2 · Archive',
      'https://huggingface.co/datasets/open-llm-leaderboard/contents/tree/9c09a7cae43334062a82cb164f2ef255013dafa2',
      'March 2025 snapshot. Includes unflagged, named publisher/model entries marked Official Providers, original weights, bfloat16 and complete scores. The average and six normalized scores are from the leaderboard. Higher scores indicate better performance on that specific suite. Parameter counts are in billions.',
    ],
    [
      'Score normalization',
      'https://huggingface.co/docs/leaderboards/open_llm_leaderboard/normalization',
      'The suite accounts for random guessing where applicable. Rankings only cover the indexed sample. The price plot uses a log(1+x) horizontal scale. Histograms exclude unknown values.',
    ],
    [
      'Hugging Face',
      'https://huggingface.co/docs/hub/models-download-stats',
      'Rankings cover 100 public repositories. Downloads are rolling counts and can include repeat requests. Repository creation can precede or follow release.',
    ],
    [
      'OpenRouter',
      'https://openrouter.ai/api/v1/models',
      'Catalog prompt and completion prices are converted to USD per million tokens. Listings can overlap with Hugging Face. Compare within one catalog at a time.',
    ],
    [
      'ClinicalTrials.gov',
      'https://clinicaltrials.gov/data-api/about-api',
      'The latest 50 study updates include registry status, sponsor, phase and available country data. A posted update may describe an earlier change.',
    ],
    [
      'arXiv',
      'https://arxiv.org/list/cs.RO/recent',
      'The robotics catalog includes cross-listed papers. The primary subject can be outside robotics. Open a record for full author names and a direct PDF.',
    ],
    [
      'AI history',
      '/ai?set=history',
      'A curated selection of published milestones. Dates reflect events or source publication, as described in each record. This is an incomplete historical sample.',
    ],
  ]
  return `<div class="sources"><h1>Sources</h1><p>Each section checks its own source. A dated snapshot remains available when a refresh fails. Cross-topic search uses the bundled snapshots. Saved records can include older copies.</p>${lines.map(([name, u, text]) => `<section><a href="${u}">${name} →</a><p>${text}</p></section>`).join('')}</div>`
}
function controls() {
  const rows = records()
  const groups = unique(
    rows.map((r) => (multi ? catalogs[r.key][0] : r.group || r.tag || r.organization)),
  )
  const second = unique(rows.flatMap((r) => r.countries || r.authors || []))
  const title = multi
    ? 'All catalogs'
    : k === 'hub'
      ? 'All tasks'
      : k === 'bench'
        ? 'All architectures'
        : k === 'api'
          ? 'All modalities'
          : k === 'health'
            ? 'All statuses'
            : k === 'robotics'
              ? 'All subjects'
              : 'All organizations'
  const placeholder =
    {
      health: 'Study, condition, sponsor or NCT ID',
      robotics: 'Title, author or arXiv ID',
      bench: 'Model or architecture',
      history: 'Company, event or date',
      search: 'Search models, trials and papers',
      saved: 'Search saved records',
    }[k] || 'Model or publisher'
  return `<div id="visuals"></div><div class="controls">
 ${k === 'bench' ? '<select id="metric" aria-label="Rank by"><option value="">Average score</option>' + opts(metrics, metrics[metric]) + '</select>' : ''}
 <input id="q" type="search" maxlength="180" aria-label="Search" placeholder="${placeholder}" value="${h(query)}">
 <select id="group" aria-label="${title}"><option value="">${title}</option>${opts(groups, filter)}</select>
 ${!multi && second.length ? `<select id="extra" aria-label="Secondary filter"><option value="">${k === 'health' ? 'All countries' : 'All authors'}</option>${opts(second, extra)}</select>` : ''}
 ${k === 'history' ? `<label>From <input type="date" id="since" value="${h(since)}"></label><label>To <input type="date" id="until" value="${h(until)}"></label>` : ''}
 <button class="btn" id="reset">Reset</button><button class="btn end" id="export">Export JSON ↓</button></div>
 <div class="line"><span class="note">${descriptions[k]}</span><span id="total" class="meta" aria-live="polite"></span></div><div id="result"></div>`
}
function tabs() {
  if (section !== 'ai') return ''
  return `<div class="tabs">${['hub', 'bench', 'api', 'history'].map((x) => link('ai', { set: x }, catalogs[x][0], k === x && !view && !org)).join('')}
 ${['publishers', 'compare'].map((x) => link('ai', { view: x, set: aiTable ? k : 'hub' }, x === 'compare' ? 'Compare' : 'Publishers', view === x)).join('')}</div>
 ${view ? `<div class="line">${link('ai', { view, set: 'hub' }, 'Hugging Face', k === 'hub')}${link('ai', { view, set: 'api' }, 'OpenRouter', k === 'api')}${link('ai', { view, set: 'bench' }, 'Benchmarks', k === 'bench')}</div>` : ''}`
}
function render() {
  const focused = document.activeElement,
    caret = focused?.selectionStart
  const title =
    org ||
    (section === 'ai'
      ? view === 'compare'
        ? 'Compare models'
        : view === 'publishers'
          ? 'Publishers'
          : k === 'hub'
            ? 'AI models'
            : catalogs[k][0]
      : titles[section])
  const back =
    (focusID || org) && !multi
      ? link(section, { set: k }, catalogs[k][0])
      : '<a href="/">Research index</a>'
  const state =
    (focusID && book.has(k + ':' + focusID) && !records().some((r) => String(r.id) === focusID)
      ? 'Saved copy · ' + (book.get(k + ':' + focusID)?.retrieved?.slice(0, 10) || 'date unavailable')
      : '') ||
    states.get(k) ||
    (multi
      ? 'Latest snapshot · ' +
        [...data.values()]
          .map((rs) => rs[0]?.retrieved || '')
          .sort()
          .at(-1)
          ?.slice(0, 10)
      : '')
  const warning = multi && states.size < sets.length ? 'Some catalogs are unavailable.' : ''
  const heading = `<div class="eyebrow">${back}</div><div class="bar">${focusID ? '' : '<h1>' + h(title) + '</h1>'}<span class="meta">${h(state)}</span></div>`
  const panel = focusID
    ? detail()
    : view === 'compare'
      ? comparison()
      : view === 'publishers'
        ? publishers()
        : controls()
  main.innerHTML =
    heading +
    (warning || storageNotice ? '<p class="warning">' + h(storageNotice || warning) + '</p>' : '') +
    (focusID ? '' : tabs()) +
    panel
  if ($('#result')) results()
  if (focused?.id === 'q' && $('#q')) {
    $('#q').focus({ preventScroll: true })
    $('#q').setSelectionRange(caret, caret)
  }
}
function changeQuery() {
  page = 0
  saveFilters()
  results()
}
main.oninput = (e) => {
  if (e.target.id === 'q') {
    query = e.target.value
    changeQuery()
  }
}
main.onchange = (e) => {
  const t = e.target
  if (t.hasAttribute('data-choice')) {
    picks[t.dataset.choice] = t.value
    history.replaceState(null, '', url('ai', { view, set: k, left: picks[0], right: picks[1] }))
    render()
    return
  }
  if (!$('#result')) return
  if (t.id === 'metric') {
    metric = metrics.indexOf(t.value)
    sort = metric === -1 ? 'avg' : 's' + metric
    sign = -1
  }
  filter = $('#group').value
  extra = $('#extra')?.value || ''
  since = $('#since')?.value || ''
  until = $('#until')?.value || ''
  page = 0
  saveFilters()
  results()
}
main.onclick = (e) => {
  const button = e.target.closest('button')
  if (!button) return
  const d = button.dataset
  if (d.scope) {
    filter = filter === catalogs[d.scope][0] ? '' : catalogs[d.scope][0]
    $('#group').value = filter
    changeQuery()
    return
  }
  if (button.id === 'cite') {
    const row = records().find((r) => String(r.id) === focusID) || book.get(k + ':' + focusID)
    navigator.clipboard
      .writeText(citation(row, original(row)))
      .then(() => toast('Reference copied'))
      .catch(() => toast('Clipboard unavailable'))
  } else if (d.save) {
    if (book.has(d.save)) book.delete(d.save)
    else {
      const row = (section ? records() : allRows()).find((x) => idOf(x) === d.save)
      if (row) book.set(d.save, row)
    }
    try {
      localStorage.setItem('redbrowser.saved.2', JSON.stringify([...book]))
    } catch {
      storageNotice = 'Saved for this session only.'
    }
    countSaved()
    toast(storageNotice || (book.has(d.save) ? 'Saved on this device' : 'Removed from Saved'))
    if (section) render()
    else updates()
    Array.from(main.querySelectorAll('[data-save]'))
      .find((b) => b.dataset.save === d.save)
      ?.focus({ preventScroll: true })
  } else if (d.sort) {
    sign = sort === d.sort ? -sign : ['input', 'output', 'name', 'tag'].includes(d.sort) ? 1 : -1
    sort = d.sort
    if (k === 'bench' && (d.sort === 'avg' || d.sort.startsWith('s'))) {
      metric = d.sort === 'avg' ? -1 : Number(d.sort[1])
      $('#metric').value = metrics[metric] || ''
    }
    page = 0
    saveFilters()
    results()
  } else if (d.page) {
    page += Number(d.page)
    results()
    saveFilters()
    $('.controls').scrollIntoView()
  } else if (button.id === 'reset') {
    query = filter = extra = since = until = ''
    metric = -1
    page = 0
    sort = k === 'hub' ? 'downloads' : k === 'api' ? 'day' : k === 'bench' ? 'avg' : 'date'
    sign = -1
    render()
    changeQuery()
  } else if (button.id === 'export') {
    const a = document.createElement('a')
    const records = filtered().map((r) => ({ ...r, source: original(r) }))
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify({ records }, null, 2)], { type: 'application/json' }),
    )
    a.download = 'redbrowser-' + k + '.json'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 2000)
  }
}
async function load(key, live = false) {
  const response = await fetch(live ? '/api/catalog?source=' + key : '/' + key + '.json', {
    signal: AbortSignal.timeout(15000),
  })
  if (!response.ok) throw Error('Unavailable')
  const payload = await response.json()
  const rows = key === 'history' ? payload : payload.rows
  if (!Array.isArray(rows) || !rows.length || rows.length < (data.get(key)?.length || 0) * 0.8)
    throw Error('Incomplete')
  const at = key === 'history' ? null : payload.at
  if (
    live &&
    focusID &&
    data.get(key)?.some((r) => String(r.id) === focusID) &&
    !rows.some((r) => String(r.id) === focusID)
  )
    throw Error('Record outside refreshed sample')
  if (live && at < data.get(key)?.[0]?.retrieved) throw Error('Stale')
  data.set(
    key,
    rows.map((r) => ({ ...r, key, retrieved: at })),
  )
  states.set(
    key,
    catalogs[key][1] +
      (at ? ' · ' + at.slice(0, 16).replace('T', ' ') + ' UTC · ' + (live ? 'API' : 'snapshot') : ''),
  )
}
let feedField = 'all',
  feedLimit = 6
const allRows = () => sets.flatMap((key) => data.get(key) || [])
const recordDates = {
  hub: 'Repository created',
  api: 'API listing',
  health: 'Study updated',
  robotics: 'Paper submitted',
}
function updates() {
  const rows = recent(allRows(), feedField)
  $('#feed').innerHTML =
    rows
      .slice(0, feedLimit)
      .map(
        (r) => `<article class="item">
    <time class="date">${h(day(r))}</time>
    <span class="badge">${h(recordDates[r.key])}</span>
    <div><h3><a href="${target(r)}">${h(label(r))}</a></h3><small>${h(by(r))} · ${h(catalogs[r.key][1])}</small></div>
    ${saveButton(r)}</article>`,
      )
      .join('') ||
    '<p class="blank">No indexed updates in this section. Check the source page for coverage.</p>'
  $('#more').hidden = rows.length <= feedLimit
}
function directory() {
  const dates = allRows()
    .filter((r) => r.key !== 'bench')
    .map((r) => r.retrieved?.slice(0, 10))
    .filter(Boolean)
    .sort()
  $('#coverage').textContent = allRows().length.toLocaleString('en-US') + ' records'
  $('#asof').textContent =
    states.size < sets.length
      ? 'Partial index'
      : dates[0] === dates.at(-1)
        ? new Date(dates[0]).toLocaleDateString('en-GB', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
            timeZone: 'UTC',
          })
        : 'View snapshot dates'
  directoryVisuals()
  $('.latest .filters').onclick = (e) => {
    if (!e.target.dataset.field) return
    feedField = e.target.dataset.field
    feedLimit = 6
    for (const button of document.querySelectorAll('.latest .filters button'))
      button.setAttribute('aria-pressed', button === e.target)
    updates()
  }
  $('#more').onclick = () => {
    feedLimit += 6
    updates()
  }
  updates()
}
function countSaved() {
  $('#count').textContent = book.size
  $('#count').hidden = !book.size
}
let messageTimer
function toast(text) {
  clearTimeout(messageTimer)
  $('#message').textContent = text
  $('#message').hidden = false
  messageTimer = setTimeout(() => {
    $('#message').hidden = true
  }, 3000)
}
const finder = $('#finder'),
  search = finder.querySelector('input')
const suggestions = $('.suggestions')
let snapshots
function bundled() {
  return (snapshots ??= Promise.allSettled(sets.map((key) => (data.has(key) ? null : load(key)))))
}
function suggest() {
  const q = search.value.trim()
  const rows = q ? lookup(allRows(), q) : recent(allRows(), 'all')
  suggestions.innerHTML =
    `<div class="kicker">${q ? rows.length + ' matches' : 'Latest records'}</div>` +
    rows
      .slice(0, 6)
      .map(
        (r) =>
          `<a href="${target(r)}"><span>${h(label(r))}</span><small>${h(catalogs[r.key][0])}</small></a>`,
      )
      .join('')
  if (!rows.length) suggestions.innerHTML += '<p>Try a different name, author or keyword.</p>'
  $('.all').href = q ? url('search', { q }) : '/search'
}
async function openSearch() {
  if (!finder.open) finder.showModal()
  search.focus()
  search.select()
  suggestions.textContent = 'Searching catalogs…'
  await bundled()
  suggest()
}
search.oninput = suggest
finder.onclick = (e) => {
  if (e.target === finder || e.target.id === 'close') finder.close()
}
$('.utils a').onclick = (e) => {
  if (e.ctrlKey || e.metaKey || e.shiftKey) return
  e.preventDefault()
  openSearch()
}
document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault()
    openSearch()
  } else if (
    e.key === '/' &&
    !e.ctrlKey &&
    !e.metaKey &&
    !e.altKey &&
    !e.target.matches('input,select,textarea,[contenteditable]')
  ) {
    e.preventDefault()
    const input = $('.query input') || $('#q')
    if (!finder.open && input) input.focus()
    else openSearch()
  }
})
countSaved()
function saveFilters() {
  const next = new URL(location.href)
  for (const [key, val] of Object.entries({
    q: query,
    metric: metrics[metric],
    filter,
    extra,
    since,
    until,
    page: page ? String(page + 1) : '',
    sort: aiTable ? sort : '',
    dir: aiTable ? String(sign) : '',
  })) {
    if (val) next.searchParams.set(key, val)
    else next.searchParams.delete(key)
  }
  history.replaceState(null, '', next)
}

async function start() {
  if (!section) {
    await bundled()
    directory()
    return
  }
  if (section === 'sources') {
    main.innerHTML = sourcePage()
    return
  }
  if (multi) {
    await bundled()
    render()
    if (section === 'search' && !query) $('#q').focus()
    return
  }
  try {
    await load(k)
    render()
  } catch {}
  if (!['bench', 'history'].includes(k)) {
    try {
      await load(k, true)
    } catch {
      if (states.has(k)) states.set(k, states.get(k) + ' · offline copy')
    }
  }
  if (!data.has(k)) throw Error()
  render()
}
start().catch((error) => {
  console.error(error.stack)
  main.innerHTML = '<p class="warning">Could not open this catalog. Reload to retry.</p>'
})
function directoryVisuals() {
  for (const [field, key, title] of [
    ['ai', 'hub', 'ranked models'],
    ['health', 'health', 'clinical studies'],
    ['robotics', 'robotics', 'papers'],
  ]) {
    const rows = data.get(key) || []
    const el = $('#mini-' + field)
    if (!rows.length) {
      el.textContent = 'Snapshot unavailable'
      continue
    }
    const counts = groups(rows, (r) => (field === 'ai' ? r.tag : r.group)).slice(0, 6)
    const name =
      field === 'ai' ? 'Model tasks' : field === 'health' ? 'Registry status' : 'Primary subjects'
    const glyph = counts
      .map(
        ([k, n]) =>
          '<b style="height:' +
          Math.max(2, (19 * n) / counts[0][1]) +
          'px" title="' +
          h(k) +
          ' · ' +
          n +
          '"></b>',
      )
      .join('')
    el.innerHTML =
      '<span>' +
      rows.length +
      ' ' +
      title +
      '</span><span class="spark" aria-label="' +
      name +
      '" title="' +
      name +
      '">' +
      glyph +
      '</span>'
  }
  const show = (key) => {
    const rows = data.get(key) || []
    const path = ['bench', 'api'].includes(key) ? 'ai?set=' + key : key
    $('#overview').innerHTML = rows.length
      ? charts(key, rows) +
        '<div class="chartnote"><small>' +
        h(catalogs[key][1]) +
        ' · ' +
        h(rows[0].retrieved?.slice(0, 10)) +
        (key === 'bench' ? ' archive' : ' snapshot') +
        '</small><a href="/' +
        path +
        '">Explore ' +
        h(catalogs[key][0]) +
        ' →</a></div>'
      : '<p class="warning">Snapshot unavailable.</p>'
    for (const b of document.querySelectorAll('[data-chart]'))
      b.setAttribute('aria-pressed', b.dataset.chart === key)
  }
  $('.explorer .filters').onclick = (e) => {
    if (e.target.dataset.chart) show(e.target.dataset.chart)
  }
  show('bench')
}
let volumes = [1000000, 250000]
function calculator(selected) {
  return (
    '<section class="calculator"><h3>Token cost</h3><div class="line">' +
    ['Input tokens', 'Output tokens']
      .map(
        (name, i) =>
          '<label>' +
          name +
          '<input data-amount="' +
          i +
          '" type="number" min="0" max="100000000000" step="1" required value="' +
          volumes[i] +
          '"></label>',
      )
      .join('') +
    '</div><div id="estimates">' +
    costs(selected) +
    '</div><small>USD · Text tokens only. Extra charges excluded.</small></section>'
  )
}
function costs(selected) {
  const values = selected.map((r) => estimate(r, ...volumes))
  const max = Math.max(...values.filter(Number.isFinite), 0.0000001)
  return selected
    .map(
      (r, i) =>
        '<div class="hbar"><span>' +
        h(r.name) +
        '</span><div><b style="width:' +
        (100 * (values[i] || 0)) / max +
        '%"></b></div><strong>' +
        money(values[i]) +
        '</strong></div>',
    )
    .join('')
}
main.addEventListener('input', (e) => {
  if (!e.target.hasAttribute('data-amount')) return
  const fields = [...document.querySelectorAll('[data-amount]')]
  if (fields.some((field) => !field.validity.valid)) {
    $('#estimates').textContent = 'Enter non-negative whole token counts.'
    return
  }
  volumes = fields.map((input) => input.valueAsNumber)
  $('#estimates').innerHTML = costs(picks.map((id) => records().find((r) => r.id === id)))
})
main.addEventListener('pointerover', (e) => {
  const dot = e.target.closest('[data-value]')
  if (dot) dot.closest('.scatter').querySelector('.readout').textContent = dot.dataset.value
})
