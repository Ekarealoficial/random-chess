import type { Chess } from 'chess.js'
export const bots = [
  ['Byte', 'Principiante', '100–400', 'pawn'],
  ['Chispa', 'Novato', '400–800', 'knight'],
  ['Órbita', 'Intermedio', '800–1200', 'bishop'],
  ['Cobalto', 'Avanzado', '1200–1600', 'rook'],
  ['Vega', 'Experto', '1600–2000', 'queen'],
  ['Atlas', 'Maestro', '2000–2400', 'king'],
  ['Nébula', 'Gran maestro', '2400–2800', 'bishop'],
  ['Stockfish', 'Máximo', 'Máxima potencia', 'king'],
]
export function search(
  game: Chess,
  level: number,
  callback: (uci: string) => void,
  onError: (message: string) => void,
) {
  const worker = new Worker('./engine/stockfish-17.1-lite-single-03e3232.js')
  const legal = game.moves({ verbose: true }),
    fen = game.fen()
  worker.onerror = () => {
    worker.terminate()
    onError(
      'No se pudo cargar Stockfish. Comprueba la conexión y vuelve a intentarlo.',
    )
  }
  worker.onmessage = (e) => {
    const line = String(e.data)
    if (line === 'uciok') {
      worker.postMessage(
        'setoption name Skill Level value ' +
          [0, 1, 3, 6, 10, 14, 18, 20][level],
      )
      worker.postMessage('isready')
    }
    if (line === 'readyok') {
      worker.postMessage('position fen ' + fen)
      worker.postMessage(
        'go movetime ' + [70, 100, 150, 240, 420, 650, 1000, 2200][level],
      )
    }
    if (line.startsWith('bestmove')) {
      let move = line.split(' ')[1]
      if (level < 3 && Math.random() < [0.65, 0.32, 0.12][level]) {
        const m = legal[Math.floor(Math.random() * legal.length)]
        move = m.from + m.to + (m.promotion || '')
      }
      worker.terminate()
      callback(move)
    }
  }
  worker.postMessage('uci')
  return () => worker.terminate()
}
