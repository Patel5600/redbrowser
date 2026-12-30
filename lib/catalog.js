import { sectionRows } from './sections.js'
export const sources = {
  health:
    'https://clinicaltrials.gov/api/v2/studies?sort=LastUpdatePostDate:desc&pageSize=50&fields=NCTId,BriefTitle,OverallStatus,LastUpdatePostDate,LeadSponsorName,StudyType,Condition,Phase,EnrollmentCount,EnrollmentType,StartDate,LocationCountry',
  robotics:
    'https://export.arxiv.org/api/query?search_query=cat:cs.RO&sortBy=submittedDate&sortOrder=descending&max_results=50',
  hub: 'https://huggingface.co/api/models?sort=downloads&limit=100',
  api: 'https://openrouter.ai/api/v1/models',
}
function number(v) {
  return (typeof v === 'number' || (typeof v === 'string' && v.trim())) && Number.isFinite(+v) && +v >= 0
    ? +v
    : null
}
function price(value) {
  const n = number(value)
  return n === null ? null : Number((n * 1e6).toPrecision(10))
}
export function parse(source, body) {
  const hub = source === 'hub',
    rows = hub ? body : body.data
  const seen = new Set()
  if (!Array.isArray(rows) || rows.length < 100) throw Error('Incomplete response')
  return rows.map((r) => {
    const id = r.id
    if (typeof id !== 'string' || !id || id.length > 220 || seen.has(id) || r.private)
      throw Error('Invalid model ID')
    seen.add(id)
    const org = id.split('/')[0],
      date = hub ? r.createdAt : r.created * 1000
    if (!date || !Number.isFinite(Date.parse(new Date(date).toISOString()))) throw Error('Invalid date')
    const model = { id, org, day: new Date(date).toISOString().slice(0, 10) }
    if (hub) {
      if (!Number.isSafeInteger(r.downloads) || r.downloads < 0) throw Error('Missing downloads')
      return {
        ...model,
        name: id.split('/').pop(),
        tag: r.pipeline_tag || 'Unclassified',
        downloads: r.downloads,
        likes: number(r.likes),
        license: r.tags?.find((x) => x.startsWith('license:'))?.slice(8) || 'Unlisted',
      }
    }
    if (!r.pricing || !r.name) throw Error('Missing metadata')
    return {
      ...model,
      features: r.supported_parameters || [],
      name: r.name.replace(/^[^:]+: /, ''),
      tag: r.architecture?.modality || 'Unclassified',
      context: number(r.context_length),
      input: price(r.pricing.prompt),
      output: price(r.pricing.completion),
    }
  })
}
export async function collect(source) {
  const response = await fetch(sources[source], {
    redirect: 'error',
    signal: AbortSignal.timeout(12000),
  })
  if (!response.ok) throw Error('Upstream ' + response.status)
  const pieces = []
  let size = 0
  for await (const part of response.body) {
    size += part.length
    if (size > 8000000) throw Error('Response too large')
    pieces.push(part)
  }
  const raw = Buffer.concat(pieces).toString('utf8')
  const rows = ['health', 'robotics'].includes(source)
    ? sectionRows(source, raw)
    : parse(source, JSON.parse(raw))
  return { at: new Date().toISOString(), rows }
}
