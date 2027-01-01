import { validate } from '../lib/validate.js'
const url = 'https://raw.githubusercontent.com/Patel5600/redbrowser/main/public/pack.json'
export async function latest(request = fetch) {
  const res = await request(url, { redirect: 'error', signal: AbortSignal.timeout(9000) })
  if (!res.ok) throw Error('Data unavailable')
  const chunks = []
  let size = 0
  for await (const c of res.body) {
    size += c.length
    if (size > 4000000) throw Error('Oversized data')
    chunks.push(c)
  }
  return validate(JSON.parse(Buffer.concat(chunks).toString()))
}
export default async function catalog(req, res) {
  const source = req.query.source
  if (req.method !== 'GET' || !['hub', 'api', 'eci', 'runs', 'all'].includes(source))
    return res.status(400).json({ error: 'Unknown AI source' })
  try {
    const pack = await latest()
    res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=900, stale-while-revalidate=1800')
    return res.status(200).json(source === 'all' ? pack : { at: pack.at, rows: pack[source] })
  } catch {
    return res.status(503).json({ error: 'Use the bundled AI index' })
  }
}
