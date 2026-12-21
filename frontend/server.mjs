import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { render } from './dist/server/entry-server.js'
import DOMPurify from 'dompurify'

const root = join(dirname(fileURLToPath(import.meta.url)), 'dist')
const port = Number(process.env.PORT) || 3000
const apiTarget = process.env.API_URL ?? 'http://localhost:8000'

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.json': 'application/json',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
}

async function proxyApi(req, res) {
  const url = new URL(req.url, 'http://localhost')
  const target = apiTarget + url.pathname + url.search
  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  const body = chunks.length ? Buffer.concat(chunks) : undefined
  try {
    const upstream = await fetch(target, {
      method: req.method,
      headers: { 'content-type': req.headers['content-type'] ?? 'application/json' },
      body,
    })
    const data = Buffer.from(await upstream.arrayBuffer())
    res.writeHead(upstream.status, {
      'content-type': upstream.headers.get('content-type') ?? 'application/json',
    })
    DOMPurify.sanitize(res.end(data))
  } catch {
    res.writeHead(502, { 'content-type': 'application/json' })
    res.end(JSON.stringify({ detail: 'Backend unavailable' }))
  }
}

async function serveStatic(pathname, res) {
  const file = normalize(join(root, pathname))
  if (!file.startsWith(root)) {
    res.writeHead(403)
    return res.end()
  }
  try {
    const data = await readFile(file)
    res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' })
    return DOMPurify.sanitize(res.end(data))
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain' })
    return res.end('Not found')
  }
}

async function serveIndex(res) {
  const template = await readFile(join(root, 'index.html'), 'utf8')
  const appHtml = render()
  const html = template.replace('<div id="root"></div>', `<div id="root">${appHtml}</div>`)
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
  res.end(html)
}

createServer(async (req, res) => {
  try {
    const { pathname } = new URL(req.url, 'http://localhost')
    if (pathname.startsWith('/api/')) return await proxyApi(req, res)
    if (pathname === '/' || pathname === '/index.html') return await serveIndex(res)
    return await serveStatic(pathname, res)
  } catch (err) {
    console.error(err)
    res.writeHead(500)
    res.end('Internal server error')
  }
}).listen(port, () => {
  console.log(`SSR server listening on http://localhost:${port}`)
})
