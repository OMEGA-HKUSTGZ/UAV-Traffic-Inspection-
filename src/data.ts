import lab from '../LAB.mp4'

// Transcribed from the visible labels at whole seconds of LAB.mp4.
// These are snapshots of the detector output, not ground truth or persistent tracks.
const names = { c: '座椅', s: '行李箱', p: '人员', t: '显示器', f: '冰箱', g: '盆栽' }
export type Category = keyof typeof names
export const samples = [
  'c84 s65 c51',
  'c82 s51',
  'c86 c70',
  'c87 c53',
  'c71 c57 f51',
  'c72 c62 s50',
  'c64 s53',
  's66 c50',
  'c67',
  'c81',
  's89 c86',
  'c81 c67 c64 p57 g56',
  'c77 c58',
  'c72 c59',
  'c84',
  'c77',
  'p61 c54 g53',
  'p64',
  'p69',
  'p58 c50',
  'c63 p59',
  'p69',
  'p55',
  't58',
  '',
  '',
  '',
  'p57',
  't53',
  'p57',
  'p55 c54',
  'c75 p51',
  'c52',
  'p78 c51',
  'c74 p73 c58',
  'c87 p78 c65',
  'c89 p65 c63 c56',
  'c86 p67',
  'c87 p60 c54',
  'c72',
  'c85 c59',
  'c80 c58',
  'c82 c78',
  'c85 c76',
  'c84 c75 c56',
  'c72 c70 c69',
  'c71 c71 c63',
  'c72 c71 c69',
  'c83 c82 c75 c61',
  'c67',
].map((row) =>
  row
    ? row.split(' ').map((label) => {
        const code = label[0] as Category
        return { code, name: names[code], confidence: Number(label.slice(1)) }
      })
    : [],
)

export function clock(sec: number) {
  return [Math.floor(sec / 60), Math.floor(sec % 60)].map((n) => String(n).padStart(2, '0')).join(':')
}
export type Source =
  | { type: 'feed'; name:string; file:boolean }
  | { type: 'lab' | 'file'; name: string; url: string }
  | { type: 'live'; name: string; url: string; ai: string }
export const demo: Source = { type: 'lab', name: 'LAB.mp4', url: lab }
export const whep = (value: string) => {
  const u = new URL(value.trim())
  if (!['http:', 'https:'].includes(u.protocol) || u.username || u.password || !u.pathname.slice(1))
    throw new Error('请填写包含流路径的 HTTP(S) 播放地址')
  u.pathname = u.pathname.replace(/\/+$/, '').replace(/\/whep$/, '') + '/whep'
  u.hash = ''
  return u.href
}

// Preview pages share a GitHub Pages origin. Keep their captures in React state only.
export const onlinePreview = import.meta.env.MODE === 'pr'

export type Shot = { id: number; name: string; mark: string; image: string }
function store<T>(write: boolean, action: (table: IDBObjectStore) => IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    const open = indexedDB.open('uav-inspection', 1)
    open.onupgradeneeded = () => open.result.createObjectStore('shots', { keyPath: 'id' })
    open.onerror = () => reject(open.error)
    open.onsuccess = () => {
      const db = open.result
      const tx = db.transaction('shots', write ? 'readwrite' : 'readonly')
      const req = action(tx.objectStore('shots'))
      tx.oncomplete = () => {
        db.close()
        resolve(req.result)
      }
      tx.onabort = () => {
        db.close()
        reject(tx.error)
      }
    }
  })
}
export const loadShots = (): Promise<Shot[]> =>
  onlinePreview ? Promise.resolve([]) : store(false, (s) => s.getAll())
export const saveShot = (shot: Shot) =>
  onlinePreview ? Promise.resolve() : store(true, (s) => s.put(shot))
export const deleteShot = (id: number) =>
  onlinePreview ? Promise.resolve() : store(true, (s) => s.delete(id))
