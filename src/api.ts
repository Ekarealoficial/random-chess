import {restoreValue} from './storage.js'
import type { Chess } from 'chess.js'
import { io, type Socket } from 'socket.io-client'
import { categories, defaultLook } from '../shared/chess.js'
export type PlayerProfile = {
  id?: string
  name: string
  avatar: string
  look: Record<string, string>
  board: string
  rating: Record<string, number>
}
export const api = (
  import.meta.env.VITE_API_URL ||
  (location.hostname === 'localhost' || location.hostname === '127.0.0.1'
    ? 'http://localhost:3001'
    : 'https://random-chess-arena.onrender.com')
).replace(/\/$/, '')
export function read<T>(key: string, def: T): T {
  try {
    return restoreValue(key,JSON.parse(localStorage.getItem('rc:' + key) || 'null'),def)
  } catch {
    return def
  }
}
export function write(key: string, value: unknown) {
  const json = JSON.stringify(value)
  try {
    localStorage.setItem('rc:' + key, json)
  } catch (error) {
    if (!(error instanceof DOMException) || error.name !== 'QuotaExceededError')
      throw error
    for (const cached of ['history', 'review'])
      localStorage.removeItem('rc:' + cached)
    const recent = read('local-history', []).slice(0, 15)
    localStorage.setItem('rc:local-history', JSON.stringify(recent))
    if (key === 'local-history' && Array.isArray(value))
      localStorage.setItem('rc:' + key, JSON.stringify(value.slice(0, 15)))
    else if (key !== 'history') localStorage.setItem('rc:' + key, json)
  }
}
export const initialProfile = (): PlayerProfile =>
  read('profile', {
    name: 'Invitado',
    avatar: 'knight',
    look: defaultLook(),
    board: 'Clásico verde',
    rating: Object.fromEntries(categories.map((c) => [c, 800])),
  })
export async function request<T = unknown>(
  path: string,
  method = 'GET',
  body?: unknown,
): Promise<T> {
  const r = await fetch(api + '/api/' + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer ' + read('token', ''),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(65000),
  })
  if (!r.ok) {
    const e = Error(
      (await r.json().catch(() => ({}))).error ||
        'No se pudo conectar al servidor',
    )
    throw Object.assign(e, { status: r.status })
  }
  return r.json()
}
let starting: Promise<{ profile: PlayerProfile; socket: Socket }> | null = null
export function session() {
  if (starting) return starting
  starting = (async () => {
    const get = async () => {
      if (read('token', '')) {
        return request<PlayerProfile>('me')
      }
      const v = await request<{ token: string; profile: PlayerProfile }>(
        'session',
        'POST',
      )
      write('token', v.token)
      return v.profile
    }
    const profile = navigator.locks
      ? await navigator.locks.request('rc-session', get)
      : await get()
    return {
      profile,
      socket: io(api, {
        auth: { token: read('token', '') },
        autoConnect: false,
      }),
    }
  })().finally(() => {
    starting = null
  })
  return starting
}
export const art = (id: string) => './art/random-chess-' + id + '.webp'
export const clockText = (ms: number) => {
  const s = Math.ceil(Math.max(0, ms) / 1000)
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0')
}
export function exportPGN(game: Chess, result = '*') {
  game.setHeader('Result', result || '*')
  const url = URL.createObjectURL(
    new Blob([game.pgn()], { type: 'application/x-chess-pgn' }),
  )
  const a = document.createElement('a')
  a.href = url
  a.download = 'random-chess.pgn'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 500)
}
let audioContext: AudioContext | undefined
export function beep(type: 'move' | 'capture' | 'check' | 'end') {
  if (!read('sound', true)) return
  try {
    const ac = (audioContext ??= new AudioContext())
    ac.resume()
    const o = ac.createOscillator(),
      g = ac.createGain()
    o.frequency.value = { move: 280, capture: 170, check: 560, end: 400 }[type]
    g.gain.setValueAtTime(0.05, ac.currentTime)
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.16)
    o.connect(g)
    g.connect(ac.destination)
    o.start()
    o.stop(ac.currentTime + 0.18)
  } catch {}
}
