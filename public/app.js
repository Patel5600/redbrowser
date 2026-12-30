'use strict'
const $ = (s) => document.querySelector(s),
  main = $('main')
const h = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';')
const params = new URLSearchParams(location.search),
  section = location.pathname.slice(1)
const catalogs = {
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
    ? ['api', 'history'].includes(params.get('set'))
      ? params.get('set')
      : 'hub'
    : section
const view =
  ['compare', 'publishers'].includes(params.get('view')) && ['hub', 'api'].includes(k)
    ? params.get('view')
    : ''
const org = params.get('org'),
  focusID = params.get('id')
const data = new Map(),
  states = new Map()
const idOf = (r) => r.key + ':' + r.id
const label = (r) => r.name || r.title || r.entity + ' — ' + r.event
const day = (r) => r.day || r.date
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
  filter = '',
  extra = '',
  since = '',
  until = '',
  page = 0
let sort = k === 'hub' ? 'downloads' : k === 'api' ? 'day' : 'date',
  sign = -1
const aiTable = k === 'hub' || k === 'api'
const columns =
  k === 'hub'
    ? { name: 'Model', downloads: 'Downloads · 30d', likes: 'Likes', tag: 'Task', day: 'Created' }
    : {
        name: 'API model',
        input: 'Input / 1M',
        output: 'Output / 1M',
        context: 'Context',
        day: 'Listed',
      }
const values = (r, c) =>
  ['input', 'output'].includes(c)
    ? money(r[c])
    : ['downloads', 'likes', 'context'].includes(c)
      ? num(r[c])
      : h(r[c])
function filtered() {
  const terms = query.toLowerCase().trim().split(/\s+/)
  const xs = records().filter((r) => {
    if (org && org !== r.org) return false
    if (filter && filter !== (multi ? catalogs[r.key][0] : r.group || r.tag || r.organization))
      return false
    if (extra && !(r.countries || r.authors || []).includes(extra)) return false
    if ((since && day(r) < since) || (until && day(r) > until)) return false
    const text = Object.values(r).join(' ').toLowerCase()
    return terms.every((t) => text.includes(t))
  })
  if (multi) return xs
  return xs.sort((a, b) => {
    const x = a[sort],
      y = b[sort]
    if (x == null || y == null) return (x == null) - (y == null)
    return sign * (typeof x === 'number' ? x - y : x.localeCompare(y))
  })
}
function table(rows) {
  const head = Object.entries(columns)
    .map(
      ([c, title]) =>
        `<th><button data-sort="${c}">${title} ${sort === c ? (sign === 1 ? '↑' : '↓') : '↕'}</button></th>`,
    )
    .join('')
  return `<table class="table"><thead><tr><th></th>${head}</tr></thead><tbody>${rows
    .map(
      (r, i) =>
        `<tr><td>${saveButton(r)}</td><td><span class="rank">${page * 20 + i + 1}</span><a href="${target(r)}">${h(r.name)}</a><small>${h(r.org)}</small></td>${Object.keys(
          columns,
        )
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
  $('#total').textContent = xs.length + ' results'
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
 <div class="line">${saveButton(r)}${external(original(r), 'Open ' + (k === 'history' ? 'original source' : catalogs[k][1]))}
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
  return `<div class="columns">${picks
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
  hub: 'Top 100 repositories by rolling 30-day downloads. Open a model for its license and source.',
  api: 'USD per million tokens. Extra fees may apply. A dash means the rate is variable or unavailable.',
  history: 'Selected AI milestones since 2008. Each entry links to the evidence for its date.',
  health:
    '50 recent registry updates, ordered by posting date. Enrollment can be estimated or actual. Registry entries do not establish treatment outcomes.',
  robotics:
    '50 recent cs.RO submissions, including cross-listed papers. Dates refer to first submission. Preprints may be unreviewed.',
  search: 'Search across the current catalogs and selected history.',
  saved: 'Bookmarks stay in this browser. Filter by topic or search your saved records.',
}
function sourcePage() {
  const lines = [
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
      history: 'Company, event or date',
      search: 'Search models, trials and papers',
      saved: 'Search saved records',
    }[k] || 'Model or publisher'
  return `<div class="controls">
 <input id="q" type="search" maxlength="180" aria-label="Search" placeholder="${placeholder}" value="${h(query)}">
 <select id="group" aria-label="${title}"><option value="">${title}</option>${opts(groups, filter)}</select>
 ${!multi && second.length ? `<select id="extra" aria-label="Secondary filter"><option value="">${k === 'health' ? 'All countries' : 'All authors'}</option>${opts(second, extra)}</select>` : ''}
 ${k === 'history' ? `<label>From <input type="date" id="since" value="${h(since)}"></label><label>To <input type="date" id="until" value="${h(until)}"></label>` : ''}
 <button class="btn" id="reset">Reset</button><button class="btn end" id="export">Export JSON ↓</button></div>
 <div class="line"><span class="note">${descriptions[k]}</span><span id="total" class="meta" aria-live="polite"></span></div><div id="result"></div>`
}
function tabs() {
  if (section !== 'ai') return ''
  return `<div class="tabs">${['hub', 'api', 'history'].map((x) => link('ai', { set: x }, catalogs[x][0], k === x && !view && !org)).join('')}
 ${['publishers', 'compare'].map((x) => link('ai', { view: x, set: k === 'api' ? 'api' : 'hub' }, x === 'compare' ? 'Compare' : 'Publishers', view === x)).join('')}</div>
 ${view ? `<div class="line">${link('ai', { view, set: 'hub' }, 'Hugging Face', k === 'hub')}${link('ai', { view, set: 'api' }, 'OpenRouter', k === 'api')}</div>` : ''}`
}
function render() {
  const focused = document.activeElement,
    caret = focused?.selectionStart
  const title = org || titles[section]
  const back =
    focusID || org ? link(section, { set: k }, '← ' + catalogs[k][0]) : '<a href="/">Research index</a>'
  const state =
    states.get(k) ||
    (multi
      ? 'Bundled catalogs · ' +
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
  if (focused?.id === 'q') {
    $('#q').focus({ preventScroll: true })
    $('#q').setSelectionRange(caret, caret)
  }
}
function changeQuery() {
  page = 0
  const u = new URL(location.href)
  if (query) u.searchParams.set('q', query)
  else u.searchParams.delete('q')
  history.replaceState(null, '', u)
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
  filter = $('#group').value
  extra = $('#extra')?.value || ''
  since = $('#since')?.value || ''
  until = $('#until')?.value || ''
  page = 0
  results()
}
main.onclick = (e) => {
  const button = e.target.closest('button')
  if (!button) return
  const d = button.dataset
  if (d.save) {
    if (book.has(d.save)) book.delete(d.save)
    else {
      const row = records().find((x) => idOf(x) === d.save)
      if (row) book.set(d.save, row)
    }
    try {
      localStorage.setItem('redbrowser.saved.2', JSON.stringify([...book]))
    } catch {
      storageNotice = 'Saved for this session only.'
    }
    render()
  } else if (d.sort) {
    sign = sort === d.sort ? -sign : ['input', 'output', 'name', 'tag'].includes(d.sort) ? 1 : -1
    sort = d.sort
    page = 0
    results()
  } else if (d.page) {
    page += Number(d.page)
    results()
    $('.controls').scrollIntoView()
  } else if (button.id === 'reset') {
    query = filter = extra = since = until = ''
    page = 0
    sort = k === 'hub' ? 'downloads' : k === 'api' ? 'day' : 'date'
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
async function start() {
  if (section === 'sources') {
    main.innerHTML = sourcePage()
    return
  }
  if (multi) {
    await Promise.allSettled(sets.map((x) => load(x)))
    render()
    if (section === 'search' && !query) $('#q').focus()
    return
  }
  try {
    await load(k)
    render()
  } catch {}
  if (k !== 'history') {
    try {
      await load(k, true)
    } catch {
      if (states.has(k)) states.set(k, states.get(k) + ' · offline copy')
    }
  }
  if (!data.has(k)) throw Error()
  render()
}
start().catch((error) => {console.error(error.stack)
  main.innerHTML = '<p class="warning">Could not open this catalog. Reload to retry.</p>'
})
