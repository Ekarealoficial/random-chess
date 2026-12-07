import test from 'node:test'
import assert from 'node:assert/strict'
import { Chess } from 'chess.js'
import {
  automatic,
  claimable,
  claimMoves,
  canMate,
  timeResult,
  adjusted,
  clocks,
  category,
  position,
} from '../shared/chess.js'
import { settings } from '../server/arena.js'
test('jaque mate, tablas reclamables y quíntuple repetición', () => {
  const g = new Chess()
  for (const s of ['f3', 'e5', 'g4', 'Qh4#']) g.move(s)
  assert.deepEqual(automatic(g), ['0-1', 'Jaque mate'])
  g.reset()
  for (let i = 0; i < 4; i++) {
    for (const s of ['Nf3', 'Nf6', 'Ng1', 'Ng8']) g.move(s)
    if (i === 1) {
      assert.equal(claimable(g), 'Triple repetición')
      assert.equal(automatic(g), null)
    }
  }
  assert.equal(automatic(position(g.pgn()))[1], 'Quíntuple repetición')
})
test('reglas de tablas por movimientos, ahogado y material', () => {
  for (const [fen, why] of [
    ['7k/5Q2/6K1/8/8/8/8/8 b - - 0 1', 'Rey ahogado'],
    ['k7/8/8/8/8/8/8/7K w - - 0 1', 'Material insuficiente'],
    ['k7/8/8/8/8/8/6R1/7K w - - 150 76', '75 movimientos'],
  ])
    assert.equal(automatic(new Chess(fen))[1], why)
  assert.equal(
    claimable(new Chess('k7/8/8/8/8/8/6R1/7K w - - 100 51')),
    '50 movimientos',
  )
})
test('caída de bandera, capacidad de dar mate y cálculo del reloj', () => {
  const g = new Chess('k7/8/8/8/8/8/6R1/7K w - - 0 1')
  assert.deepEqual(timeResult(g), ['1/2-1/2', 'Tiempo agotado'])
  assert.equal(canMate(g, 'w'), true)
  assert.deepEqual(
    clocks(
      { minutes: 1, left: { w: 1000, b: 1500 }, turn: 'b', since: 1000 },
      1300,
    ),
    { w: 1000, b: 1200 },
  )
})
test('Elo y configuración de emparejamiento', () => {
  assert.equal(adjusted(800, 800, 0, 1), 820)
  assert.equal(adjusted(800, 800, 30, 0), 790)
  assert.equal(
    settings({ minutes: 5, inc: 0, ranked: true }, true).ranked,
    false,
  )
  assert.throws(() => settings({ minutes: -2, inc: 0 }))
  assert.equal(category(15, 10), 'Rapid')
})
test('enroque, promoción y captura al paso a través de chess.js', () => {
  const c = new Chess('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1')
  c.move('O-O')
  c.move('O-O-O')
  assert.equal(c.get('d8').type, 'r')
  const p = new Chess('7k/P7/8/8/8/8/8/7K w - - 0 1')
  p.move('a8=N')
  assert.equal(p.get('a8').type, 'n')
  const e = new Chess()
  ;['e4', 'a6', 'e5', 'd5', 'exd6'].forEach((s) => e.move(s))
  assert.equal(e.get('d5'), undefined)
})

test('tablas reclamables al anunciar una jugada', () => {
  const g = new Chess()
  for (const san of ['Nf3', 'Nf6', 'Ng1', 'Ng8', 'Nf3', 'Nf6', 'Ng1'])
    g.move(san)
  assert.equal(claimable(g), null)
  assert.ok(claimMoves(g, g.history({ verbose: true })).includes('Ng8'))
})
