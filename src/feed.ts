import { useEffect, useRef, useState } from 'react'
import type { State } from './video'
import type { Source } from './data'

// Only the local Python server adds this marker. Public previews never probe a LAN.
const input =
  import.meta.env.MODE === 'pr'
    ? undefined
    : document.querySelector<HTMLMetaElement>('meta[name="uav-feed"]')?.content
export const feedSource: Extract<Source, { type: 'feed' }> | undefined =
  input === 'file' || input === 'rtsp'
    ? { type: 'feed', name: input === 'file' ? '录像推理' : '现场检测', file: input === 'file' }
    : undefined

type Target = {
  label: string
  id: number | null
  confidence: number
  box: [number, number, number, number]
}
export type Meta = { targets: Target[]; processingMs: number }
const classes: Record<string, string> = {
  person: '人员',
  car: '小汽车',
  bus: '公交车',
  truck: '卡车',
  motorcycle: '摩托车',
  bicycle: '自行车',
  'traffic light': '信号灯',
  'stop sign': '停车标志',
  chair: '座椅',
  suitcase: '行李箱',
  tv: '显示器',
  'potted plant': '盆栽',
  refrigerator: '冰箱',
}
export function row(target: Target) {
  const code =
    target.label === 'person' ? 'p' : ['car', 'truck', 'bus', 'motorcycle'].includes(target.label) ? 'v' : 'o'
  const name = classes[target.label] ?? target.label
  return {
    code,
    name: name + (target.id === null ? '' : ' #' + target.id),
    confidence: target.confidence,
  } as const
}

export function unpack(buffer: ArrayBuffer) {
  const length = new DataView(buffer).getUint32(0)
  if (!length || length + 4 >= buffer.byteLength) throw Error('Invalid camera packet')
  const text = new TextDecoder().decode(new Uint8Array(buffer, 4, length))
  const meta: Meta = JSON.parse(text)
  if (!Array.isArray(meta.targets) || !Number.isFinite(meta.processingMs))
    throw Error('Invalid frame metadata')
  return { meta, jpeg: new Blob([buffer.slice(length + 4)], { type: 'image/jpeg' }) }
}

function draw(canvas: HTMLCanvasElement, image: ImageBitmap, meta: Meta, overlay: boolean) {
  const { width: w, height: h } = image
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w
    canvas.height = h
  }
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(image, 0, 0)
  if (!overlay) return
  const font = Math.max(14, Math.round(w / 70))
  ctx.font = '600 ' + font + 'px system-ui, sans-serif'
  ctx.lineWidth = Math.max(2, w / 550)
  ctx.textBaseline = 'middle'
  for (const target of meta.targets) {
    const [x1, y1, x2, y2] = target.box
    const x = x1 * w,
      y = y1 * h
    const item = row(target)
    const label = item.name + '  ' + item.confidence + '%'
    const color = item.code === 'p' ? '#50edb6' : '#45d4ff'
    const width = ctx.measureText(label).width + 14
    const left = Math.max(0, Math.min(x, w - width)),
      top = Math.max(0, y - font - 9)
    ctx.strokeStyle = color
    ctx.strokeRect(x, y, (x2 - x1) * w, (y2 - y1) * h)
    ctx.fillStyle = color
    ctx.fillRect(left, top, width, font + 9)
    ctx.fillStyle = '#041321'
    ctx.fillText(label, left + 7, top + (font + 9) / 2)
  }
}

type Monitor = { state: State; meta?: Meta; detail?: string; size: string; fps: number }
const initial: Monitor = { state: '连接中', size: '', fps: 0 }

export function useFeed(enabled: boolean, overlay: boolean, restart: number) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const show = useRef(overlay)
  const [monitor, set] = useState<Monitor>(initial)
  useEffect(() => {
    show.current = overlay
  }, [overlay])
  useEffect(() => {
    set(initial)
    if (!enabled) return
    const stop = new AbortController()
    let seq = '',
      started = performance.now(),
      count = 0,
      fps = 0,
      timer = 0
    const clear = (state: State, detail: string) => {
      set({ ...initial, state, detail })
      const c = canvas.current
      if (c) c.getContext('2d')?.clearRect(0, 0, c.width, c.height)
      started = performance.now()
      count = 0
      fps = 0
    }
    async function next() {
      let retry = 0
      try {
        const response = await fetch('/api/frame?after=' + seq, {
          cache: 'no-store',
          signal: AbortSignal.any([stop.signal, AbortSignal.timeout(3500)]),
        })
        if (stop.signal.aborted) return
        seq = response.headers.get('X-Frame-Id') || ''
        const status = response.headers.get('X-Feed-State')
        if (response.status === 204) {
          if (status === 'waiting') return
          if (status === 'starting') clear('连接中', '正在加载检测模型')
          else if (status === 'failed') clear('无法播放', '推理服务异常，请检查检测电脑的模型和依赖后重启')
          else clear('重连中', '未收到新画面，请检查推流和检测电脑的连接')
          return
        }
        if (!response.ok || status !== 'ok') throw Error('Invalid camera response')
        const { meta, jpeg } = unpack(await response.arrayBuffer())
        const image = await createImageBitmap(jpeg)
        try {
          if (stop.signal.aborted || !canvas.current) return
          draw(canvas.current, image, meta, show.current)
          const now = performance.now()
          count++
          if (now - started >= 1000) {
            fps = Math.round((1000 * count) / (now - started))
            started = now
            count = 0
          }
          set({ state: '播放中', size: image.width + ' × ' + image.height, meta, fps })
        } finally {
          image.close()
        }
      } catch {
        if (stop.signal.aborted) return
        clear('重连中', '检测服务连接中断，正在重试')
        seq = ''
        retry = 900
      } finally {
        if (!stop.signal.aborted) timer = window.setTimeout(next, retry)
      }
    }
    next()
    return () => {
      stop.abort()
      window.clearTimeout(timer)
    }
  }, [enabled, restart])
  return { canvas, ...monitor }
}
