import { createHash, randomBytes, randomUUID } from 'node:crypto'
import sharp from 'sharp'
import {
  categories,
  skins,
  types,
  boards,
  defaultLook,
} from '../shared/chess.js'
const hash = (t) => createHash('sha256').update(t).digest('hex')
export async function authenticate(db, token) {
  if (typeof token !== 'string' || token.length !== 64) return null
  return (
    await db.rows('SELECT profile FROM players WHERE secret_hash=$1', [
      hash(token),
    ])
  )[0]?.profile
}
export async function createPlayer(db) {
  const token = randomBytes(32).toString('hex'),
    id = randomUUID()
  const profile = {
    id,
    name: 'Jugador ' + id.slice(0, 4).toUpperCase(),
    avatar: 'knight',
    board: 'Clásico verde',
    look: defaultLook(),
    rating: Object.fromEntries(categories.map((c) => [c, 800])),
    rated: Object.fromEntries(categories.map((c) => [c, 0])),
  }
  await db.rows('INSERT INTO players VALUES($1,$2,$3)', [
    id,
    hash(token),
    JSON.stringify(profile),
  ])
  return { token, profile }
}
export async function edits(data) {
  if (!data || typeof data !== 'object') throw Error('Perfil inválido')
  const patch = {}
  if (data.name !== undefined) {
    if (
      typeof data.name !== 'string' ||
      !data.name.trim() ||
      data.name.trim().length > 24
    )
      throw Error('Usa un nombre de 1 a 24 caracteres')
    patch.name = data.name.trim()
  }
  if (data.board !== undefined) {
    if (!Object.hasOwn(boards, data.board)) throw Error('Tablero desconocido')
    patch.board = data.board
  }
  if (data.look !== undefined) {
    if (!data.look || !types.every((t) => skins.includes(data.look[t])))
      throw Error('Piezas desconocidas')
    patch.look = Object.fromEntries(types.map((t) => [t, data.look[t]]))
  }
  if (data.avatar !== undefined) {
    if (
      ['knight', 'rook', 'bishop', 'pawn', 'queen', 'king'].includes(
        data.avatar,
      )
    )
      patch.avatar = data.avatar
    else {
      if (
        typeof data.avatar !== 'string' ||
        data.avatar.length > 700000 ||
        !/^data:image\/(png|jpeg|webp);base64,/.test(data.avatar)
      )
        throw Error('Elige un PNG, JPEG o WebP de hasta 500 KB')
      const input = Buffer.from(data.avatar.split(',')[1], 'base64')
      if (input.length > 512000) throw Error('Imagen demasiado grande')
      const img = sharp(input, { limitInputPixels: 12000000 }),
        meta = await img.metadata()
      if (!['png', 'jpeg', 'webp'].includes(meta.format))
        throw Error('Formato inválido')
      patch.avatar =
        'data:image/webp;base64,' +
        (
          await img
            .rotate()
            .resize(96, 96, { fit: 'cover' })
            .webp({ quality: 80 })
            .toBuffer()
        ).toString('base64')
    }
  }
  return patch
}
