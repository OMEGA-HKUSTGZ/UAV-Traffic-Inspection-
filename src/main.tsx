import { useState, useEffect, useRef, type CSSProperties } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowLeftRight,
  Camera,
  CheckCircle2,
  ChevronDown,
  Expand,
  Images,
  Maximize,
  Minimize,
  Pause,
  Play,
  Radio,
  RefreshCw,
  Scan,
  Shrink,
  Volume2,
  VolumeX,
  WifiOff,
} from 'lucide-react'
import { demo, clock, onlinePreview, loadShots, saveShot, deleteShot, type Source, type Shot } from './data'
import { feedSource, useFeed } from './feed'
import { usePlayer } from './video'
import { Gallery, Sidebar, SourcePicker, Strip } from './Panels'
import drone from './drone.svg'
import './style.css'

function Clock() {
  const [now, setNow] = useState(new Date())
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])
  return (
    <time className="mono">
      <span>
        {[now.getFullYear(), now.getMonth() + 1, now.getDate()]
          .map((v) => String(v).padStart(2, '0'))
          .join('.')}
      </span>
      {now.toTimeString().slice(0, 8)}
    </time>
  )
}

function App() {
  const [source, setSource] = useState<Source>(feedSource ?? demo)
  const [ai, setAi] = useState(!!feedSource)
  const [streams, setStreams] = useState<Extract<Source, { type: 'live' }>>()
  const [restart, setRestart] = useState(0)
  const [modal, setModal] = useState<'source' | 'shots' | null>(null)
  const [shots, setShots] = useState<Shot[]>([])
  const [detail, setDetail] = useState<number>()
  const [message, notify] = useState('')
  const [muted, setMuted] = useState(true)
  const [speed, setSpeed] = useState(1)
  const [expanded, setExpanded] = useState(false)
  const [full, setFull] = useState(false)
  const detector = source.type === 'feed'
  const live = source.type === 'live' || detector
  const url = detector ? '' : source.type === 'live' && ai ? source.ai : source.url
  const player = usePlayer(url, live, restart)
  const { ref, time, duration } = player
  const feed = useFeed(detector, ai, restart)
  const { state, size, fps } = detector ? feed : player
  const ready = state === '播放中' || state === '已暂停'
  const loaded = useRef(false)
  const seek = (n: number) => {
    if (ref.current && duration) ref.current.currentTime = Math.min(n, duration)
  }
  const play = () => {
    const v = ref.current!
    if (v.paused) v.play().catch(() => notify('无法播放，请检查视频格式'))
    else if (!live) v.pause()
  }
  useEffect(() => {
    loadShots()
      .then((items) => setShots(items.reverse()))
      .catch(() => notify('无法读取本地图库'))
      .finally(() => {
        loaded.current = true
      })
    const resize = () => setFull(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', resize)
    return () => document.removeEventListener('fullscreenchange', resize)
  }, [])
  useEffect(() => {
    if (message) {
      const t = setTimeout(() => notify(''), 2600)
      return () => clearTimeout(t)
    }
  }, [message])
  useEffect(
    () => () => {
      if (source.type === 'file') URL.revokeObjectURL(source.url)
    },
    [source],
  )
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (modal || e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return
      if (e.key === 'Escape') setExpanded(false)
      if (e.code === 'Space' && !(e.target instanceof HTMLButtonElement) && !live && ready) {
        e.preventDefault()
        play()
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  const fullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      notify('当前浏览器无法切换全屏')
    }
  }
  const openGallery = (id?: number) => {
    setDetail(id)
    setModal('shots')
  }
  const capture = async () => {
    const video = ref.current!
    const input = detector ? feed.canvas.current : video
    if (!ready || !input || !loaded.current || (!detector && (video.readyState < 2 || !video.videoWidth))) {
      notify('请等待视频画面就绪')
      return
    }
    const canvas = document.createElement('canvas')
    canvas.width = detector ? input.width : video.videoWidth
    canvas.height = detector ? input.height : video.videoHeight
    try {
      canvas.getContext('2d')!.drawImage(input, 0, 0)
      const shot: Shot = {
        id: Date.now(),
        name: source.name,
        mark: detector
          ? ai
            ? '检测画面'
            : '原始画面'
          : live
            ? ai
              ? '检测流'
              : '主视频流'
            : clock(video.currentTime),
        image: canvas.toDataURL('image/jpeg', 0.94),
      }
      await saveShot(shot)
      setShots((prev) => [shot, ...prev])
      notify('已保存到抓拍图库' + (onlinePreview ? '（刷新后清空）' : ''))
    } catch {
      notify('抓拍失败，请检查浏览器存储空间')
    }
  }
  const close = () => setModal(null)
  return (
    <div className={'app' + (expanded ? ' expanded' : '')}>
      <header>
        <img className="brand" src={drone} alt="" />
        <h1>无人机智能勘查系统</h1>
        <div className="bar" />
        <span className="english">{onlinePreview ? 'PR PREVIEW' : 'UAV INSPECTION'}</span>
        <div className="push" />
        <Clock />
        <div className="bar" />
        <button className="soft library" onClick={() => openGallery()}>
          <Images />
          <span>抓拍图库</span>
          {shots.length > 0 && <b>{shots.length}</b>}
        </button>
        <button className="icon" title={full ? '退出全屏' : '全屏展示'} onClick={fullscreen}>
          {full ? <Minimize /> : <Maximize />}
        </button>
      </header>
      <main>
        <div className="column">
          <section className="player">
            {detector && (
              <canvas className="detector" ref={feed.canvas} onDoubleClick={() => setExpanded(!expanded)} />
            )}
            <video
              hidden={detector}
              ref={ref}
              muted={muted}
              playsInline
              loop={!live}
              onDoubleClick={() => setExpanded(!expanded)}
            />
            <div className="vtop">
              <div className="source-badge">
                <i className={live ? (ready ? 'on' : 'off') : ''} />
                {detector ? source.name : live ? '实时图传' : '本地回放'}
                <span />
                {detector
                  ? ai
                    ? 'YOLO · ByteTrack'
                    : '原始画面'
                  : live
                    ? ai
                      ? 'AI 检测流'
                      : '主视频流'
                    : source.name}
              </div>
              <button className="change push" onClick={() => setModal('source')}>
                <ArrowLeftRight />
                切换视频源
                <ChevronDown />
              </button>
            </div>
            {!ready && (
              <div className="mask">
                {state === '等待播放' ? (
                  <button className="primary" onClick={play}>
                    <Play />
                    开始播放
                  </button>
                ) : (
                  <>
                    {state === '连接中' ? <RefreshCw className="spin" /> : <WifiOff />}
                    <strong>
                      {detector
                        ? (feed.detail ?? '正在连接检测服务')
                        : state === '重连中'
                          ? '视频连接中断，正在重连'
                          : state === '无法播放'
                            ? '无法播放此视频'
                            : '正在连接视频源'}
                    </strong>
                    {!detector && state !== '连接中' && (
                      <>
                        <span>
                          {live
                            ? '请检查 MediaMTX 地址、推流状态与局域网连接'
                            : '请检查文件或更换浏览器支持的视频格式'}
                        </span>
                        <button className="soft" onClick={() => setRestart((x) => x + 1)}>
                          <RefreshCw />
                          重试
                        </button>
                      </>
                    )}
                  </>
                )}
              </div>
            )}
            <div className="controls">
              {!live && (
                <input
                  type="range"
                  aria-label="播放进度"
                  min={0}
                  max={duration || 1}
                  step={0.01}
                  value={time}
                  onChange={(e) => seek(+e.target.value)}
                  style={{ '--percent': (100 * time) / (duration || 1) + '%' } as CSSProperties}
                />
              )}
              <div className="toolbar">
                {!live ? (
                  <>
                    <button
                      className="icon play"
                      title={state === '播放中' ? '暂停' : '播放'}
                      onClick={play}
                      disabled={!ready}
                    >
                      {state === '播放中' ? <Pause /> : <Play />}
                    </button>
                    <span className="mono position">
                      {clock(time)} <span>/ {clock(duration)}</span>
                    </span>
                  </>
                ) : (
                  <span className="status">
                    <Radio />
                    {state}
                  </span>
                )}
                <div className="push" />
                {!live && (
                  <label className="speed">
                    {speed.toFixed(Number.isInteger(speed * 2) ? 1 : 2)}×<ChevronDown />
                    <select
                      aria-label="播放速度"
                      value={speed}
                      onChange={(e) => {
                        setSpeed(+e.target.value)
                        ref.current!.playbackRate = +e.target.value
                      }}
                    >
                      {[0.5, 0.75, 1, 1.25, 1.5, 2].map((n) => (
                        <option key={n} value={n}>
                          {n}×
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {!detector && (
                  <button
                    className="icon"
                    title={muted ? '取消静音' : '静音'}
                    onClick={() => setMuted(!muted)}
                  >
                    {muted ? <VolumeX /> : <Volume2 />}
                  </button>
                )}
                <span className="divider" />
                <button className="primary capture" disabled={!ready} onClick={capture}>
                  <Camera />
                  抓拍
                </button>
                <button
                  className="icon"
                  title={expanded ? '退出放大' : '放大画面'}
                  onClick={() => setExpanded(!expanded)}
                >
                  {expanded ? <Shrink /> : <Expand />}
                </button>
              </div>
            </div>
          </section>
          {!live ? (
            <Strip time={time} url={url} duration={duration} seek={seek} />
          ) : (
            <section className="panel livebar">
              <h2>
                <Scan />
                图传通道
              </h2>
              <div className="switch">
                <button className={!ai ? 'active' : ''} onClick={() => setAi(false)}>
                  {detector ? '原始画面' : '主视频流'}
                </button>
                <button
                  className={ai ? 'active' : ''}
                  onClick={() => setAi(true)}
                  disabled={!detector && !source.ai}
                >
                  {detector ? '显示检测框' : 'AI 检测流'}
                </button>
              </div>
              {detector && (
                <span className="push subtle">
                  {source.file ? '本地视频推理' : 'RTSP 实时推理'} ·{' '}
                  {feed.meta ? feed.meta.processingMs + ' ms / 帧' : '等待检测'}
                </span>
              )}
              {!detector && !source.ai && (
                <button className="soft push" onClick={() => setModal('source')}>
                  配置检测流
                </button>
              )}
            </section>
          )}
        </div>
        <Sidebar
          source={source}
          second={Math.floor(time)}
          seek={seek}
          size={size}
          state={state}
          fps={fps}
          ai={ai}
          meta={detector ? feed.meta : undefined}
        />
      </main>
      {modal === 'source' && (
        <SourcePicker
          streams={streams}
          close={close}
          source={source}
          select={(s) => {
            if (s.type === 'live') setStreams(s)
            setSource(s)
            setRestart((x) => x + 1)
            setSpeed(1)
            setMuted(true)
            setAi(s.type === 'feed')
            close()
          }}
        />
      )}
      {modal === 'shots' && (
        <Gallery
          shots={shots}
          start={detail}
          close={close}
          remove={async (id) => {
            await deleteShot(id)
            setShots((prev) => prev.filter((s) => s.id !== id))
          }}
        />
      )}
      {message && (
        <div className="toast" role="status">
          {message.startsWith('已') && <CheckCircle2 />}
          {message}
          {message.startsWith('已') && (
            <button
              onClick={() => {
                notify('')
                openGallery(shots[0]?.id)
              }}
            >
              查看
            </button>
          )}
        </div>
      )}
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
