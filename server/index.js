import express from 'express'
import cors from 'cors'
import rateLimit from 'express-rate-limit'
import { createServer } from 'node:http'
import { Server } from 'socket.io'
import { openStore } from './db.js'
import { createPlayer, authenticate, edits } from './profile.js'
import { arena } from './arena.js'
import { categories } from '../shared/chess.js'

const db = await openStore(),
  app = express(),
  server = createServer(app)
const origin = (
  process.env.CLIENT_ORIGIN || 'http://localhost:5173,http://127.0.0.1:5173'
).split(',')
app.set('trust proxy', 1)
app.disable('x-powered-by')
app.use(cors({ origin }), express.json({ limit: '760kb' }))
app.get('/health', async (_, res) => {
  await db.rows('SELECT 1')
  res.json({ status: 'ok' })
})
app.use(
  '/api',
  rateLimit({
    windowMs: 60000,
    limit: 180,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
  }),
)
let chain = Promise.resolve()
function serial(fn) {
  const next = chain.then(fn)
  chain = next.catch(() => {})
  return next
}
app.post(
  '/api/session',
  rateLimit({ windowMs: 60000, limit: 20, legacyHeaders: false }),
  async (_, res) => res.status(201).json(await createPlayer(db)),
)
app.use('/api', async (req, res, next) => {
  const p = await authenticate(
    db,
    req.headers.authorization?.replace(/^Bearer /, ''),
  )
  if (!p) return res.status(401).json({ error: 'Sesión inválida' })
  req.player = p
  next()
})
app.get('/api/me', (req, res) => res.json(req.player))
app.patch('/api/me', async (req, res) => {
  const patch = await edits(req.body)
  const p = await serial(
    async () =>
      (
        await db.rows(
          'UPDATE players SET profile=profile || $2::jsonb WHERE id=$1 RETURNING profile',
          [req.player.id, JSON.stringify(patch)],
        )
      )[0].profile,
  )
  res.json(p)
})
app.get('/api/history', async (req, res) => {
  const offset = Math.max(0, Math.min(1e7, parseInt(req.query.offset) || 0))
  const rows = await db.rows(
    'SELECT state FROM games WHERE (white_id=$1 OR black_id=$1) AND finished ORDER BY created_at DESC LIMIT 100 OFFSET $2',
    [req.player.id, offset],
  )
  res.json(rows.map((r) => r.state))
})
app.get('/api/ranking', async (req, res) => {
  const c = categories.includes(req.query.category)
    ? req.query.category
    : 'Rapid'
  const rows = await db.rows(
    `SELECT profile->>'name' AS name,profile->>'avatar' AS avatar,(profile->'rating'->>$1)::int AS elo,(profile->'rated'->>$1)::int AS played FROM players WHERE (profile->'rated'->>$1)::int>0 ORDER BY elo DESC,played DESC,id LIMIT 100`,
    [c],
  )
  res.json(rows)
})
app.use((e, req, res, next) => {
  console.error('Solicitud rechazada', e.name)
  res
    .status(400)
    .json({ error: 'No se pudo procesar la solicitud. Comprueba los datos.' })
})
const io = new Server(server, {
  cors: { origin },
  maxHttpBufferSize: 16000,
  allowRequest: (req, cb) =>
    cb(null, !req.headers.origin || origin.includes(req.headers.origin)),
})
io.use(async (s, next) => {
  try {
    const p = await authenticate(db, s.handshake.auth.token)
    if (!p) return next(Error('Sesión inválida'))
    s.data.player = p
    next()
  } catch {
    next(Error('No se pudo conectar'))
  }
})
await arena(io, db, serial)
server.listen(process.env.PORT || 3001, '0.0.0.0', () =>
  console.log('Random Chess listo'),
)
