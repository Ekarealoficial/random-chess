import React, { useEffect, useMemo, useState } from 'react'
import {
  ArrowUpRight,
  ArrowRight,
  Bot,
  Users,
  Globe2,
  Layers3,
  Timer,
  Flame,
  Zap,
  Trophy,
  Hourglass,
  ChevronRight,
  Activity,
  Clock3,
  History,
  Check,
  Palette,
} from 'lucide-react'
import { Chess } from 'chess.js'
import { art, request, read, write } from '../api'
import {
  categories,
  skins,
  types,
  boards,
  oppositeResult,
  defaultLook,
} from '../../shared/chess.js'
import { Avatar, Piece, names } from './Piece'
import Board from './Board'
const symbols = [Zap, Flame, Timer, Hourglass]
const spans = ['Menos de 3 min', '3 a 9 min', '10 a 29 min', '30 min o más']
const titles = ['Bullet', 'Blitz', 'Rapid', 'Clásico']
export function Home({ p, go, history, open }) {
  return (
    <>
      <div className="page-title home-title">
        <h1>
          Sala de juego<span>.</span>
        </h1>
        <span className="date">
          {new Intl.DateTimeFormat('es', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
          }).format(new Date())}
        </span>
      </div>
      <section className="hero">
        <img
          src={art('hero')}
          alt="Caballo de marfil sobre un tablero con fondo coral"
        />
        <div>
          <span className="hero-kicker">
            <Globe2 size={15} /> MULTIJUGADOR
          </span>
          <h2>
            JUEGA
            <br />
            EN LÍNEA<span>.</span>
          </h2>
          <p>Encuentra un rival y juega a tu ritmo.</p>
          <button onClick={() => go('online')}>
            Buscar partida <ArrowRight size={17} />
          </button>
        </div>
      </section>
      <div className="section-head">
        <h2>Modos de juego</h2>
      </div>
      <div className="mode-grid">
        {[
          [
            'bots',
            'Contra bots',
            'Entrena con Stockfish',
            Bot,
            'Robot de pantalla verde',
          ],
          [
            'amigo',
            'Con un amigo',
            'Crea una sala privada',
            Users,
            'Dos peones sobre un tablero lila',
          ],
          [
            'solo',
            'En solitario',
            'Explora el tablero libre',
            Layers3,
            'Torre negra sobre fondo ámbar',
          ],
        ].map(([id, title, sub, Icon, alt]) => (
          <button className={'mode-card ' + id} key={id} onClick={() => go(id)}>
            <div className="card-image">
              <img src={art(id)} alt={alt} />
            </div>
            <div className="card-info">
              <div>
                <h3>{title}</h3>
                <span>{sub}</span>
              </div>
              <ArrowUpRight size={20} />
            </div>
          </button>
        ))}
      </div>
      <div className="section-head">
        <h2>Tu clasificación</h2>
        <button className="text-link" onClick={() => go('ranking')}>
          Ver ranking <ArrowRight size={15} />
        </button>
      </div>
      <div className="elo-grid">
        {categories.map((c, i) => {
          const I = symbols[i]
          return (
            <div className={'elo-box elo-' + i} key={c}>
              <I size={19} />
              <div>
                <span>{titles[i]}</span>
                <strong>{p.rating[c]}</strong>
              </div>
            </div>
          )
        })}
      </div>
      {history.length > 0 && (
        <>
          <div className="section-head">
            <h2>Últimas partidas</h2>
            <button className="text-link" onClick={() => go('historial')}>
              Ver historial <ArrowRight size={15} />
            </button>
          </div>
          <HistoryList list={history.slice(0, 3)} profile={p} open={open} />
        </>
      )}
    </>
  )
}
export function HistoryList({ list, profile, open }) {
  if (!list.length)
    return (
      <div className="box empty">
        <History />
        <h3>Aún no hay partidas</h3>
        <p>
          Las partidas terminadas aparecerán aquí para que puedas revisarlas.
        </p>
      </div>
    )
  return (
    <div className="box history-list">
      {list.map((m) => {
        const c = m.mode ? m.color : m.w.id === profile.id ? 'w' : 'b',
          opp = m[c === 'w' ? 'b' : 'w']
        return (
          <button key={m.id} onClick={() => open(m)}>
            <Avatar small value={opp.avatar} />
            <div>
              <b>{opp.name}</b>
              <small>
                {m.mode === 'solo'
                  ? 'Solitario'
                  : m.mode === 'bots'
                    ? 'Bot'
                    : m.ranked
                      ? 'Clasificatoria'
                      : 'Casual'}{' '}
                · {m.minutes ? m.minutes + ' + ' + m.inc : 'Sin reloj'} ·{' '}
                {new Date(m.started).toLocaleDateString('es')}
              </small>
            </div>
            <strong>{m.result}</strong>
            <span>
              {Math.max(0, Math.round((m.ended - m.started) / 60000))} min
            </span>
            <ChevronRight size={16} />
          </button>
        )
      })}
    </div>
  )
}
export function Stats({ p, list, open, go }) {
  const [cat, C] = useState('Todas'),
    online = list
      .filter((m) => !m.mode && (cat === 'Todas' || m.category === cat))
      .sort((a, b) => a.ended - b.ended),
    r = online.map((m) => {
      const col = m.w.id === p.id ? 'w' : 'b'
      return {
        win: m.result === oppositeResult(col),
        draw: m.result === '1/2-1/2',
        elo: m.delta?.[col]?.next,
      }
    }),
    wins = r.filter((x) => x.win).length,
    draws = r.filter((x) => x.draw).length,
    elos = [800, ...r.map((x) => x.elo).filter((v) => v !== undefined)],
    streak = [...r].reverse().findIndex((x) => !x.win)
  const hi = Math.max(...elos) + 15,
    lo = Math.min(...elos) - 15
  return (
    <>
      <div className="page-title">
        <h1>Historial y estadísticas</h1>
      </div>
      <section className="box form">
        <label>
          Modalidad
          <select value={cat} onChange={(e) => C(e.target.value)}>
            {['Todas', ...categories].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <div className="stat-grid">
          {[
            ['Jugadas', r.length],
            ['Victorias', wins],
            ['Derrotas', r.length - wins - draws],
            ['Tablas', draws],
            [
              'Victorias (%)',
              r.length ? Math.round((100 * wins) / r.length) + '%' : '—',
            ],
            ['Racha actual', streak < 0 ? r.length : streak],
            ['Elo máximo', Math.max(...elos)],
            ['Elo actual', cat === 'Todas' ? 'Por modalidad' : p.rating[cat]],
          ].map(([n, v]) => (
            <div key={n}>
              <small>{n}</small>
              <b>{v}</b>
            </div>
          ))}
        </div>
        {cat !== 'Todas' && (
          <>
            <h3>Evolución del Elo · {cat}</h3>
            <svg
              className="chart"
              viewBox="0 0 500 90"
              role="img"
              aria-label={'Evolución del Elo: ' + elos.join(', ')}
            >
              <polyline
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
                points={elos
                  .map(
                    (n, i) =>
                      5 +
                      (490 * i) / Math.max(1, elos.length - 1) +
                      ',' +
                      (83 - (75 * (n - lo)) / (hi - lo)),
                  )
                  .join(' ')}
              />
            </svg>
          </>
        )}
      </section>
      <div className="section-head">
        <h2>Partidas terminadas</h2>
      </div>
      <HistoryList
        list={cat === 'Todas' ? list : list.filter((m) => m.category === cat)}
        profile={p}
        open={open}
      />
    </>
  )
}
export function Ranking({ connected }) {
  const [cat, C] = useState('Rapid'),
    [rows, R] = useState(null),
    [error, E] = useState(''),
    [nonce, N] = useState(0)
  useEffect(() => {
    let ok = true
    R(null)
    E('')
    if (connected)
      request('ranking?category=' + cat)
        .then((r) => ok && R(r))
        .catch(() => ok && E('No se pudo cargar la clasificación'))
    return () => {
      ok = false
    }
  }, [cat, connected, nonce])
  return (
    <>
      <div className="page-title">
        <h1>Clasificación global</h1>
      </div>
      <div className="tabs">
        {categories.map((c, i) => (
          <button
            key={c}
            className={c === cat ? 'chosen' : ''}
            onClick={() => C(c)}
          >
            {titles[i]}
          </button>
        ))}
      </div>
      <section className="box">
        <h2>
          <Trophy /> {cat === 'Classical' ? 'Clásico' : cat}
        </h2>
        {!connected ? (
          <p>Conecta con el servidor para consultar el ranking.</p>
        ) : error ? (
          <button onClick={() => N(nonce + 1)}>{error} · Reintentar</button>
        ) : !rows ? (
          <p>Cargando clasificación…</p>
        ) : !rows.length ? (
          <p>
            Aún no se han registrado partidas clasificatorias en esta modalidad.
          </p>
        ) : (
          <ol className="ranking">
            {rows.map((r, i) => (
              <li key={i}>
                <span>{i + 1}</span>
                <Avatar value={r.avatar} small />
                <b>{r.name}</b>
                <strong>{r.elo} Elo</strong>
              </li>
            ))}
          </ol>
        )}
      </section>
    </>
  )
}
export function Customize({ p, save }) {
  const [board, B] = useState(p.board),
    [look, L] = useState(p.look),
    [g, G] = useState(() => new Chess()),
    [busy, S] = useState(false)
  return (
    <>
      <div className="page-title">
        <h1>Personalización</h1>
      </div>
      <div className="setup-layout">
        <section className="box form">
          <h2>
            <Palette /> Tablero y piezas
          </h2>
          <label>
            Tablero
            <select value={board} onChange={(e) => B(e.target.value)}>
              {Object.keys(boards).map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          <div className="swatches">
            {Object.entries(boards).map(([n, [l, d]]) => (
              <button
                key={n}
                aria-label={n}
                title={n}
                onClick={() => B(n)}
                style={{
                  background:
                    'linear-gradient(45deg,' + l + ' 50%,' + d + ' 50%)',
                }}
              >
                {board === n && <Check />}
              </button>
            ))}
          </div>
          <label>
            Conjunto completo
            <select
              value={new Set(Object.values(look)).size === 1 ? look.k : ''}
              onChange={(e) =>
                L(Object.fromEntries(types.map((t) => [t, e.target.value])))
              }
            >
              <option disabled value="">
                Personalizado
              </option>
              {skins.map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          <div className="fields skin-fields">
            {types.map((t) => (
              <label key={t}>
                {names[t]}
                <select
                  value={look[t]}
                  onChange={(e) => L({ ...look, [t]: e.target.value })}
                >
                  {skins.map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          <button
            className="primary"
            disabled={busy}
            onClick={async () => {
              S(true)
              try {
                await save({ look, board })
              } finally {
                S(false)
              }
            }}
          >
            Guardar personalización
          </button>
        </section>
        <div>
          <h2>Vista previa</h2>
          <Board
            game={g}
            theme={board}
            looks={{ w: look, b: look }}
            onMove={(from, to, promotion) => {
              const next = new Chess()
              if (g.history().length) next.loadPgn(g.pgn())
              next.move({ from, to, promotion })
              G(next)
            }}
          />
        </div>
      </div>
    </>
  )
}
export function Config({
  p,
  save,
  sound,
  setSound,
  theme,
  setTheme,
  premove,
  setPre,
  notify,
}) {
  const [name, N] = useState(p.name),
    [avatar, A] = useState(p.avatar),
    [busy, B] = useState(false)
  async function upload(file) {
    if (!file) return
    if (
      !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
      file.size > 512000
    )
      return notify('Elige un PNG, JPEG o WebP de hasta 500 KB')
    try {
      const im = await createImageBitmap(file)
      if (im.width * im.height > 12000000) throw Error()
      const c = document.createElement('canvas')
      c.width = c.height = 96
      const ctx = c.getContext('2d'),
        s = Math.min(im.width, im.height)
      ctx.drawImage(
        im,
        (im.width - s) / 2,
        (im.height - s) / 2,
        s,
        s,
        0,
        0,
        96,
        96,
      )
      im.close()
      A(c.toDataURL('image/webp', 0.82))
    } catch {
      notify('No se pudo abrir la imagen')
    }
  }
  return (
    <>
      <div className="page-title">
        <h1>Configuración</h1>
      </div>
      <div className="setup-layout">
        <form
          className="box form"
          onSubmit={async (e) => {
            e.preventDefault()
            B(true)
            try {
              await save({ name: name.trim(), avatar })
            } finally {
              B(false)
            }
          }}
        >
          <h2>Mi perfil</h2>
          <Avatar value={avatar} />
          <label>
            Nombre visible
            <input
              required
              maxLength={24}
              value={name}
              onChange={(e) => N(e.target.value)}
            />
          </label>
          <label>Avatar</label>
          <div className="avatars">
            {['knight', 'rook', 'bishop', 'pawn', 'queen', 'king'].map((n) => (
              <button
                type="button"
                key={n}
                aria-label={'Avatar ' + n}
                className={n === avatar ? 'chosen' : ''}
                onClick={() => A(n)}
              >
                <Avatar small value={n} />
              </button>
            ))}
          </div>
          <label>
            Subir una imagen · máximo 500 KB
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => upload(e.target.files[0])}
            />
          </label>
          <small>
            El perfil se vincula a este navegador. Si borras sus datos, podrías
            perder el acceso.
          </small>
          <button className="primary" disabled={busy || !name.trim()}>
            Guardar perfil
          </button>
        </form>
        <section className="box form">
          <h2>Preferencias</h2>
          <label>
            Tema
            <select value={theme} onChange={(e) => setTheme(e.target.value)}>
              <option value="dark">Oscuro</option>
              <option value="light">Claro</option>
            </select>
          </label>
          <label className="toggle">
            <input
              type="checkbox"
              checked={sound}
              onChange={(e) => setSound(e.target.checked)}
            />{' '}
            Sonidos de partida
          </label>
          <label className="toggle">
            <input
              type="checkbox"
              checked={premove}
              onChange={(e) => setPre(e.target.checked)}
            />{' '}
            Premovimientos en línea
          </label>
        </section>
      </div>
    </>
  )
}
