import { collect, sources } from './lib/catalog.js'
import { readFile, writeFile, rename } from 'node:fs/promises'
for (const key of Object.keys(sources)) {
  const file = 'public/' + key + '.json'
  try {
    const data = await collect(key)
    const prev = await readFile(file, 'utf8')
      .then(JSON.parse)
      .catch((e) => {
        if (e.code !== 'ENOENT') throw e
      })
    if (prev && data.rows.length < prev.rows.length * 0.8) throw Error('Large unexplained drop')
    const tmp = file + '.' + process.pid + '.tmp'
    await writeFile(tmp, JSON.stringify(data))
    await rename(tmp, file)
    console.log(key, data.at, data.rows.length)
  } catch (e) {
    console.error(key, e.message)
    process.exitCode = 1
  }
}
