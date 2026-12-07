import React, { useEffect, useMemo, useState } from 'react'
import {
  RotateCw,
  Download,
  Undo2,
  Redo2,
  Clock3,
  Flag,
  Lightbulb,
  Handshake,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'
import Board from './Board'
import { Avatar } from './Piece'
import {
  position,
  clocks,
  claimable,
  claimMoves,
  automatic,
  other,
  timeResult,
  oppositeResult,
} from '../../shared/chess.js'
import { beep, clockText, exportPGN, read } from '../api'
import { bots, search } from '../bots'
export function makeLocal(cfg, profile) {
  const color =
      cfg.color === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : cfg.color,
    now = Date.now(),
    local = cfg.mode === 'solo'
  const opp = local
    ? { ...profile, name: color === 'w' ? 'Negras' : 'Blancas' }
    : { name: bots[cfg.level][0], avatar: bots[cfg.level][3], look: {} }
  return {
    mode: cfg.mode,
    minutes: cfg.minutes,
    inc: cfg.inc,
    level: cfg.level,
    help: cfg.help,
    id: crypto.randomUUID(),
    color,
    started: now,
    since: now,
    turn: 'w',
    pgn: '',
    ply: 0,
    result: null,
    redo: [],
    left: { w: cfg.minutes * 60000, b: cfg.minutes * 60000 },
    w: color === 'w' ? profile : opp,
    b: color === 'b' ? profile : opp,
  }
}
const Captures = React.memo(function Captures({ game, color }) {
  const history = game.history({ verbose: true }),
    values = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 },
    points = (c) =>
      game
        .board()
        .flat()
        .filter((p) => p?.color === c)
        .reduce((n, p) => n + values[p.type], 0),
    adv = points(color) - points(other(color))
  return (
    <small>
      {history
        .filter((m) => m.color === color && m.captured)
        .map((m) => ({ p: '♟', n: '♞', r: '♜', b: '♝', q: '♛' })[m.captured])
        .join(' ')}{' '}
      {adv > 0 ? ' +' + adv : ''}
    </small>
  )
})
export default function Game({
  m,
  profile,
  local = false,
  review = false,
  action,
  change,
  newLocal,
  go,
  notify,
  rematch,
  premove,
}) {
  const [rot, rotate] = useState(false),
    [index, seek] = useState(null),
    [now, tick] = useState(Date.now()),
    [hint, setHint] = useState(''),
    [thinking, think] = useState(false),
    [engineRetry, retry] = useState(0),
    [dialog, ask] = useState(''),
    [input, setInput] = useState('')
  const engine = useMemo(() => position(m.pgn, m.fen), [m.pgn, m.fen])
  const history = useMemo(() => engine.history({ verbose: true }), [engine])
  const claims = useMemo(() => claimMoves(engine, history), [engine, history])
  const g = useMemo(() => {
    if (index === null) return engine
    const temp = position('', m.fen || history[0]?.before)
    history.slice(0, index).forEach((x) => temp.move(x.san))
    return temp
  }, [index, engine])
  const mine = local ? m.color : m.w.id === profile.id ? 'w' : 'b',
    top = rot !== (mine === 'b') ? 'w' : 'b',
    solo = local && m.mode === 'solo',
    bot = local && !solo,
    ended = !!m.result,
    live = !review && !ended
  const offset = local || !m.now ? 0 : m.now - (m.received || m.now),
    remaining = clocks(m, now + offset)
  function done(state, result, reason) {
    change({ ...state, left: clocks(state), result, reason, ended: Date.now() })
    beep('end')
  }
  function move(from, to, promotion) {
    if (!live || index !== null) return
    if (!local) {
      action({ type: 'move', game: m.id, from, to, promotion, ply: m.ply })
      return
    }
    let next = position(m.pgn, m.fen),
      mov
    try {
      mov = next.move({ from, to, promotion: promotion || 'q' })
    } catch {
      return
    }
    const t = Date.now(),
      left = clocks(m, t)
    if (m.minutes && left[m.turn] <= 0) {
      done(m, ...timeResult(engine))
      return
    }
    left[m.turn] += m.inc * 1000
    const state = {
      ...m,
      pgn: next.pgn(),
      turn: next.turn(),
      left,
      since: t,
      ply: m.ply + 1,
      redo: [],
      steps: [...(m.steps || []), { left: m.left, since: m.since }],
    }
    const result = automatic(next)
    if (result) done(state, ...result)
    else {
      change(state)
      beep(next.inCheck() ? 'check' : mov.captured ? 'capture' : 'move')
    }
  }
  useEffect(() => {
    const id = setInterval(() => tick(Date.now()), 180)
    return () => clearInterval(id)
  }, [])
  useEffect(() => {
    if (live && local && m.minutes && remaining[m.turn] === 0)
      done(m, ...timeResult(engine))
  }, [now, m])
  useEffect(() => {
    setHint('')
    think(false)
    ask('')
  }, [m.pgn, m.id, m.result])
  useEffect(() => {
    if (bot && live && mine !== m.turn && index === null)
      return search(
        engine,
        m.level,
        (s) => move(s.slice(0, 2), s.slice(2, 4), s[4]),
        notify,
      )
  }, [engine, m.id, live, index, engineRetry])
  useEffect(() => {
    if (thinking && live && bot && mine === m.turn)
      return search(
        engine,
        6,
        (s) => {
          setHint(s)
          think(false)
        },
        (e) => {
          think(false)
          notify(e)
        },
      )
  }, [thinking, engine, live])
  function edit(redo = false) {
    const next = position(m.pgn, m.fen),
      stack = [...(m.redo || [])],
      steps = [...(m.steps || [])]
    let left = { ...m.left }
    if (redo) {
      const step = stack.pop()
      if (!step) return
      steps.push({ left })
      next.move(step.san)
      left = step.left
    } else {
      do {
        const mov = next.undo()
        if (!mov) return
        stack.push({ san: mov.san, left })
        left = steps.pop()?.left || left
      } while (bot && next.turn() !== mine && next.history().length)
    }
    seek(null)
    change({
      ...m,
      pgn: next.pgn(),
      turn: next.turn(),
      ply: next.history().length,
      since: Date.now(),
      left,
      redo: stack,
      steps,
      result: null,
      reason: null,
      ended: null,
    })
  }
  function importGame() {
    try {
      const next =
        dialog === 'FEN' ? position('', input.trim()) : position(input.trim())
      const result = automatic(next)
      change({
        ...makeLocal(m, profile),
        fen: next.history({ verbose: true })[0]?.before || next.fen(),
        pgn: next.pgn(),
        ply: next.history().length,
        turn: next.turn(),
        ...(result
          ? { result: result[0], reason: result[1], ended: Date.now() }
          : {}),
      })
      ask('')
      setInput('')
      seek(null)
    } catch {
      notify('Formato inválido. Revisa el texto e inténtalo otra vez.')
    }
  }
  const player = (c) => (
    <div className="player-strip">
      <Avatar value={m[c].avatar} small />
      <div className="player-name">
        <b>{m[c].name}</b>
        <small>
          {c === 'w' ? 'Blancas' : 'Negras'}
          {!local && !review
            ? ' · ' + (m.online?.[c] ? 'En línea' : 'Desconectado')
            : ''}{' '}
          {m[c].rating?.[m.category] || ''}
        </small>
      </div>
      <Captures game={g} color={c} />
      <strong className={'clock ' + (live && m.turn === c ? 'running' : '')}>
        <Clock3 size={15} />
        {m.minutes ? clockText(remaining[c]) : '∞'}
      </strong>
    </div>
  )
  return (
    <>
      <div className="page-title">
        <h1>
          {review
            ? 'Revisión de partida'
            : local
              ? solo
                ? 'Tablero libre'
                : 'Contra ' + bots[m.level][0]
              : m.ranked
                ? 'Partida clasificatoria'
                : 'Partida amistosa'}
        </h1>
      </div>
      <div className="game-layout">
        <div className="game-stage">
          {player(top)}
          <Board
            game={g}
            flip={top === 'w'}
            theme={profile.board}
            looks={{ w: m.w.look, b: m.b.look }}
            analysis={review || local || ended}
            premove={premove && !local && live}
            control={solo ? 'both' : mine}
            onMove={live && index === null ? move : null}
            hint={hint}
          />
          {player(other(top))}
        </div>
        <section className="box game-details">
          <h2>
            {ended
              ? m.reason
              : g.inCheck()
                ? '¡Jaque!'
                : m.turn === 'w'
                  ? 'Juegan blancas'
                  : 'Juegan negras'}
          </h2>
          {ended && (
            <div className="result">
              <b>{m.result}</b>
              {m.delta?.[mine] && (
                <p>
                  Elo {m.delta[mine].old} → {m.delta[mine].next} (
                  {m.delta[mine].next - m.delta[mine].old >= 0 ? '+' : ''}
                  {m.delta[mine].next - m.delta[mine].old})
                </p>
              )}
            </div>
          )}
          <small className="muted">
            {m.minutes
              ? m.minutes + ' min + ' + m.inc + ' s'
              : 'Sin límite de tiempo'}{' '}
            ·{' '}
            {m.mode === 'solo'
              ? 'Local'
              : m.mode === 'bots'
                ? 'Entrenamiento'
                : m.ranked
                  ? 'Clasificatoria'
                  : 'Casual'}
            {ended
              ? ' · ' + clockText(m.ended - m.started) + ' de duración'
              : ''}
          </small>
          <h3>Movimientos</h3>
          <div className="notation">
            {!history.length && (
              <p>El registro empieza con la primera jugada.</p>
            )}
            {history.map((v, i) => (
              <button
                disabled={live && !local}
                className={index === i + 1 ? 'chosen' : ''}
                key={i}
                onClick={() => seek(i + 1)}
              >
                {v.color === 'w' ? v.before.split(' ')[5] + '. ' : ''}
                {v.san}
              </button>
            ))}
          </div>
          {(review || ended || local) && (
            <div className="actions">
              <button
                aria-label="Posición anterior"
                onClick={() => seek(Math.max(0, (index ?? history.length) - 1))}
              >
                <ChevronLeft />
              </button>
              <button
                aria-label="Posición siguiente"
                onClick={() =>
                  seek(
                    (index ?? history.length) + 1 >= history.length
                      ? null
                      : index + 1,
                  )
                }
              >
                <ChevronRight />
              </button>
              {index !== null && (
                <button onClick={() => seek(null)}>Volver al final</button>
              )}
            </div>
          )}
          <div className="actions">
            <button onClick={() => rotate(!rot)}>
              <RotateCw /> Girar
            </button>
            <button onClick={() => exportPGN(position(m.pgn, m.fen), m.result)}>
              <Download /> PGN
            </button>
            {local && !review && (
              <>
                <button disabled={!history.length} onClick={() => edit()}>
                  <Undo2 /> Deshacer
                </button>
                {solo && (
                  <button disabled={!m.redo?.length} onClick={() => edit(true)}>
                    <Redo2 /> Rehacer
                  </button>
                )}
                <button onClick={() => ask('reiniciar')}>Reiniciar</button>
              </>
            )}
            {solo &&
              !review &&
              ['FEN', 'PGN'].map((v) => (
                <button
                  key={v}
                  onClick={() => {
                    ask(v)
                    setInput('')
                  }}
                >
                  Importar {v}
                </button>
              ))}
            {bot && live && m.help && mine === m.turn && (
              <button onClick={() => think(true)}>
                <Lightbulb /> {thinking ? 'Calculando…' : 'Sugerencia'}
              </button>
            )}
            {bot && live && mine !== m.turn && (
              <button onClick={() => retry(engineRetry + 1)}>
                Reintentar motor
              </button>
            )}
            {live && (
              <>
                <button onClick={() => ask('rendición')}>
                  <Flag /> Rendirse
                </button>
                <button
                  onClick={() =>
                    local ? ask('tablas') : action({ type: 'draw', game: m.id })
                  }
                >
                  <Handshake />{' '}
                  {m.offer === other(mine)
                    ? 'Aceptar tablas'
                    : m.offer === mine
                      ? 'Tablas ofrecidas'
                      : claimable(engine)
                        ? 'Reclamar tablas'
                        : 'Tablas'}
                </button>
                {(solo || mine === m.turn) &&
                  claims.length > 0 &&
                  !claimable(engine) && (
                    <label>
                      Reclamar tablas anunciando jugada
                      <select
                        value=""
                        onChange={(e) => {
                          const san = e.target.value
                          if (!san) return
                          if (local) {
                            const probe = position(m.pgn, m.fen)
                            probe.move(san)
                            done(m, '1/2-1/2', claimable(probe))
                          } else
                            action({
                              type: 'claim',
                              game: m.id,
                              ply: m.ply,
                              san,
                            })
                        }}
                      >
                        <option value="">Seleccionar jugada</option>
                        {claims.map((san) => (
                          <option key={san}>{san}</option>
                        ))}
                      </select>
                    </label>
                  )}
                {m.offer === other(mine) && (
                  <button
                    onClick={() => action({ type: 'decline', game: m.id })}
                  >
                    Rechazar
                  </button>
                )}
              </>
            )}
            {ended && !review && (
              <button
                className="primary"
                onClick={() =>
                  local ? newLocal(m) : action({ type: 'rematch', game: m.id })
                }
              >
                {rematch?.game === m.id
                  ? rematch.from === profile.id
                    ? 'Revancha solicitada'
                    : 'Aceptar revancha'
                  : 'Revancha'}
              </button>
            )}
            <button onClick={() => go('inicio')}>Ir al inicio</button>
          </div>
          {dialog && (
            <div className="inline-dialog">
              {['PGN', 'FEN'].includes(dialog) ? (
                <>
                  <label>
                    Posición o partida en {dialog}
                    <textarea
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                    />
                  </label>
                  <button onClick={importGame}>Aplicar</button>
                </>
              ) : (
                <>
                  <b>
                    {dialog === 'reiniciar'
                      ? '¿Reiniciar el tablero?'
                      : dialog === 'tablas'
                        ? '¿Confirmar tablas?'
                        : '¿Confirmar rendición?'}
                  </b>
                  <button
                    onClick={() => {
                      if (dialog === 'reiniciar') newLocal(m)
                      else if (dialog === 'tablas')
                        done(
                          m,
                          '1/2-1/2',
                          claimable(engine) || 'Tablas por acuerdo',
                        )
                      else if (local)
                        done(
                          m,
                          oppositeResult(other(solo ? m.turn : mine)),
                          'Rendición',
                        )
                      else action({ type: 'resign', game: m.id })
                      ask('')
                    }}
                  >
                    Confirmar
                  </button>
                </>
              )}
              <button onClick={() => ask('')}>Cancelar</button>
            </div>
          )}
          {(local || review || ended) && (
            <small className="muted">
              Marca casillas o dibuja flechas con el botón derecho o Mayús y
              arrastre.
            </small>
          )}
        </section>
      </div>
    </>
  )
}
