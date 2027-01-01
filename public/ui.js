const paths = {
  menu: 'M4 6h16M4 12h16M4 18h16',
  overview: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  models: 'm12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5',
  rankings: 'M8 4h8v5c0 5-8 5-8 0zM8 6H3c0 4 2 6 6 6M16 6h5c0 4-2 6-6 6M12 13v6m-5 2h10',
  benchmarks: 'M3 20h18M6 16V9m6 7V3m6 13v-6',
  compare: 'm16 3 4 4-4 4m4-4H4m4 6-4 4 4 4m-4-4h16',
  pricing: 'M3 12V4h9l9 9-8 8zM8 8h.03',
  releases: 'M13 2 4 14h7l-1 8 10-13h-8z',
  publishers: 'M4 21V3h11v18M15 9h5v12H2M8 7h3M8 11h3M8 15h3',
  timeline: 'M3 4v6h6M3 10a9 9 0 1 1 1 7M12 7v5l4 2',
  saved: 'M5 20.8V5q0-2 2-2h10q2 0 2 2v15.8l-7-4.5z',
  personal: 'm11 4 2.3 6.5L20 13l-6.7 2.4L11 22l-2.5-6.6L2 13l6.5-2.5zM19 2v5m-2.5-2.5h5',
  sources: 'M4 6a8 3 0 1 1 16 0 8 3 0 0 1-16 0v12a8 3 0 0 0 16 0V6M4 12a8 3 0 0 0 16 0',
  search: 'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0ZM16 16l5 5',
  close: 'M6 6l12 12M6 18 18 6',
  right: 'm9 5 7 7-7 7',
  left: 'm15 5-7 7 7 7',
  down: 'm6 9 6 6 6-6',
  refresh: 'M20 10a8 8 0 0 0-14-4L3 9m0-6v6h6m-5 5a8 8 0 0 0 14 4l3-3m0 6v-6h-6',
  sun: 'M17 12a5 5 0 1 0-10 0 5 5 0 1 0 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
  moon: 'M21 14A9 9 0 1 1 10 3a8 8 0 0 0 11 11z',
  download: 'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  external: 'M6 18 18 6M7 6h11v11',
  arrow: 'M3 12h17m-6-6 6 6-6 6',
  plus: 'M12 5v14M5 12h14',
  check: 'm4 12 5 5L20 6',
  info: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 11v5m0-9v.2',
  calendar: 'M4 5h16v16H4zM8 3v4m8-4v4M4 10h16',
  copy: 'M8 8h12v13H8zM4 15V3h11',
  pulse: 'M2 12h5l3-8 4 16 3-8h5',
  up: 'M12 20V4m-7 7 7-7 7 7',
  sidebar: 'M3 4h18v16H3zM9 4v16',
  code: 'm7 7-5 5 5 5m10-10 5 5-5 5M14 3l-4 18',
  filter: 'M3 7h4m5 0h9M3 17h10m5 0h3M7 5h4v4H7zM14 15h4v4h-4z',
  star: 'M12 3l3 6 6.5.8-4.7 4.7 1.2 6.3-6-3-6 3 1.2-6.3-4.7-4.7L9 9z',
}
export const icon = (id, size = 18) =>
  '<svg width="' +
  size +
  '" height="' +
  size +
  '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
  paths[id] +
  '"/></svg>'
export const h = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';')
export const nf = (x) =>
  x == null ? '—' : Number(x).toLocaleString('en-US', { maximumFractionDigits: 6 })
export const compact = (n) =>
  n == null ? '—' : Number(n).toLocaleString('en', { notation: 'compact', maximumFractionDigits: 1 })
export const usd = (n) => (n == null ? '—' : '$' + nf(n))
export const date = (d, short = false) =>
  d
    ? new Date(d).toLocaleDateString('en-US', {
        timeZone: 'UTC',
        month: 'short',
        day: 'numeric',
        ...(!short && { year: 'numeric' }),
      })
    : '—'
const brands = [
  [/openai/i, 'openai'],
  [/anthropic|claude/i, 'claude-color'],
  [/google|deepmind|gemini/i, 'gemini-color'],
  [/alibaba|qwen/i, 'qwen-color'],
  [/meta.ai|meta-llama|^meta$/i, 'meta-color'],
  [/deepseek/i, 'deepseek-color'],
  [/mistral/i, 'mistral-color'],
  [/moonshot|kimi/i, 'kimi-color'],
  [/xai|x-ai|grok/i, 'grok'],
  [/huggingface/i, 'huggingface-color'],
  [/cohere/i, 'cohere-color'],
  [/minimax/i, 'minimax-color'],
  [/nvidia/i, 'nvidia-color'],
  [/perplexity/i, 'perplexity-color'],
  [/zhipu|z\.ai|z-ai/i, 'zhipu-color'],
]
export const brand = (name) => {
  const file = brands.find(([re]) => re.test(name))?.[1]
  return file
    ? '<img class="logo ' + (file.includes('color') ? '' : 'mono') + '" alt="" src="/' + file + '.svg">'
    : '<span class="initial">' + h(name?.slice(0, 1).toUpperCase() || '?') + '</span>'
}
export const shortName = (n) =>
  ({ 'Google DeepMind': 'Google', 'Meta AI': 'Meta', 'Mistral AI': 'Mistral' })[n] || n
export const path = (p, args = {}) =>
  '/' + p + (Object.keys(args).length ? '?' + new URLSearchParams(args) : '')
export const target = (r) => h(path('ai', { set: r.key, id: r.id }))
export const fmt = (n, d = 1) => (Number.isFinite(n) ? n.toFixed(d) : '—')
export const palette = ['#ff5749', '#a18aff', '#37cdb2', '#5f9fff', '#ffb552', '#f087b0']
export const dot = (i) => '<i class="dot" style="--tone:' + palette[i % 6] + '"></i>'
export function choices(list, selected) {
  return list
    .map((opt) => {
      const [v, t] = Array.isArray(opt) ? opt : [opt, opt]
      return (
        '<option value="' + h(v) + '" ' + (v === selected ? 'selected' : '') + '>' + h(t) + '</option>'
      )
    })
    .join('')
}
