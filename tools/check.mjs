import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { build } from 'vite'

execFileSync(process.platform === 'win32' ? 'python' : 'python3', ['-m', 'unittest', 'tools.test_dashboard'], {
  stdio: 'inherit',
})

function media(file) {
  const json = execFileSync('ffprobe', [
    '-v', 'error', '-show_entries', 'stream=codec_type,codec_name:format=duration', '-of', 'json', file,
  ])
  return JSON.parse(json)
}

// Keep the original footage and the offline build untouched. A keyframe every second
// also makes jumping to a sample inexpensive over HTTP.
const dir = mkdtempSync(join(tmpdir(), 'uav-check-'))
try {
  const sample = join(dir, 'LAB.mp4')
  execFileSync('ffmpeg', [
    '-v', 'error', '-i', 'LAB.mp4', '-map', '0:v:0', '-map_metadata', '-1', '-an',
    '-vf', 'scale=1280:-2', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '24',
    '-maxrate', '2200k', '-bufsize', '4400k', '-g', '30', '-movflags', '+faststart', sample,
  ], { stdio: 'inherit' })
  const outDir = 'dist-preview'
  await build({
    mode: 'pr',
    envDir: false,
    resolve: { alias: { '../LAB.mp4': sample } },
    build: { outDir },
  })
  const html = readFileSync(join(outDir, 'index.html'), 'utf8')
  assert.match(html, /name="robots" content="noindex, nofollow"/, 'PR previews must opt out of indexing')
  const links = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map(m => m[1])
  assert(links.some(s => s.endsWith('.js')) && links.some(s => s.endsWith('.css')), 'Missing JS or CSS')
  for (const link of links) {
    assert(link.startsWith('./assets/') && statSync(join(outDir, link)).isFile(), 'Invalid preview asset: ' + link)
  }
  const files = readdirSync(outDir, { recursive: true }).map(f => join(outDir, f))
  for (const file of files) assert(statSync(file).size <= 20 * 1024 ** 2, file + ' exceeds the preview limit')
  const movies = files.filter(f => f.endsWith('.mp4'))
  assert.equal(movies.length, 1, 'Expected one preview clip')
  const { streams, format } = media(movies[0])
  assert.deepEqual(streams, [{ codec_name: 'h264', codec_type: 'video' }], 'Expected silent H.264')
  assert(Math.abs(Number(format.duration) - Number(media('LAB.mp4').format.duration)) < 0.1, 'Sample timeline changed')
  console.log('Preview assets and video verified.')
} finally {
  rmSync(dir, { recursive: true })
}
