import { collect, sources } from '../lib/catalog.js'
export default async function catalog(req, res) {
  const key = req.query.source
  if (req.method !== 'GET' || typeof key !== 'string' || !Object.hasOwn(sources, key))
    return res.status(400).json({ error: 'Expected GET with source hub, api, health or robotics' })
  try {
    const data = await collect(key)
    res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=21600, stale-while-revalidate=86400')
    res.status(200).json(data)
  } catch {
    res.status(503).json({ error: 'Source unavailable' })
  }
}
