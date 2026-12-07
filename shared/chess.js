import { Chess } from 'chess.js'
export const categories = ['Bullet', 'Blitz', 'Rapid', 'Classical']
export const presets = [
  [1, 0],
  [1, 1],
  [2, 1],
  [3, 0],
  [3, 2],
  [5, 0],
  [5, 5],
  [10, 0],
  [10, 5],
  [15, 10],
  [30, 0],
  [30, 20],
  [60, 0],
]
export const skins = [
  'Clásicas',
  'Medievales',
  'Pixel art',
  'Minimalistas',
  'Cristal',
  'Doradas',
  'Robot',
  'Fantasía',
  'Neón',
  'Retro',
]
export const boards = {
  'Clásico verde': ['#e0e7c9', '#839b70'],
  Madera: ['#f0d7af', '#ad7c55'],
  Azul: ['#d7e5ec', '#7796ae'],
  Mármol: ['#d9d7e1', '#92909e'],
  'Blanco y negro': ['#eee', '#666'],
  Morado: ['#e4daef', '#9782af'],
  Neón: ['#a8e2e1', '#4e577c'],
  Retro: ['#f4d196', '#bc8061'],
  Espacial: ['#a7adc9', '#555c83'],
  Minimalista: ['#f2eee7', '#acaaa1'],
}
export const types = ['p', 'r', 'n', 'b', 'q', 'k']
export const defaultLook = () =>
  Object.fromEntries(types.map((t) => [t, 'Clásicas']))
export const category = (minutes, inc) => {
  const t = minutes * 60 + inc * 40
  return categories[t < 180 ? 0 : t < 600 ? 1 : t < 1800 ? 2 : 3]
}
export const other = (color) => (color === 'w' ? 'b' : 'w')
export function position(pgn, fen) {
  const g = new Chess(fen || undefined)
  if (pgn) g.loadPgn(pgn)
  return g
}
export const oppositeResult = (c) => (c === 'w' ? '1-0' : '0-1')
export function canMate(game, color) {
  const pieces = game.board().flat().filter(Boolean),
    own = pieces.filter((p) => p.color === color && p.type !== 'k')
  if (!own.length) return false
  if (own.some((p) => 'prq'.includes(p.type))) return true
  if (own.some((p) => p.type === 'n'))
    return (
      own.length > 1 ||
      pieces.some((p) => p.color !== color && !'kq'.includes(p.type))
    )
  const bishops = pieces.filter((p) => p.type === 'b')
  const squareColor = (p) => (p.square.charCodeAt(0) + Number(p.square[1])) % 2
  return (
    pieces.some((p) => 'pn'.includes(p.type)) ||
    bishops.some((p) => squareColor(p) !== squareColor(bishops[0]))
  )
}
export function automatic(game) {
  if (game.isCheckmate())
    return [oppositeResult(other(game.turn())), 'Jaque mate']
  if (game.isStalemate()) return ['1/2-1/2', 'Rey ahogado']
  if (game.isInsufficientMaterial()) return ['1/2-1/2', 'Material insuficiente']
  if (Number(game.fen().split(' ')[4]) >= 150)
    return ['1/2-1/2', '75 movimientos']
  if (game.isThreefoldRepetition()) {
    const key = (f) => f.split(' ').slice(0, 4).join(' '),
      moves = game.history({ verbose: true }),
      current = key(game.fen())
    if (
      moves.length &&
      Number(key(moves[0].before) === current) +
        moves.filter((m) => key(m.after) === current).length >=
        5
    )
      return ['1/2-1/2', 'Quíntuple repetición']
  }
  return null
}
export const claimable = (game) =>
  game.isThreefoldRepetition()
    ? 'Triple repetición'
    : game.isDrawByFiftyMoves()
      ? '50 movimientos'
      : null
export function timeResult(game) {
  const winner = other(game.turn())
  return [
    canMate(game, winner) ? oppositeResult(winner) : '1/2-1/2',
    'Tiempo agotado',
  ]
}
export function adjusted(rating, opponent, played, score) {
  return Math.round(
    rating +
      (played < 30 ? 40 : 20) *
        (score - 1 / (1 + 10 ** ((opponent - rating) / 400))),
  )
}
export function clocks(match, now = Date.now()) {
  const left = { ...match.left }
  if (!match.result && match.minutes && match.since)
    left[match.turn] = Math.max(
      0,
      left[match.turn] - Math.max(0, now - match.since),
    )
  return left
}

export function claimMoves(game, history) {
  const halfMoves = Number(game.fen().split(' ')[4])
  if (halfMoves < 7) return []
  const key = (fen) => fen.split(' ').slice(0, 4).join(' ')
  const counts = new Map()
  for (const move of history.slice(-halfMoves)) {
    const pos = key(move.before)
    counts.set(pos, (counts.get(pos) || 0) + 1)
  }
  if (halfMoves < 99 && ![...counts.values()].some((n) => n >= 2)) return []
  return game
    .moves({ verbose: true })
    .filter(
      (move) =>
        Number(move.after.split(' ')[4]) >= 100 ||
        counts.get(key(move.after)) >= 2,
    )
    .map((move) => move.san)
}
