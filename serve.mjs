// Local offline preview. Only serve the compiled files, including MP4 byte ranges.
import { createServer } from 'node:http'
import { createReadStream, existsSync, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { extname, join } from 'node:path'

const dir = fileURLToPath(new URL('./dist/', import.meta.url))
if (!existsSync(join(dir, 'index.html'))) throw new Error('请先运行 npm run build')
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4',
}
const port = Number(process.env.PORT || 5186)
createServer((req, res) => {
  const path = req.url.split('?')[0]
  const name = path === '/' ? '/index.html' : path
  const type = mime[extname(name)]
  const file = join(dir, name)
  if (
    !['GET', 'HEAD'].includes(req.method) ||
    !/^\/(index\.html|assets\/[a-zA-Z0-9_.-]+)$/.test(name) ||
    !type ||
    !existsSync(file)
  ) {
    res.writeHead(404).end()
    return
  }
  const { size } = statSync(file)
  res.setHeader('Content-Type', type)
  res.setHeader('Accept-Ranges', 'bytes')
  let start = 0,
    end = size - 1
  const range = req.headers.range
  if (range) {
    const m = /^bytes=(\d*)-(\d*)$/.exec(range)
    if (m && m[1]) {
      start = Number(m[1])
      if (m[2]) end = Math.min(Number(m[2]), end)
    } else if (m && m[2]) start = Math.max(0, size - Number(m[2]))
    else start = size
    if (start > end) {
      res.writeHead(416, { 'Content-Range': 'bytes */' + size }).end()
      return
    }
    res.setHeader('Content-Range', 'bytes ' + start + '-' + end + '/' + size)
  }
  res.writeHead(range ? 206 : 200, { 'Content-Length': end - start + 1 })
  if (req.method === 'HEAD') res.end()
  else {
    const stream = createReadStream(file, { start, end })
    stream.on('error', () => res.destroy())
    res.on('close', () => stream.destroy())
    stream.pipe(res)
  }
}).listen(port, '127.0.0.1', () => console.log('无人机智能勘查系统  http://127.0.0.1:' + port + '/'))
