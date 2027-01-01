import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import catalog from './api/catalog.js'
createServer(async (req, res) => {
  const u = new URL(req.url, 'http://localhost')
  if (u.pathname === '/api/catalog') {
    req.query = Object.fromEntries(u.searchParams)
    res.status = (n) => {
      res.statusCode = n
      return res
    }
    res.json = (v) => {
      res.setHeader('Content-Type', 'application/json')
      res.end(JSON.stringify(v))
    }
    return catalog(req, res)
  }
  const path = [
    '/',
    '/ai',
    '/search',
    '/saved',
    '/sources',
    '/models',
    '/benchmarks',
    '/pricing',
    '/compare',
    '/timeline',
    '/personal',
    '/publishers',
    '/releases',
  ].includes(u.pathname)
    ? 'index.html'
    : u.pathname.slice(1)
  const mime = {
    svg: 'image/svg+xml',
    png: 'image/png',
    woff2: 'font/woff2',
    txt: 'text/plain',
    html: 'text/html',
    js: 'text/javascript',
    css: 'text/css',
    json: 'application/json',
  }
  if (!/^[a-zA-Z-]+\.(html|js|css|json|svg|png|woff2|txt)$/.test(path)) {
    res.writeHead(404)
    return res.end()
  }
  try {
    const bytes = await readFile('public/' + path)
    res.setHeader('Content-Type', mime[path.split('.')[1]] + '; charset=utf-8')
    res.end(bytes)
  } catch {
    res.writeHead(404)
    res.end()
  }
}).listen(Number(process.env.PORT || 4173), '127.0.0.1', () => console.log('Serving the AI index'))
