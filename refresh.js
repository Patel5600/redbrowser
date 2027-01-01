import { collect } from './lib/catalog.js'
import { validate } from './lib/validate.js'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { writeFile, readFile, rename } from 'node:fs/promises'
const file = 'public/pack.json'
const prev = await readFile(file, 'utf8')
  .then(JSON.parse)
  .catch((e) => {
    if (e.code !== 'ENOENT') throw e
  })
const [hub, api, epoch] = await Promise.all([
  collect('hub'),
  collect('api'),
  promisify(execFile)(process.platform === 'win32' ? 'python' : 'python3', ['-B', 'epoch.py'], {
    maxBuffer: 4e6,
    timeout: 65000,
  }).then(({ stdout }) => JSON.parse(stdout)),
])
const at = new Date().toISOString(),
  date = at.slice(0, 10)
const bundle = { version: 1, at, hub: hub.rows, api: api.rows, eci: epoch.rows, runs: epoch.runs }
const daily = { date },
  changes = {}
for (const key of ['hub', 'api', 'eci', 'runs']) {
  const seen = new Map(prev?.[key].map((r) => [r.id, r]))
  daily[key] = bundle[key].length
  if (prev) {
    const added = bundle[key].filter((r) => !seen.has(r.id))
    changes[key] = { added: added.length, sample: added.slice(0, 6).map((r) => r.id) }
  }
}
bundle.days = [...(prev?.days || []).filter((d) => d.date !== date), daily].slice(-31)
bundle.changes = changes
validate(bundle, prev)
console.log('Validated', daily)
await writeFile(file + '.tmp', JSON.stringify(bundle))
await rename(file + '.tmp', file)
