import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { render } from './dist/server/entry-server.js'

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

// Request headers safe to forward to the backend.
const PROXY_REQ_HEADERS = ['content-type', 'accept']

// Response headers safe to send back to the client.
const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Content-Security-Policy': "frame-ancestors 'none'",
  'Referrer-Policy': 'strict-origin-when-cross-origin',
}

function send(res, status, body, contentType = 'text/plain; charset=utf-8') {
  res.writeHead(status, {
    ...SECURITY_HEADERS,
    'content-type': contentType,
    'content-length': Buffer.byteLength(body),
  })
  res.end(body)
}

async function proxyApi(req, res) {
  const url = new URL(req.url, 'http://localhost')
  const target = apiTarget + url.pathname + url.search
  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  const body = chunks.length ? Buffer.concat(chunks) : undefined

  const headers = {}
  for (const name of PROXY_REQ_HEADERS) {
    const value = req.headers[name]
    if (typeof value === 'string') headers[name] = value
  }

  try {
    const upstream = await fetch(target, {
      method: req.method,
      headers,
      body: ['GET', 'HEAD'].includes(req.method) ? undefined : body,
    })
    const data = Buffer.from(await upstream.arrayBuffer())
    // Only forward the content type — never arbitrary upstream headers.
    send(
      res,
      upstream.status,
      data,
      upstream.headers.get('content-type') ?? 'application/json'
    )
  } catch {
    send(res, 502, JSON.stringify({ detail: 'Backend unavailable' }), 'application/json')
  }
}

async function serveStatic(pathname, res) {
  const file = normalize(join(root, pathname))
  if (!file.startsWith(root)) {
    return send(res, 403, 'Forbidden')
  }
  try {
    const data = await readFile(file)
    return send(res, 200, data, MIME[extname(file)] ?? 'application/octet-stream')
  } catch {
    return send(res, 404, 'Not found')
  }
}

async function serveIndex(res) {
  const template = await readFile(join(root, 'index.html'), 'utf8')
  const appHtml = render()
  const html = template.replace('<div id="root"></div>', `<div id="root">${appHtml}</div>`)
  return send(res, 200, html, 'text/html; charset=utf-8')
}

createServer(async (req, res) => {
  try {
    const { pathname } = new URL(req.url, 'http://localhost')
    if (pathname.startsWith('/api/')) return await proxyApi(req, res)
    if (pathname === '/' || pathname === '/index.html') return await serveIndex(res)
    return await serveStatic(pathname, res)
  } catch (err) {
    console.error(err)
    send(res, 500, 'Internal server error')
  }
}).listen(port, () => {
  console.log(`SSR server listening on http://localhost:${port}`)
})
