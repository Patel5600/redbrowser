function restoreRoute() {
  const [v, k, raw] = location.hash.slice(1).split('/')
  if (
    ![
      'models',
      'pricing',
      'publishers',
      'publisher',
      'saved',
      'history',
      'compare',
      'detail',
      'sources',
    ].includes(v)
  )
    return
  if (['saved', 'sources'].includes(v)) return location.replace('/' + v)
  const p = new URLSearchParams({
    set: v === 'history' ? 'history' : v === 'pricing' || k === 'api' ? 'api' : 'hub',
  })
  if (v === 'compare' || v === 'publishers') p.set('view', v)
  if (raw)
    try {
      p.set(v === 'detail' ? 'id' : 'org', decodeURIComponent(raw))
    } catch {}
  location.replace('/ai?' + p)
}
restoreRoute()
window.addEventListener('hashchange', restoreRoute)
