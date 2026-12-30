const entities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }
function field(xml, tag) {
  const value = xml.split('<' + tag + '>')[1]?.split('</' + tag + '>')[0]
  if (!value) throw Error('Missing Atom field')
  return value
    .replace(/&(amp|lt|gt|apos|quot);/g, (_, k) => entities[k])
    .replace(/\s+/g, ' ')
    .trim()
}
export function sectionRows(key, raw) {
  let rows
  if (key === 'health') {
    rows = JSON.parse(raw).studies.map(({ protocolSection: p }) => ({
      id: p.identificationModule.nctId,
      title: p.identificationModule.briefTitle,
      by: p.sponsorCollaboratorsModule.leadSponsor.name,
      date: p.statusModule.lastUpdatePostDateStruct.date,
      group: p.statusModule.overallStatus.toLowerCase().replaceAll('_', ' '),
      conditions: p.conditionsModule?.conditions || [],
      countries: [
        ...new Set((p.contactsLocationsModule?.locations || []).map((l) => l.country).filter(Boolean)),
      ],
      start: p.statusModule.startDateStruct?.date || null,
      phase: p.designModule.phases || [],
      enrollment: p.designModule.enrollmentInfo || null,
      note: p.designModule.studyType.toLowerCase().replaceAll('_', ' '),
    }))
  } else if (key === 'robotics') {
    rows = Array.from(raw.matchAll(/<entry>([\s\S]*?)<\/entry>/g), ([, xml]) => {
      const authors = Array.from(xml.matchAll(/<author>([\s\S]*?)<\/author>/g), ([, a]) =>
        field(a, 'name'),
      )
      return {
        id: field(xml, 'id').split('/abs/').pop(),
        title: field(xml, 'title'),
        authors,
        updated: field(xml, 'updated').slice(0, 10),
        by: authors.slice(0, 3).join(', ') + (authors.length > 3 ? ' et al.' : ''),
        date: field(xml, 'published').slice(0, 10),
        group: xml.match(/<arxiv:primary_category[^>]*term="([^"]+)"/)?.[1] || 'Other',
        note: authors.length + ' author' + (authors.length === 1 ? '' : 's'),
      }
    })
  } else throw Error('Unknown source')
  const pattern = key === 'health' ? /^NCT\d{8}$/ : /^\d{4}\.\d{4,5}(v\d+)?$/
  if (
    rows.length !== 50 ||
    new Set(rows.map((r) => r.id)).size !== 50 ||
    rows.some((r) => !pattern.test(r.id) || !/^\d{4}-\d{2}-\d{2}$/.test(r.date) || !r.title || !r.by)
  )
    throw Error('Incomplete section')
  return rows
}
