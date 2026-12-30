// Run node pages.js to regenerate the small static documents after shell edits.
import { writeFile } from 'node:fs/promises'

const pages = {
  '': 'Research index',
  ai: 'Artificial Intelligence',
  health: 'Health',
  robotics: 'Robotics',
  search: 'Search',
  saved: 'Saved',
  sources: 'Sources & methodology',
}
const icon = (content) =>
  '<svg width="20" height="20" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
  content +
  '</svg>'
const search = icon('<circle cx="10.5" cy="10.5" r="7.5"/><path d="m16 16 5 5"/>')
const arrow = icon('<path d="M4 12h16m-7-7 7 7-7 7"/>')
const bookmark = icon('<path d="M5 4a1.5 1.5 0 0 1 1.5-1.5h11A1.5 1.5 0 0 1 19 4v17l-7-4-7 4z"/>')
const art = icon('<path d="M5 19 19 5M6 5h13v13"/>')
const sections = [
  ['ai', 'Models', 'Models', 'Benchmarks', 'Pricing'],
  ['health', 'Studies', 'Trials', 'Recruiting'],
  ['robotics', 'Papers', 'Papers', 'cs.RO'],
]
function directory() {
  return `<section class="hero" aria-labelledby="title">
   <div class="visual"><canvas aria-hidden="true"></canvas><button id="motion" aria-label="Pause animation" hidden></button></div>
   <div class="intro">
    <a class="edition" href="/sources"><i></i><span id="coverage">Public catalogs</span><span class="divider"></span><span id="asof">Source notes</span></a>
    <h1 id="title">Research index<span>.</span></h1>
    <p>Explore AI models, clinical trials and robotics papers.</p>
    <form action="/search" class="query" role="search">
      ${search}<input name="q" type="search" placeholder="Search the index…" aria-label="Search all sections" maxlength="180" autocomplete="off" required />
      <kbd>/</kbd><button aria-label="Submit search">${arrow}</button>
    </form>
    <div class="examples">Try <a href="/search?q=Llama">Llama</a><a href="/search?q=diabetes">Diabetes</a><a href="/search?q=humanoid">Humanoid robots</a></div>
   </div>
  </section>
  <section class="directory" aria-label="Browse by field">
   ${sections
     .map(([key, desc, ...links], idx) => {
       const targets = {
         ai: ['/ai', '/ai?set=bench', '/ai?set=api'],
         health: ['/health', '/health?filter=recruiting'],
         robotics: ['/robotics', '/robotics?filter=cs.RO'],
       }
       return `<article class="topic ${key}">
      <a class="cover" href="/${key}">
        <div class="illustration"><div class="plate"></div><span class="num">0${idx + 1}</span>${art}</div>
        <h2>${pages[key]}</h2><div class="micro" id="mini-${key}">${desc}</div>
      </a>
      <div class="paths">${links.map((label, i) => `<a href="${targets[key][i]}">${label}</a>`).join('')}</div>
     </article>`
     })
     .join('')}
  </section>
  <section class="explorer">
    <div class="newsbar"><h2>Chart explorer</h2><div class="filters" aria-label="Select charts">
      <button data-chart="bench" aria-pressed="true">Benchmarks</button><button data-chart="api" aria-pressed="false">Pricing</button><button data-chart="health" aria-pressed="false">Health</button><button data-chart="robotics" aria-pressed="false">Robotics</button>
    </div></div>
    <div id="overview"></div>
  </section>
  <section class="latest" aria-labelledby="updates">
   <div class="newsbar"><h2 id="updates">Latest updates</h2><div class="filters" aria-label="Filter updates">
     ${['All', 'AI', 'Health', 'Robotics'].map((name, i) => `<button data-field="${['all', 'ai', 'health', 'robotics'][i]}" aria-pressed="${!i}">${name}</button>`).join('')}
   </div></div>
   <div id="feed" aria-live="polite">Opening the latest index…</div>
   <button class="btn" id="more" hidden>Show more ${icon('<path d="M12 5v14M5 12h14"/>')}</button>
  </section>`
}
for (const [key, title] of Object.entries(pages)) {
  const link = (id, label) =>
    `<a href="/${id}"${key === id ? ' class="active" aria-current="page"' : ''}>${label}</a>`
  const body = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="description" content="Search and compare AI models, explore clinical trial updates and read robotics papers with direct links to public sources.">
  <title>${title} — RedBrowser</title>
  <link rel="icon" href="/mark.svg">
  <link rel="preload" href="/inter.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="/style.css">
  <script defer src="/routes.js"></script>
${key ? '' : '  <script defer src="/figures.js"></script>'}
  <script type="module" src="/app.js"></script>
</head>
<body class="${key || 'home'}-page">
 <a class="skip" href="#main">Skip to content</a>
 <header>
  <div class="wrap mast">
    <a class="brand" href="/"><img src="/mark.svg" width="28" height="30" alt="">RedBrowser</a>
    <nav aria-label="Main">${link('', 'Index')}${link('ai', 'AI')}${link('health', 'Health')}${link('robotics', 'Robotics')}</nav>
    <div class="utils">
      <a href="/search" aria-label="Search" title="Search (Ctrl K)">${search}</a>
      <a href="/saved" ${key === 'saved' ? 'aria-current="page"' : ''}>${bookmark}Saved<span id="count" hidden></span></a>
    </div>
  </div>
 </header>
 <main class="wrap" id="main">
  ${key ? `<p class="waiting" role="status">Opening ${title}…</p>` : directory()}
 </main>
 <footer class="wrap"><a href="/">RedBrowser</a><a href="/sources">Sources &amp; methodology ${art}</a></footer>
 <dialog id="finder" aria-label="Search RedBrowser">
   <form action="/search" role="search">${search}<input type="search" placeholder="Search all catalogs…" aria-label="Find a record" name="q" autocomplete="off" maxlength="180" required><button id="close" type="button">Esc</button></form>
   <div class="suggestions"></div>
   <a class="all" href="/search">Advanced search ${arrow}</a>
 </dialog>
 <div id="message" role="status" hidden></div>
</body>
</html>
`
  await writeFile('public/' + (key || 'index') + '.html', body)
}
