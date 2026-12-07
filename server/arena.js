import { randomUUID, randomBytes, randomInt } from 'node:crypto'
import { Chess } from 'chess.js'
import {
  automatic,
  claimable,
  position,
  other,
  oppositeResult,
  timeResult,
  category,
  clocks,
  adjusted,
} from '../shared/chess.js'

export function settings(input, privateRoom = false) {
  const { minutes, inc } = input || {}
  if (
    !Number.isInteger(minutes) ||
    minutes < 1 ||
    minutes > 180 ||
    !Number.isInteger(inc) ||
    inc < 0 ||
    inc > 180
  )
    throw Error('Elige de 1 a 180 minutos y de 0 a 180 segundos de incremento')
  return {
    minutes,
    inc,
    category: category(minutes, inc),
    ranked: !privateRoom && input.ranked === true,
    color: ['w', 'b'].includes(input.color) ? input.color : 'random',
  }
}
export async function arena(io, db, serial) {
  const games = new Map(),
    active = new Map(),
    waiting = new Map(),
    rooms = new Map(),
    absent = new Map()
  const player = async (id) =>
    (await db.rows('SELECT profile FROM players WHERE id=$1', [id]))[0].profile
  const online = (id) => !!io.sockets.adapter.rooms.get(id)?.size
  function remember(m) {
    games.set(m.id, m)
    for (const c of ['w', 'b']) active.set(m[c].id, m.id)
  }
  for (const row of await db.rows(
    'SELECT state FROM games WHERE NOT finished',
  )) {
    remember(row.state)
    for (const c of ['w', 'b']) absent.set(row.state[c].id, Date.now())
  }
  function emit(m) {
    io.to(m.w.id)
      .to(m.b.id)
      .emit('game', {
        ...m,
        now: Date.now(),
        online: { w: online(m.w.id), b: online(m.b.id) },
      })
  }
  function clear(id) {
    waiting.delete(id)
    for (const [k, v] of rooms) if (v.id === id) rooms.delete(k)
  }
  function available(id) {
    if (active.has(id)) throw Error('Ya tienes una partida en curso')
  }
  async function start(a, b, cfg) {
    available(a)
    available(b)
    if (a === b) throw Error('Comparte la invitación con otra persona')
    const [first, second] = await Promise.all([player(a), player(b)])
    const whiteFirst =
      cfg.color === 'random' ? randomInt(2) === 0 : cfg.color === 'w'
    const t = Date.now(),
      ms = cfg.minutes * 60000
    const m = {
      ...cfg,
      id: randomUUID(),
      w: whiteFirst ? first : second,
      b: whiteFirst ? second : first,
      turn: 'w',
      left: { w: ms, b: ms },
      since: t,
      started: t,
      pgn: '',
      ply: 0,
      offer: null,
      result: null,
    }
    await db.transaction(async (q) => {
      await q(
        'INSERT INTO games(id,white_id,black_id,state) VALUES($1,$2,$3,$4)',
        [m.id, m.w.id, m.b.id, JSON.stringify(m)],
      )
      await q('INSERT INTO active_seats VALUES($1,$3),($2,$3)', [
        m.w.id,
        m.b.id,
        m.id,
      ])
    })
    clear(a)
    clear(b)
    remember(m)
    emit(m)
    return m
  }
  async function save(m) {
    await db.rows('UPDATE games SET state=$2 WHERE id=$1 AND NOT finished', [
      m.id,
      JSON.stringify(m),
    ])
    games.set(m.id, m)
    emit(m)
  }
  async function finish(m, result, reason) {
    const t = Date.now(),
      updates = {}
    m = {
      ...m,
      left: clocks(m, t),
      result,
      reason,
      ended: t,
      offer: null,
      delta: {},
    }
    if (m.ranked && m.ply >= 2) {
      for (const c of ['w', 'b']) {
        const p = await player(m[c].id),
          old = p.rating[m.category],
          opp = m[other(c)].rating[m.category]
        const next = adjusted(
          old,
          opp,
          p.rated[m.category],
          result === '1/2-1/2' ? 0.5 : Number(result === oppositeResult(c)),
        )
        m.delta[c] = { old, next }
        p.rating[m.category] = next
        p.rated[m.category]++
        updates[c] = p
      }
    }
    await db.transaction(async (q) => {
      const res = await q(
        'UPDATE games SET finished=true,state=$2 WHERE id=$1 AND NOT finished RETURNING id',
        [m.id, JSON.stringify(m)],
      )
      if (!res.rows.length) throw Error('El resultado ya se registró')
      await q('DELETE FROM active_seats WHERE game_id=$1', [m.id])
      for (const p of Object.values(updates))
        await q('UPDATE players SET profile=$2 WHERE id=$1', [
          p.id,
          JSON.stringify(p),
        ])
    })
    games.delete(m.id)
    active.delete(m.w.id)
    active.delete(m.b.id)
    emit(m)
    for (const p of Object.values(updates)) io.to(p.id).emit('profile', p)
  }
  async function expire(m) {
    if (clocks(m)[m.turn] <= 0) {
      await finish(m, ...timeResult(position(m.pgn)))
      return true
    }
    for (const c of ['w', 'b'])
      if (
        !online(m[c].id) &&
        online(m[other(c)].id) &&
        Date.now() - (absent.get(m[c].id) ?? Date.now()) > 90000
      ) {
        await finish(m, oppositeResult(other(c)), 'Abandono por desconexión')
        return true
      }
    return false
  }
  async function match() {
    const list = [...waiting.values()]
    for (const a of list) {
      if (!waiting.has(a.id) || !online(a.id)) continue
      const b = list.find(
        (v) =>
          v.id !== a.id &&
          waiting.has(v.id) &&
          online(v.id) &&
          v.minutes === a.minutes &&
          v.inc === a.inc &&
          v.ranked === a.ranked &&
          Math.abs(a.elo - v.elo) <=
            100 + Math.floor((Date.now() - Math.min(a.at, v.at)) / 10000) * 50,
      )
      if (b) await start(a.id, b.id, { ...settings(a), color: 'random' })
    }
  }
  io.on('connection', (socket) => {
    const id = socket.data.player.id
    socket.join(id)
    absent.delete(id)
    const current = games.get(active.get(id))
    if (current) emit(current)
    if (waiting.has(id)) socket.emit('waiting', waiting.get(id))
    for (const [code, r] of rooms)
      if (r.id === id) socket.emit('waiting', { code, ...r })
    let period = Date.now(),
      count = 0
    let restored = false
    socket.on('restore', async (gameId) => {
      if (
        restored ||
        typeof gameId !== 'string' ||
        !/^[a-f0-9-]{36}$/.test(gameId)
      )
        return
      restored = true
      try {
        const row = (
          await db.rows(
            'SELECT state FROM games WHERE id=$1 AND finished AND ($2=white_id OR $2=black_id)',
            [gameId, id],
          )
        )[0]
        if (row && !active.has(id))
          socket.emit('game', { ...row.state, now: Date.now() })
      } catch (e) {
        console.error('Recuperación de partida:', e.name)
      }
    })
    socket.on('action', (body, ack) => {
      if (typeof ack !== 'function') return
      if (Date.now() - period > 10000) {
        period = Date.now()
        count = 0
      }
      if (++count > 45)
        return ack({ error: 'Demasiadas acciones. Espera unos segundos.' })
      serial(async () => {
        if (!socket.connected) return
        const a = body || {}
        if (a.type === 'cancel') {
          clear(id)
          io.to(id).emit('waiting', null)
          return
        }
        if (['queue', 'create', 'join'].includes(a.type)) {
          available(id)
          if (a.type === 'join') {
            const code = String(a.code).trim().toUpperCase(),
              room = rooms.get(code)
            if (!room) throw Error('La sala ya no está disponible')
            await start(room.id, id, settings(room, true))
            return
          }
          const cfg = settings(a, a.type === 'create')
          clear(id)
          const at = Date.now()
          if (a.type === 'queue') {
            const entry = {
              ...cfg,
              at,
              id,
              elo: (await player(id)).rating[cfg.category],
            }
            waiting.set(id, entry)
            io.to(id).emit('waiting', entry)
            await match()
          } else {
            let code
            do {
              code = randomBytes(4).toString('hex').toUpperCase()
            } while (rooms.has(code))
            const room = { ...cfg, at, id }
            rooms.set(code, room)
            io.to(id).emit('waiting', { ...room, code })
          }
          return
        }
        if (a.type === 'rematch') {
          available(id)
          const old = (
            await db.rows(
              'SELECT state FROM games WHERE id=$1 AND finished AND ($2=white_id OR $2=black_id)',
              [a.game, id],
            )
          )[0]?.state
          if (!old) throw Error('Partida no disponible')
          const col = old.w.id === id ? 'w' : 'b',
            opp = old[other(col)].id
          available(opp)
          if (!online(opp)) throw Error('Tu rival está desconectado')
          if (old.rematch === opp && !old.replayed) {
            const newGame = await start(id, opp, {
              ...settings(old),
              color: other(col),
            })
            old.replayed = newGame.id
          } else if (!old.replayed) {
            old.rematch = id
            io.to(opp).to(id).emit('rematch', { game: old.id, from: id })
          } else throw Error('La revancha ya se jugó')
          await db.rows('UPDATE games SET state=$2 WHERE id=$1', [
            old.id,
            JSON.stringify(old),
          ])
          return
        }
        const prev = games.get(active.get(id))
        if (!prev || prev.id !== a.game)
          throw Error('No tienes esta partida activa')
        const m = structuredClone(prev),
          color = m.w.id === id ? 'w' : 'b'
        if (await expire(m)) return
        const game = position(m.pgn)
        if (a.type === 'move') {
          if (color !== m.turn || a.ply !== m.ply)
            throw Error('La posición ha cambiado')
          game.move({ from: a.from, to: a.to, promotion: a.promotion || 'q' })
          const now = Date.now()
          m.left = clocks(m, now)
          if (!m.left[color])
            return finish(prev, ...timeResult(position(prev.pgn)))
          m.left[color] += m.inc * 1000
          m.pgn = game.pgn()
          m.turn = game.turn()
          m.since = now
          m.ply++
          if (m.offer !== color) m.offer = null
          const end = automatic(game)
          if (end) await finish(m, ...end)
          else await save(m)
        } else if (a.type === 'resign')
          await finish(m, oppositeResult(other(color)), 'Rendición')
        else if (a.type === 'claim') {
          if (
            color !== m.turn ||
            a.ply !== m.ply ||
            typeof a.san !== 'string' ||
            a.san.length > 12
          )
            throw Error('Reclamación inválida')
          game.move(a.san)
          const reason = claimable(game)
          if (!reason)
            throw Error('La jugada anunciada no permite reclamar tablas')
          await finish(m, '1/2-1/2', reason)
        } else if (a.type === 'draw') {
          if (m.offer === other(color))
            await finish(m, '1/2-1/2', 'Tablas por acuerdo')
          else if (color === m.turn && claimable(game))
            await finish(m, '1/2-1/2', claimable(game))
          else {
            m.offer = color
            await save(m)
          }
        } else if (a.type === 'decline') {
          if (m.offer === other(color)) {
            m.offer = null
            await save(m)
          }
        } else throw Error('Acción desconocida')
      }).then(
        () => ack({ ok: true }),
        (e) =>
          ack({
            error: e.message?.startsWith('Invalid move')
              ? 'Movimiento ilegal'
              : e.message,
          }),
      )
    })
    socket.on('disconnect', () =>
      serial(async () => {
        if (online(id)) return
        absent.set(id, Date.now())
        const m = games.get(active.get(id))
        if (m) emit(m)
      }).catch(console.error),
    )
  })
  let ticking = false
  setInterval(async () => {
    if (ticking) return
    ticking = true
    try {
      await serial(async () => {
        for (const m of games.values()) await expire(m)
        for (const [id, at] of absent)
          if (Date.now() - at > 90000) {
            clear(id)
            if (!active.has(id)) absent.delete(id)
          }
        await match()
      })
    } catch (e) {
      console.error('Reloj:', e.message)
    } finally {
      ticking = false
    }
  }, 500).unref()
}
