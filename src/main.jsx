import {Recovery} from './components/Recovery'
import {safeProfile} from './storage'
import React, { useCallback, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  House,
  Globe2,
  Bot,
  Layers3,
  Users,
  Palette,
  Trophy,
  History,
  Settings2,
  Menu,
  X,
  ChevronRight,
  PanelLeft,
  Volume2,
  VolumeX,
  ArrowUpRight,
  Radio,
  LoaderCircle,
} from 'lucide-react'
import '@fontsource/dm-sans/latin-400.css'
import '@fontsource/dm-sans/latin-500.css'
import '@fontsource/dm-sans/latin-700.css'
import '@fontsource/barlow-condensed/latin-700.css'
import '@fontsource/barlow-condensed/latin-800.css'
import './style.css'
import { initialProfile, session, request, read, write, beep } from './api'
import { Avatar } from './components/Piece'
import Setup from './components/Setup'
import Game, { makeLocal } from './components/Game'
import { Home, Config, Customize, Stats, Ranking } from './components/Club'
const nav = [
  ['inicio', 'Inicio', House],
  ['online', 'Jugar en línea', Globe2],
  ['bots', 'Contra bots', Bot],
  ['solo', 'En solitario', Layers3],
  ['amigo', 'Con un amigo', Users],
  ['skins', 'Personalización', Palette],
  ['ranking', 'Clasificación', Trophy],
  ['historial', 'Historial', History],
  ['config', 'Configuración', Settings2],
]
const route = () => location.hash.slice(1) || 'inicio'
function usePref(key, def) {
  const [v, S] = useState(() => read(key, def))
  return [
    v,
    (val) => {
      S(val)
      write(key, val)
    },
  ]
}
function App() {
  const [page, P] = useState(route),
    [drawer, D] = useState(false),
    [p, setP] = useState(initialProfile),
    [connected, C] = useState(false),
    [attempt, tryAgain] = useState(0),
    [connError, E] = useState(''),
    [wait, W] = useState(null),
    [net, M] = useState(() => read('last-online', null)),
    [local, L] = useState(() => read('local', null)),
    [review, V] = useState(() => read('review', null)),
    [rematch, R] = useState(null),
    [history, H] = useState(() => read('history', [])),
    [localHistory, LH] = useState(() => read('local-history', [])),
    [msg, N] = useState(''),
    [busy, B] = useState(false)
  const [theme, T] = usePref('theme', 'dark'),
    [sound, S] = usePref('sound', true),
    [pre, F] = usePref('premove', false)
  const socket = useRef(null),
    toast = useRef(null),
    last = useRef(null),
    joined = useRef(''),
    fetchGen = useRef(0)
  const notify = useCallback((s) => {
    N(s)
    clearTimeout(toast.current)
    toast.current = setTimeout(() => N(''), 5500)
  }, [])
  const go = useCallback((s) => {
    location.hash = s
    P(s)
    D(false)
  }, [])
  const putProfile = (v) => {
    setP(safeProfile(v))
    write('profile', v)
  }
  async function loadHistory() {
    const gen = ++fetchGen.current,
      rows = []
    for (let offset = 0; ; offset += 100) {
      const chunk = await request('history?offset=' + offset)
      rows.push(...chunk)
      if (chunk.length < 100) break
    }
    if (gen === fetchGen.current) {
      H(rows)
      try {
        write('history', rows.slice(0, 30))
      } catch {}
    }
  }
  useEffect(() => {
    const f = () => {
      P(route())
      D(false)
      window.scrollTo(0, 0)
    }
    addEventListener('hashchange', f)
    return () => removeEventListener('hashchange', f)
  }, [])
  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])
  useEffect(() => {
    let done = false,
      s,
      retryTimer
    async function connect() {
      try {
        const info = await session()
        if (done) {
          info.socket.disconnect()
          return
        }
        let profile = info.profile
        const patch = read('pending-profile', null)
        if (patch) {
          profile = await request('me', 'PATCH', patch)
          write('pending-profile', null)
        }
        putProfile(profile)
        s = info.socket
        socket.current = s
        s.on('connect', () => {
          const previous = read('last-online', null)
          if (previous && !previous.result) s.emit('restore', previous.id)
          C(true)
          E('')
          loadHistory().catch(() =>
            notify('No se pudo actualizar el historial'),
          )
        })
        s.on('disconnect', () => {
          C(false)
          E('Reconectando…')
        })
        s.on('connect_error', () => {
          C(false)
          E('Servidor desconectado')
        })
        s.on('profile', putProfile)
        s.on('waiting', W)
        s.on('rematch', R)
        s.on('game', (g) => {
          if (
            last.current &&
            g.id === last.current.id &&
            g.ply > last.current.ply
          )
            beep(
              g.result
                ? 'end'
                : g.pgn.includes('#') || g.pgn.trim().endsWith('+')
                  ? 'check'
                  : g.pgn.trim().split(/\s+/).slice(-2).join('').includes('x')
                    ? 'capture'
                    : 'move',
            )
          g.received = Date.now()
          last.current = g
          M(g)
          write('last-online', g)
          W(null)
          go('partida')
          if (g.result) loadHistory().catch(() => {})
        })
        s.connect()
      } catch (e) {
        if (!done) {
          C(false)
          E(
            e.status === 401
              ? 'La sesión guardada ha caducado'
              : 'Servidor sin conexión',
          )
          if (e.status !== 401) retryTimer = setTimeout(connect, 12000)
        }
      }
    }
    connect()
    return () => {
      done = true
      clearTimeout(retryTimer)
      s?.disconnect()
    }
  }, [attempt])
  async function action(body) {
    if (!socket.current?.connected) {
      notify('Esperando conexión con el servidor')
      return false
    }
    B(true)
    try {
      const r = await socket.current.timeout(10000).emitWithAck('action', body)
      if (r?.error) {
        notify(r.error)
        return false
      }
      return true
    } catch {
      notify('No se recibió confirmación del servidor')
      return false
    } finally {
      B(false)
    }
  }
  useEffect(() => {
    if (connected && page.startsWith('sala/') && joined.current !== page) {
      joined.current = page
      action({ type: 'join', code: page.slice(5) }).then((ok) => {
        if (!ok) go('amigo')
      })
    }
    if (!page.startsWith('sala/')) joined.current = ''
  }, [connected, page])
  async function save(patch) {
    try {
      if (connected) {
        putProfile(await request('me', 'PATCH', patch))
        notify('Cambios guardados')
      } else {
        write('pending-profile', { ...read('pending-profile', {}), ...patch })
        putProfile({ ...p, ...patch })
        notify('Guardado en este dispositivo. Se sincronizará al conectar.')
      }
    } catch (e) {
      notify(e.message)
    }
  }
  function updateLocal(v) {
    L(v)
    write('local', v)
    const list = read('local-history', []).filter((x) => x.id !== v.id)
    if (v.result) list.unshift(v)
    write('local-history', list.slice(0, 100))
    LH(list.slice(0, 100))
  }
  function startLocal(cfg) {
    updateLocal(makeLocal(cfg, p))
    go('local')
  }
  function open(m) {
    V(m)
    write('review', m)
    go('revision')
  }
  const all = [...history, ...localHistory].sort((a, b) => b.ended - a.ended),
    active = nav.find((a) => a[0] === page),
    liveNet = net && !net.result,
    localOpen = local && !local.result,
    gamePage =
      (page === 'partida' && net) ||
      (page === 'local' && local) ||
      (page === 'revision' && review)
  const link = ([id, label, Icon]) => (
    <button
      key={id}
      className={'nav-link ' + (page === id ? 'active' : '')}
      onClick={() => go(id)}
    >
      <Icon size={18} />
      {label}
      {page === id && <i />}
    </button>
  )
  return (
    <div className="app">
      {drawer && (
        <button
          className="scrim"
          aria-label="Cerrar menú"
          onClick={() => D(false)}
        />
      )}
      <aside className={'sidebar ' + (drawer ? 'opened' : '')}>
        <button className="brand" onClick={() => go('inicio')}>
          <img src="./mark.svg" alt="" />
          <span>
            Random<b>Chess</b>
          </span>
        </button>
        <nav>
          <small>JUGAR</small>
          {nav.slice(0, 5).map(link)}
          <small>MI CLUB</small>
          {nav.slice(5, 8).map(link)}
        </nav>
        <div className="sidebar-foot">
          {link(nav[8])}
          <div className="profile-button">
            <button onClick={() => go('config')}>
              <Avatar small value={p.avatar} />
              <span>
                <b>{p.name}</b>
                <small>Perfil de jugador</small>
              </span>
              <ChevronRight size={15} />
            </button>
          </div>
        </div>
      </aside>
      <div className={'workspace' + (gamePage ? ' game-workspace' : '')}>
        <header>
          <div className="crumb">
            <button
              className="mobile-menu"
              aria-label="Abrir menú"
              onClick={() => D(true)}
            >
              <Menu />
            </button>
            <span className="checker" />
            <b>Club de ajedrez</b>
            <ChevronRight size={14} />
            <span>
              {active?.[1] || (gamePage ? 'Tablero' : 'Sala privada')}
            </span>
          </div>
          <div className="header-right">
            <button
              className="connection"
              onClick={() => {
                if (!connected) tryAgain(attempt + 1)
                else notify('Servidor multijugador conectado')
              }}
              title={connected ? 'Estado de conexión' : 'Reintentar conexión'}
            >
              <i className={connected ? 'on' : ''} />
              {connected ? 'En línea' : connError || 'Conectando'}
            </button>
            <button
              className="icon-btn"
              aria-label={sound ? 'Silenciar' : 'Activar sonidos'}
              onClick={() => S(!sound)}
            >
              {sound ? <Volume2 size={18} /> : <VolumeX size={18} />}
            </button>
          </div>
        </header>
        <main>
          {liveNet && page !== 'partida' && (
            <button className="resume" onClick={() => go('partida')}>
              Volver a la partida en línea <ArrowUpRight size={16} />
            </button>
          )}
          {localOpen && page === 'inicio' && (
            <button className="resume" onClick={() => go('local')}>
              Continuar partida local <ArrowUpRight size={16} />
            </button>
          )}
          {wait && !['online', 'amigo', 'partida'].includes(page) && (
            <button
              className="resume"
              onClick={() => go(wait.code ? 'amigo' : 'online')}
            >
              Volver a la sala de espera
            </button>
          )}
          {page === 'inicio' ? (
            <Home p={p} go={go} history={all} open={open} />
          ) : ['online', 'solo', 'amigo', 'bots'].includes(page) ? (
            <Setup
              key={page}
              mode={page}
              wait={wait}
              connected={connected}
              action={action}
              notify={notify}
              busy={busy}
              startLocal={startLocal}
            />
          ) : page === 'skins' ? (
            <Customize p={p} save={save} />
          ) : page === 'config' ? (
            <Config
              key={p.id || 'local'}
              p={p}
              save={save}
              theme={theme}
              setTheme={T}
              sound={sound}
              setSound={S}
              premove={pre}
              setPre={F}
              notify={notify}
            />
          ) : page === 'historial' ? (
            <Stats p={p} list={all} open={open} go={go} />
          ) : page === 'ranking' ? (
            <Ranking connected={connected} />
          ) : gamePage ? (
            <Game
              key={gamePage.id + page}
              m={gamePage}
              local={page === 'local'}
              review={page === 'revision'}
              profile={p}
              action={action}
              change={updateLocal}
              newLocal={startLocal}
              go={go}
              notify={notify}
              rematch={rematch}
              premove={pre}
            />
          ) : page.startsWith('sala/') ? (
            <div className="box waiting">
              <Radio />
              <h2>Entrando a la sala…</h2>
              <p>
                {connected
                  ? 'Comprobando invitación'
                  : 'Esperando conexión con el servidor'}
              </p>
              <button onClick={() => go('amigo')}>Volver</button>
            </div>
          ) : (
            <Home p={p} go={go} history={all} open={open} />
          )}
        </main>
      </div>
      {msg && (
        <div className="toast" role="status">
          {msg}
          <button aria-label="Cerrar aviso" onClick={() => N('')}>
            <X size={15} />
          </button>
        </div>
      )}
    </div>
  )
}
createRoot(document.getElementById('root')).render(<Recovery><App /></Recovery>)
if (import.meta.env.PROD && 'serviceWorker' in navigator)
  window.addEventListener('load', () =>
    navigator.serviceWorker.register('./sw.js').catch(console.error),
  )
