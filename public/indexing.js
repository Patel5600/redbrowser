// All views share the same tokenization and ranking. Dates use the source's own meaning.
export const recordTitle = (r) => r.name || r.title || r.entity + ' — ' + r.event
export const recordDay = (r) => r.day || r.date || ''
export const recordKey = (r) => r.key + ':' + r.id
export const fieldOf = (r) => (['hub', 'api', 'history'].includes(r.key) ? 'ai' : r.key)
const searchable = (value) =>
  String(value ?? '')
    .normalize('NFKD')
    .toLowerCase()
    .replace(/\p{M}/gu, '')
    .replace(/[-_.\/]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
export function lookup(rows, query) {
  const text = searchable(query)
  if (!text) return rows.slice()
  const terms = [...new Set(text.split(' '))]
  const hits = []
  for (const r of rows) {
    const title = searchable(recordTitle(r))
    const haystack = searchable(
      [
        r.id,
        title,
        r.org,
        r.by,
        r.tag,
        r.group,
        r.organization,
        r.conditions,
        r.countries,
        r.authors,
        r.detail,
        r.features,
        r.license,
        r.scope,
        r.phase,
        r.note,
        recordDay(r),
      ]
        .flat()
        .join(' '),
    )
    if (!terms.every((t) => haystack.includes(t))) continue
    let score =
      title === text || searchable(r.id) === text
        ? 50
        : title.startsWith(text)
          ? 20
          : title.includes(text)
            ? 10
            : 0
    for (const t of terms) if (title.includes(t)) score++
    hits.push({ score, r })
  }
  return hits.sort((a, b) => b.score - a.score).map((x) => x.r)
}
export function recent(rows, field) {
  return rows
    .filter((r) => !['bench', 'history'].includes(r.key) && (field === 'all' || fieldOf(r) === field))
    .sort((a, b) => recordDay(b).localeCompare(recordDay(a)))
}
export function estimate(model, input, output) {
  if (![model.input, model.output, input, output].every((n) => Number.isFinite(n) && n >= 0)) return null
  return (model.input * input + model.output * output) / 1e6
}
export function citation(row, source) {
  const author = row.authors?.join(', ') || row.by || row.org || row.organization
  return [author, recordTitle(row), recordDay(row) ? '(' + recordDay(row) + ')' : '', source]
    .filter(Boolean)
    .join(' · ')
}
