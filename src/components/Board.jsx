import React, { useEffect, useMemo, useRef, useState } from 'react'
import { boards } from '../../shared/chess.js'
import { Piece, names } from './Piece'
import { useBoardMotion } from '../visual.js'
export default function Board({
  game,
  flip = false,
  theme = 'Clásico verde',
  looks = {},
  onMove,
  control = 'both',
  analysis = false,
  premove = false,
  hint,
}) {
  const [ghost, G] = useState(null),
    [annotating, A] = useState(false)
  const [selected, select] = useState(null),
    [marks, mark] = useState([]),
    [promote, setPromote] = useState(null),
    [pre, setPre] = useState(null)
  const drag = useRef(null),
    el = useRef(null),
    fen = game.fen()
  const files = (flip ? 'hgfedcba' : 'abcdefgh').split(''),
    ranks = flip ? [1, 2, 3, 4, 5, 6, 7, 8] : [8, 7, 6, 5, 4, 3, 2, 1]
  const texture = {
    Madera: 'madera',
    Mármol: 'marmol',
    Espacial: 'espacial',
    Retro: 'retro',
  }[theme]
  const last = useMemo(
      () => game.history({ verbose: true }).at(-1),
      [game, fen],
    ),
    cols = boards[theme] || boards['Clásico verde']
  const markDrop = useBoardMotion(React, el, fen, flip, last)
  useEffect(() => {
    select(null)
    mark([])
    setPromote(null)
  }, [fen])
  useEffect(() => {
    if (pre && control === game.turn()) {
      setPre(null)
      if (
        game
          .moves({ verbose: true })
          .some((m) => m.from === pre.from && m.to === pre.to)
      )
        onMove(pre.from, pre.to, pre.promotion)
    }
  }, [fen, pre, control])
  const canSelect = (p) =>
    p &&
    !!onMove &&
    (control === 'both'
      ? p.color === game.turn()
      : p.color === control && (game.turn() === control || premove))
  const legal = selected ? game.moves({ square: selected, verbose: true }) : []
  function move(from, to, promotion) {
    const p = game.get(from)
    if (!canSelect(p) || from === to) return
    const pending = control !== 'both' && control !== game.turn()
    if (
      !pending &&
      !game.moves({ square: from, verbose: true }).some((m) => m.to === to)
    )
      return
    if (p.type === 'p' && ['1', '8'].includes(to[1]) && !promotion) {
      setPromote({ from, to, color: p.color })
      return
    }
    select(null)
    if (pending) setPre({ from, to, promotion })
    else onMove(from, to, promotion)
  }
  function tap(sq) {
    if (selected === sq) {
      select(null)
      return
    }
    if (canSelect(game.get(sq))) {
      select(sq)
      setPre(null)
    } else if (selected) move(selected, sq)
  }
  const at = (e) =>
    document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-square]')
      ?.dataset.square
  function point(s) {
    return [files.indexOf(s[0]) + 0.5, ranks.indexOf(Number(s[1])) + 0.5]
  }
  function pointerEnd(e) {
    G(null)
    const d = drag.current
    drag.current = null
    if (!d) return
    const to = at(e)
    if (!to) return
    if (d.mark) {
      if (analysis) {
        const val = d.from + to
        mark((ms) =>
          ms.includes(val) ? ms.filter((m) => m !== val) : [...ms, val],
        )
      }
      return
    }
    if (to === d.from) tap(to)
    else {
      if (ghost?.from === d.from) markDrop(d.from, to)
      move(d.from, to)
    }
  }
  return (
    <div className={'board-wrap' + (analysis ? ' has-annotation' : '')}>
      <div
        ref={el}
        className="board"
        role="group"
        aria-label="Tablero de ajedrez"
        style={{
          '--light-square': cols[0],
          '--dark-square': cols[1],
          '--texture': texture
            ? 'url(./art/textura-' + texture + '.webp)'
            : 'none',
        }}
        onContextMenu={(e) => e.preventDefault()}
        onPointerUp={pointerEnd}
        onPointerMove={(e) => {
          const d = drag.current
          if (!d || d.mark || !canSelect(game.get(d.from))) return
          if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6) {
            const box = el.current.getBoundingClientRect()
            G({ from: d.from, x: e.clientX - box.left, y: e.clientY - box.top })
          }
        }}
        onPointerCancel={() => {
          drag.current = null
          G(null)
        }}
      >
        {ranks.flatMap((r, ri) =>
          files.map((f, fi) => {
            const s = f + r,
              p = game.get(s),
              dark = (ri + fi) % 2 === 1,
              l = legal.some((m) => m.to === s)
            return (
              <button
                key={s}
                data-square={s}
                aria-label={
                  s +
                  (p
                    ? ' ' +
                      names[p.type] +
                      ' ' +
                      (p.color === 'w' ? 'blancas' : 'negras')
                    : '')
                }
                className={
                  'square ' +
                  (dark ? 'dark ' : '') +
                  ([last?.from, last?.to].includes(s) ? 'last ' : '') +
                  (selected === s || pre?.to === s ? 'selected ' : '') +
                  (game.inCheck() && p?.type === 'k' && p.color === game.turn()
                    ? 'check '
                    : '') +
                  (marks.includes(s + s) ? 'marked' : '')
                }
                onPointerDown={(e) => {
                  if (e.button !== 0 && e.button !== 2) return
                  drag.current = {
                    from: s,
                    mark: e.button === 2 || e.shiftKey || annotating,
                    x: e.clientX,
                    y: e.clientY,
                  }
                  e.currentTarget.setPointerCapture(e.pointerId)
                }}
                onClick={(e) => {
                  if (e.detail === 0) tap(s)
                }}
              >
                {fi === 0 && <small className="rank">{r}</small>}
                {ri === 7 && <small className="file">{f}</small>}
                {p && ghost?.from !== s && (
                  <Piece
                    type={p.type}
                    color={p.color}
                    skin={looks[p.color]?.[p.type]}
                  />
                )}{' '}
                {l && <i className={'legal ' + (p ? 'capture' : '')} />}
              </button>
            )
          }),
        )}
        {ghost && game.get(ghost.from) && (
          <span className="drag-piece" style={{ left: ghost.x, top: ghost.y }}>
            <Piece
              {...game.get(ghost.from)}
              skin={
                looks[game.get(ghost.from).color]?.[game.get(ghost.from).type]
              }
            />
          </span>
        )}
        <svg className="arrows" viewBox="0 0 8 8">
          <defs>
            <marker
              id="arrowpoint"
              markerWidth="2"
              markerHeight="2"
              refX="1.1"
              refY="1"
              orient="auto"
            >
              <path d="M0 0 2 1 0 2Z" fill="#df783b" />
            </marker>
          </defs>
          {[
            ...marks.filter((m) => m.slice(0, 2) !== m.slice(2)),
            ...(hint ? [hint] : []),
          ].map((m) => {
            const [x, y] = point(m.slice(0, 2)),
              [xx, yy] = point(m.slice(2, 4))
            return (
              <line
                key={m}
                x1={x}
                y1={y}
                x2={xx}
                y2={yy}
                stroke="#df783b"
                opacity=".86"
                strokeWidth=".16"
                markerEnd="url(#arrowpoint)"
              />
            )
          })}
        </svg>
      </div>
      {analysis && (
        <button
          className={'annotate ' + (annotating ? 'chosen' : '')}
          aria-pressed={annotating}
          onClick={() => A(!annotating)}
        >
          Marcar casillas y flechas
        </button>
      )}
      {promote && (
        <div className="promotion box">
          <b>Promocionar peón</b>
          {['q', 'r', 'b', 'n'].map((t) => (
            <button
              key={t}
              aria-label={names[t]}
              onClick={() => {
                move(promote.from, promote.to, t)
                setPromote(null)
              }}
            >
              <Piece type={t} color={promote.color} />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
