import { useSyncExternalStore } from 'react'
import { declareAsset, NetworkError } from './api.js'

const listeners = new Set()
const cache = new Map()
const KEYS = { user: 'tis.user', records: 'tis.records', camera: 'tis.camera', offset: 'tis.printOffset' }

function read(key, fallback) {
  if (!cache.has(key)) {
    let value = null
    try { value = JSON.parse(localStorage.getItem(key)) } catch { /* bộ nhớ bị chặn hoặc hỏng */ }
    cache.set(key, value ?? fallback)
  }
  return cache.get(key)
}

/** Trả về false nếu trình duyệt không cho ghi (chế độ riêng tư, đầy bộ nhớ). */
function write(key, value) {
  cache.set(key, value)
  let saved = true
  try { localStorage.setItem(key, JSON.stringify(value)) } catch { saved = false }
  listeners.forEach((fn) => fn())
  return saved
}

function subscribe(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}
window.addEventListener('storage', (e) => {
  cache.delete(e.key)
  listeners.forEach((fn) => fn())
})

const NONE = []
export const useUser = () => useSyncExternalStore(subscribe, () => read(KEYS.user, ''))
export const useRecords = () => useSyncExternalStore(subscribe, () => read(KEYS.records, NONE))
export const saveUser = (name) => write(KEYS.user, name)
export const cameraWasOn = () => read(KEYS.camera, false)
export const rememberCamera = (on) => write(KEYS.camera, on)

const NO_OFFSET = { x: 0, y: 0 }
export const usePrintOffset = () => useSyncExternalStore(subscribe, () => read(KEYS.offset, NO_OFFSET))
export const savePrintOffset = (offset) => write(KEYS.offset, offset)

/* Nhật ký khai báo trên thiết bị. state: 'sent' | 'pending' | 'failed' */
const getRecords = () => read(KEYS.records, NONE)

export function addRecord(record) {
  // Chỉ cắt bớt bản đã gửi, không bao giờ bỏ bản chưa gửi.
  let sent = 0
  const kept = [record, ...getRecords()].filter((r) => r.state !== 'sent' || ++sent <= 200)
  return write(KEYS.records, kept)
}
const patchRecord = (id, patch) =>
  write(KEYS.records, getRecords().map((r) => (r.id === id ? { ...r, ...patch } : r)))
export const removeRecord = (id) => write(KEYS.records, getRecords().filter((r) => r.id !== id))

let syncing = null
/** Gửi các bản đang chờ. Dừng khi vẫn mất mạng. Trả về số bản gửi được. */
export function syncPending() {
  syncing ??= (async () => {
    let count = 0
    for (const record of getRecords().filter((r) => r.state === 'pending').reverse()) {
      try {
        const reply = await declareAsset(record.data)
        if (reply.result === 'success') {
          patchRecord(record.id, { state: 'sent' })
          count++
        } else {
          patchRecord(record.id, { state: 'failed', error: reply.message || 'Máy chủ từ chối' })
        }
      } catch (error) {
        if (error instanceof NetworkError) break
        patchRecord(record.id, { state: 'failed', error: error.message })
      }
    }
    return count
  })().finally(() => { syncing = null })
  return syncing
}
export const retryRecord = (id) => {
  patchRecord(id, { state: 'pending', error: undefined })
  return syncPending()
}
