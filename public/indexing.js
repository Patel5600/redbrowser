// All views share the same tokenization and ranking. Dates use the source's own meaning.
export const recordTitle = (r) => r.name || r.title || r.entity + ' — ' + r.event
export const recordDay = (r) => r.day || r.date || ''
export const recordKey = (r) => r.key + ':' + r.id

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
        r.organization,
        r.model,
        r.detail,
        r.features,
        r.license,
        r.scope,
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
export function estimate(model, input, output) {
  if (![model.input, model.output, input, output].every((n) => Number.isFinite(n) && n >= 0)) return null
  return (model.input * input + model.output * output) / 1e6
}
export function citation(row, source) {
  const author = row.by || row.org || row.organization
  return [author, recordTitle(row), recordDay(row) ? '(' + recordDay(row) + ')' : '', source]
    .filter(Boolean)
    .join(' · ')
}
