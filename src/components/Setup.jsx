import React, { useState, useEffect } from 'react'
import { Clock3, ArrowRight, Copy, Radio, Users, Plus } from 'lucide-react'
import { presets, category, categories } from '../../shared/chess.js'
import { art, clockText } from '../api'
import { bots } from '../bots'
import { Avatar } from './Piece'
const byGroup = [
  presets.slice(0, 3),
  presets.slice(3, 7),
  presets.slice(7, 10),
  presets.slice(10),
]
export function Waiting({ wait, action, notify }) {
  const [now, set] = useState(Date.now())
  useEffect(() => {
    const id = setInterval(() => set(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])
  const url = location.href.split('#')[0] + '#sala/' + wait.code
  return (
    <section className="box waiting">
      <Radio size={44} className="pulse" />
      <h2>{wait.code ? 'Sala de espera' : 'Buscando rival'}</h2>
      <p>
        {wait.minutes} + {wait.inc} ·{' '}
        {wait.ranked ? 'Clasificatoria' : 'Casual'} · {clockText(now - wait.at)}
      </p>
      {wait.code && (
        <>
          <p>Comparte este código o enlace con tu rival.</p>
          <strong className="room-code">{wait.code}</strong>
          <button
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(url)
                notify('Enlace copiado')
              } catch {
                notify(url)
              }
            }}
          >
            <Copy size={16} /> Copiar enlace
          </button>
        </>
      )}
      <button onClick={() => action({ type: 'cancel' })}>
        Cancelar espera
      </button>
    </section>
  )
}
export default function Setup({
  mode,
  connected,
  action,
  startLocal,
  wait,
  notify,
  busy,
}) {
  const [minutes, M] = useState(mode === 'solo' || mode === 'bots' ? 0 : 10),
    [inc, I] = useState(0),
    [color, C] = useState('random'),
    [ranked, R] = useState(true),
    [level, L] = useState(0),
    [code, K] = useState(''),
    [help, H] = useState(true)
  const online = ['online', 'amigo'].includes(mode)
  if (online && wait)
    return <Waiting wait={wait} action={action} notify={notify} />
  const title = {
    online: 'Jugar en línea',
    amigo: 'Jugar con un amigo',
    bots: 'Jugar contra bots',
    solo: 'Jugar en solitario',
  }[mode]
  return (
    <>
      <div className="page-title">
        <h1>{title}</h1>
      </div>
      <div className="setup-layout">
        <section className="box form">
          {mode === 'bots' && (
            <>
              <h2>Elige tu rival</h2>
              <div className="bot-identity">
                <Avatar value={bots[level][3]} />
                <div>
                  <b>{bots[level][0]}</b>
                  <small>
                    {bots[level][1]} · {bots[level][2]} Elo estimado
                  </small>
                </div>
              </div>
              <label>
                Dificultad
                <select value={level} onChange={(e) => L(+e.target.value)}>
                  {bots.map(([n, l, r], i) => (
                    <option key={n} value={i}>
                      {n} · {l} · {r}
                    </option>
                  ))}
                </select>
              </label>
            </>
          )}
          <h2>
            <Clock3 size={22} /> Control de tiempo
          </h2>
          {byGroup.map((group, i) => (
            <div className="time-row" key={i}>
              <b>{['Bullet', 'Blitz', 'Rapid', 'Clásico'][i]}</b>
              <div>
                {group.map(([m, s]) => (
                  <button
                    className={m === minutes && s === inc ? 'chosen' : ''}
                    key={m + '-' + s}
                    onClick={() => {
                      M(m)
                      I(s)
                    }}
                  >
                    {m} + {s}
                  </button>
                ))}
              </div>
            </div>
          ))}
          {!online && (
            <button
              className={!minutes ? 'chosen' : ''}
              onClick={() => {
                M(0)
                I(0)
              }}
            >
              Sin límite de tiempo
            </button>
          )}
          <div className="fields">
            <label>
              Minutos iniciales
              <input
                type="number"
                min={online ? 1 : 0}
                max="180"
                value={minutes}
                onChange={(e) => M(Number(e.target.value))}
              />
            </label>
            <label>
              Incremento (s)
              <input
                type="number"
                min="0"
                max="180"
                value={inc}
                onChange={(e) => I(Number(e.target.value))}
              />
            </label>
          </div>
          {['amigo', 'bots'].includes(mode) && (
            <label>
              Color de tus piezas
              <select value={color} onChange={(e) => C(e.target.value)}>
                <option value="random">Aleatorio</option>
                <option value="w">Blancas</option>
                <option value="b">Negras</option>
              </select>
            </label>
          )}
          {mode === 'online' && (
            <label className="toggle">
              <input
                type="checkbox"
                checked={ranked}
                onChange={(e) => R(e.target.checked)}
              />{' '}
              Partida clasificatoria
            </label>
          )}
          {mode === 'bots' && (
            <label className="toggle">
              <input
                type="checkbox"
                checked={help}
                onChange={(e) => H(e.target.checked)}
              />{' '}
              Permitir sugerencias
            </label>
          )}
          <button
            className="primary"
            disabled={online && (!connected || busy)}
            onClick={() => {
              if (
                !Number.isInteger(minutes) ||
                !Number.isInteger(inc) ||
                minutes < (online ? 1 : 0) ||
                minutes > 180 ||
                inc < 0 ||
                inc > 180
              )
                return notify('Revisa los límites de tiempo')
              const cfg = { mode, minutes, inc, color, ranked, level, help }
              online
                ? action({
                    ...cfg,
                    type: mode === 'online' ? 'queue' : 'create',
                  })
                : startLocal(cfg)
            }}
          >
            {mode === 'online'
              ? 'Buscar partida'
              : mode === 'amigo'
                ? 'Crear sala privada'
                : 'Empezar partida'}{' '}
            <ArrowRight size={17} />
          </button>
          {online && !connected && (
            <small>Esperando conexión con el servidor…</small>
          )}
        </section>
        <aside>
          {mode === 'amigo' ? (
            <section className="box form">
              <h2>
                <Users /> Unirse a una sala
              </h2>
              <label>
                Código de invitación
                <input
                  value={code}
                  maxLength={8}
                  onChange={(e) => K(e.target.value.toUpperCase())}
                />
              </label>
              <button
                disabled={!connected || !code || busy}
                onClick={() => action({ type: 'join', code })}
              >
                Unirse
              </button>
            </section>
          ) : (
            <img
              className="setup-art"
              src={art({ online: 'reloj', bots: 'bots', solo: 'solo' }[mode])}
              alt={
                {
                  online: 'Reloj de ajedrez azul',
                  bots: 'Robot de entrenamiento',
                  solo: 'Torre sobre un tablero',
                }[mode]
              }
            />
          )}
        </aside>
      </div>
    </>
  )
}
