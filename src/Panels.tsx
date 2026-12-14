import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  Activity,
  CarFront,
  Box,
  Armchair,
  BriefcaseBusiness,
  ChevronRight,
  CircleCheck,
  Download,
  FileVideo2,
  Film,
  Focus,
  Images,
  Leaf,
  ListFilter,
  Monitor,
  Radio,
  Refrigerator,
  ScanLine,
  Signal,
  Trash2,
  Upload,
  UserRound,
  Video,
  X,
} from 'lucide-react'
import { clock, demo, onlinePreview, samples, whep, type Source, type Shot } from './data'
import { feedSource, row, type Meta } from './feed'
import { useStrip, type State } from './video'

const icons = {
  v: CarFront,
  o: Box,
  c: Armchair,
  p: UserRound,
  t: Monitor,
  f: Refrigerator,
  s: BriefcaseBusiness,
  g: Leaf,
}
export function Sidebar({
  source,
  second,
  seek,
  size,
  state,
  fps,
  ai,
  meta,
}: {
  source: Source
  second: number
  seek: (s: number) => void
  size: string
  state: State
  fps: number
  ai: boolean
  meta?: Meta
}) {
  const lab = source.type === 'lab'
  const live = source.type === 'live'
  const [hover, setHover] = useState<number>()
  const current = Math.min(second, samples.length - 1)
  const detector = source.type === 'feed'
  const rows = lab ? samples[current] : (meta?.targets.map(row) ?? [])
  const people = rows.filter((r) => r.code === 'p').length
  const cars = rows.filter((r) => r.code === 'v').length
  const mean = rows.length ? Math.round(rows.reduce((acc, r) => acc + r.confidence, 0) / rows.length) : null
  return (
    <aside>
      <section className="panel overview">
        <h2>
          <ScanLine />
          识别概览{' '}
          <span className="tag push">
            {lab
              ? '录像采样'
              : meta
                ? source.type === 'feed' && source.file
                  ? '录像推理'
                  : '实时推理'
                : detector
                  ? '等待检测'
                  : '数据未接入'}
          </span>
        </h2>
        {lab || meta ? (
          <>
            <div className="metrics">
              <div>
                目标数量
                <strong>
                  {rows.length}
                  <small>个</small>
                </strong>
              </div>
              <div>
                平均置信度
                <strong>
                  {mean ?? '—'}
                  <small>%</small>
                </strong>
              </div>
            </div>
            {meta ? (
              <div className="counts">
                <span>
                  <CarFront />
                  机动车 <b>{cars}</b>
                </span>
                <span>
                  <UserRound />
                  人员 <b>{people}</b>
                </span>
                <span>
                  <Box />
                  其他 <b>{rows.length - people - cars}</b>
                </span>
              </div>
            ) : (
              <>
                <div className="subline">
                  <span>目标数量变化</span>
                  <span className="push mono">
                    {hover === undefined
                      ? '1 s / 样本'
                      : clock(hover) + ' · ' + samples[hover].length + ' 个'}
                  </span>
                </div>
                <div className="chart" onMouseLeave={() => setHover(undefined)}>
                  {samples.map((r, i) => (
                    <button
                      key={i}
                      aria-label={'跳到 ' + clock(i) + '，' + r.length + ' 个目标'}
                      className={i === current ? 'now' : i < current ? 'past' : ''}
                      onMouseEnter={() => setHover(i)}
                      onClick={() => seek(i)}
                    >
                      <i style={{ height: Math.max(4, r.length * 19) + '%' }} />
                    </button>
                  ))}
                </div>
                <div className="ticks mono">
                  <span>00:00</span>
                  <span>00:25</span>
                  <span>00:49</span>
                </div>
              </>
            )}
          </>
        ) : (
          <div className="empty">
            <Focus />
            <b>{detector ? '等待检测服务返回新画面' : '暂无结构化检测数据'}</b>
            {!detector && <span>{ai ? '检测结果请查看视频内标注' : '仅展示视频，不推算识别数量'}</span>}
          </div>
        )}
      </section>
      <section className="panel details">
        <h2>
          <ListFilter />
          检测明细 {lab && <span className="push mono subtle">{clock(current)}</span>}
        </h2>
        {rows.length ? (
          <div className="detection-list">
            {rows.map((r, i) => {
              const Icon = icons[r.code]
              return (
                <div className={'det cat-' + r.code} key={i}>
                  <span className="target-icon">
                    <Icon />
                  </span>
                  <div className="grow">
                    <div className="label">
                      {r.name}
                      <b className="mono push">{r.confidence}%</b>
                    </div>
                    <div className="line">
                      <i style={{ width: r.confidence + '%' }} />
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        ) : (
          <div className="empty">
            <ScanLine />
            {lab ? '该采样帧未见检测框' : meta ? '当前帧未检测到目标' : '暂无目标明细'}
          </div>
        )}
        {meta && <div className="note"># 为本次跟踪 ID · 置信度来自当前帧</div>}
        {lab && <div className="note">每秒人工摘录一帧检测标签，非实时推理</div>}
      </section>
      <section className="panel info">
        <h2>
          <Activity />
          视频状态{' '}
          <span className={'status push ' + (state === '播放中' ? 'green' : '')}>
            <i />
            {state}
          </span>
        </h2>
        <div className="kv">
          <span>视频来源</span>
          <b>
            {detector
              ? source.file
                ? '视频文件 · YOLO'
                : 'RTSP · YOLO'
              : live
                ? 'MediaMTX · WebRTC'
                : source.name}
          </b>
        </div>
        <div className="kv">
          <span>画面分辨率</span>
          <b className="mono">{size || '—'}</b>
        </div>
        <div className="kv">
          <span>显示帧率</span>
          <b className="mono">{state === '播放中' && fps ? fps + ' FPS' : '—'}</b>
        </div>
      </section>
    </aside>
  )
}

export function Strip({
  url,
  duration,
  time,
  seek,
}: {
  url: string
  duration: number
  time: number
  seek: (s: number) => void
}) {
  const frames = useStrip(url, duration)
  return (
    <section className="panel strip">
      <h2>
        <Film />
        关键帧导航 <span className="push subtle">点击画面跳转</span>
      </h2>
      <div className="frames">
        {frames.map((f, i) => (
          <button
            className={time >= f.time && time < (frames[i + 1]?.time ?? Infinity) ? 'active' : ''}
            key={i}
            onClick={() => seek(f.time)}
          >
            <img src={f.src} alt="" />
            <span className="mono">{clock(f.time)}</span>
          </button>
        ))}
      </div>
    </section>
  )
}

export function Modal({
  children,
  title,
  close,
  wide = false,
}: {
  children: ReactNode
  title: string
  close: () => void
  wide?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className={wide ? 'wide' : ''}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div className="modal-body">
        <h2>
          {title}
          <button aria-label="关闭" className="push icon" onClick={close}>
            <X />
          </button>
        </h2>
        {children}
      </div>
    </dialog>
  )
}

export function SourcePicker({
  close,
  source,
  select,
  streams,
}: {
  streams?: Extract<Source, { type: 'live' }>
  close: () => void
  source: Source
  select: (s: Source) => void
}) {
  const [raw, setRaw] = useState(streams?.url ?? import.meta.env.VITE_RAW_STREAM ?? '')
  const [ai, setAi] = useState(streams?.ai ?? import.meta.env.VITE_AI_STREAM ?? '')
  const [error, setError] = useState('')
  const file = useRef<HTMLInputElement>(null)
  return (
    <Modal title="切换视频源" close={close}>
      {feedSource ? (
        <button className="sourceRow" onClick={() => feedSource && select(feedSource)}>
          <ScanLine />
          {feedSource.name} · YOLO + ByteTrack
          {source.type === 'feed' ? (
            <CircleCheck className="push accent" />
          ) : (
            <ChevronRight className="push" />
          )}
        </button>
      ) : (
        <div className="feed-help">
          <ScanLine />
          <div>
            <b>现场 AI 检测</b>
            <p>在检测电脑启动 dashboard.py，打开它提供的内网地址，即可同步查看画面、检测框和跟踪 ID。</p>
          </div>
        </div>
      )}
      <button className="sourceRow" onClick={() => select(demo)}>
        <FileVideo2 />
        实验室样例 · LAB.mp4{' '}
        {source.type === 'lab' ? <CircleCheck className="push accent" /> : <ChevronRight className="push" />}
      </button>
      <button className="sourceRow" onClick={() => file.current?.click()}>
        <Upload />
        打开本地视频 <ChevronRight className="push" />
      </button>
      <input
        hidden
        type="file"
        accept="video/*"
        ref={file}
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) select({ type: 'file', name: f.name, url: URL.createObjectURL(f) })
        }}
      />
      <form
        onSubmit={(e) => {
          e.preventDefault()
          try {
            const url = whep(raw)
            select({ type: 'live', name: '现场图传', url, ai: ai.trim() ? whep(ai) : '' })
          } catch {
            setError('请使用含流路径的 HTTP(S) 播放页或 WHEP 地址，不能直接输入 RTSP。')
          }
        }}
      >
        <h3>
          <Radio />
          MediaMTX 实时图传
        </h3>
        <label>
          主视频流
          <input
            required
            value={raw}
            onChange={(e) => setRaw(e.target.value)}
            placeholder="http://127.0.0.1:8889/live/dji"
          />
        </label>
        <label>
          AI 检测流（可选）
          <input
            value={ai}
            onChange={(e) => setAi(e.target.value)}
            placeholder="http://127.0.0.1:8889/live/dji_ai"
          />
        </label>
        <div className="hint">
          {error || '此处只播放已有视频流，不启动检测。支持 WebRTC 播放页或 WHEP 地址。'}
        </div>
        <button className="primary">
          <Signal />
          连接实时图传
        </button>
      </form>
    </Modal>
  )
}

export function Gallery({
  shots,
  close,
  remove,
  start,
}: {
  shots: Shot[]
  close: () => void
  remove: (id: number) => Promise<void>
  start?: number
}) {
  const [id, setId] = useState(start)
  const [confirm, setConfirm] = useState(false)
  const [error, setError] = useState(false)
  const shot = shots.find((s) => s.id === id)
  return (
    <Modal title={shot ? '抓拍详情' : '抓拍图库 · ' + shots.length} close={close} wide>
      {shot ? (
        <>
          <img className="preview" src={shot.image} alt={shot.name} />
          <div className="caption">
            {shot.name} · {shot.mark} · {new Date(shot.id).toLocaleString('zh-CN')}
          </div>
          <div className="actions">
            <button
              className="soft"
              onClick={() => {
                setId(undefined)
                setConfirm(false)
                setError(false)
              }}
            >
              <Images />
              返回图库
            </button>
            <button
              className="soft push"
              onClick={async () => {
                if (!confirm) {
                  setConfirm(true)
                  return
                }
                try {
                  await remove(shot.id)
                  setId(undefined)
                  setConfirm(false)
                } catch {
                  setError(true)
                }
              }}
            >
              <Trash2 />
              {confirm ? '确认删除' : '删除'}
            </button>
            <a className="primary" href={shot.image} download={'UAV-' + shot.id + '.jpg'}>
              <Download />
              下载原图
            </a>
          </div>
          {error && <p>删除失败，请重试</p>}
        </>
      ) : shots.length ? (
        <div className="gallery">
          {shots.map((s) => (
            <button key={s.id} onClick={() => setId(s.id)}>
              <img src={s.image} alt={s.name} />
              <span>
                {s.name} · {s.mark}
              </span>
            </button>
          ))}
        </div>
      ) : (
        <div className="empty">
          <Video />
          <b>暂无抓拍</b>
          <span>
            {onlinePreview
              ? '在线预览的抓拍仅保留到页面刷新，请及时下载。'
              : '播放时点击「抓拍」，画面将保存在当前浏览器中。'}
          </span>
        </div>
      )}
    </Modal>
  )
}
