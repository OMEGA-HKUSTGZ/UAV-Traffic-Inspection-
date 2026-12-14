import '../vendor/reader.js'
import { useEffect, useRef, useState } from 'react'

export type State = '连接中' | '播放中' | '已暂停' | '重连中' | '无法播放' | '等待播放'
export function usePlayer(url: string, live: boolean, restart: number) {
  const ref = useRef<HTMLVideoElement>(null)
  const [state, setState] = useState<State>('连接中')
  const [time, setTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [size, setSize] = useState('')
  const [fps, setFps] = useState(0)
  useEffect(() => {
    if (!url) return
    const video = ref.current!
    let disposed = false
    let reader: { close: () => void } | undefined
    let first = true,
      lastFrame = performance.now(),
      lastTry = lastFrame,
      lastMeasure = lastFrame,
      frames = 0
    let frameId: number
    setState('连接中')
    setSize('')
    setTime(0)
    setFps(0)
    setDuration(0)
    const update = () => {
      if (!live) setTime(video.currentTime)
    }
    const mark = () => {
      if (disposed) return
      const now = performance.now()
      if (first) {
        setSize(video.videoWidth + ' × ' + video.videoHeight)
        setState(video.paused ? '已暂停' : '播放中')
        first = false
      }
      lastFrame = now
      frames++
      if (now - lastMeasure >= 1000) {
        setFps(Math.round((frames * 1000) / (now - lastMeasure)))
        frames = 0
        lastMeasure = now
      }
      frameId = video.requestVideoFrameCallback(mark)
    }
    video.onloadedmetadata = () => {
      if (!live && Number.isFinite(video.duration)) setDuration(video.duration)
    }
    video.onresize = () => {
      if (video.videoWidth) setSize(video.videoWidth + ' × ' + video.videoHeight)
    }
    video.ontimeupdate = update
    video.onplaying = () => {
      lastMeasure = performance.now()
      frames = 0
      if (!live) setState('播放中')
    }
    video.onpause = () => {
      if (!live && !video.error && video.readyState) setState('已暂停')
    }
    video.onerror = () => {
      if (!live) setState('无法播放')
    }
    function play() {
      video.play().catch((e) => {
        if (!disposed && e.name === 'NotAllowedError') setState('等待播放')
      })
    }
    function connect() {
      reader?.close()
      first = true
      lastTry = performance.now()
      const current = new window.MediaMTXWebRTCReader({
        url,
        onTrack: (evt) => {
          if (disposed || current !== reader || evt.track.kind !== 'video') return
          video.srcObject = evt.streams[0] ?? new MediaStream([evt.track])
          first = true
          play()
        },
        onError: () => {
          if (disposed || current !== reader) return
          first = true
          video.srcObject = null
          setState('重连中')
          setSize('')
          setFps(0)
        },
      })
      reader = current
    }
    frameId = video.requestVideoFrameCallback(mark)
    video.playbackRate = 1
    if (live) connect()
    else {
      video.src = url
      play()
    }
    const watchdog = window.setInterval(() => {
      if (live && !document.hidden && performance.now() - Math.max(lastFrame, lastTry) > 6000) {
        video.srcObject = null
        setState('重连中')
        setSize('')
        setFps(0)
        connect()
      }
    }, 1000)
    return () => {
      disposed = true
      clearInterval(watchdog)
      reader?.close()
      video.cancelVideoFrameCallback(frameId)
      video.onerror =
        video.onplaying =
        video.onpause =
        video.ontimeupdate =
        video.onloadedmetadata =
        video.onresize =
          null
      video.pause()
      video.srcObject = null
      video.removeAttribute('src')
      video.load()
    }
  }, [url, live, restart])
  return { ref, state, time, duration, size, fps }
}

// Independent decoder for the seek strip. User files never leave this browser.
export function useStrip(url: string, duration: number) {
  const [frames, setFrames] = useState<{ time: number; src: string }[]>([])
  useEffect(() => {
    setFrames([])
    if (!duration || !isFinite(duration)) return
    const v = document.createElement('video')
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')!
    let index = 0
    function next() {
      if (index < 8) v.currentTime = (duration * index) / 8
    }
    v.muted = true
    v.preload = 'auto'
    function snapshot() {
      if (index >= 8 || !v.videoWidth) return
      const scale = Math.min(320 / v.videoWidth, 320 / v.videoHeight)
      canvas.width = Math.max(1, Math.round(scale * v.videoWidth))
      canvas.height = Math.max(1, Math.round(scale * v.videoHeight))
      ctx.drawImage(v, 0, 0, canvas.width, canvas.height)
      const item = { time: v.currentTime, src: canvas.toDataURL('image/jpeg', 0.8) }
      setFrames((prev) => [...prev, item])
      index++
      next()
    }
    v.onloadeddata = () => {
      v.onseeked = snapshot
      snapshot()
    }
    v.src = url
    return () => {
      v.onloadeddata = v.onseeked = null
      v.removeAttribute('src')
      v.load()
    }
  }, [url, duration])
  return frames
}
