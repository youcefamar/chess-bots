import engineUrl from 'stockfish/bin/stockfish-19-lite-single.js?url'
import wasmUrl from 'stockfish/bin/stockfish-19-lite-single.wasm?url'
import type { EngineScore, Evaluation } from './move-grading'

export function createStockfish() {
  const wasm = new URL(wasmUrl, location.href).href
  const worker = new Worker(`${engineUrl}#${encodeURIComponent(wasm)}`)
  let abort: (() => void) | undefined

  function command(commands: string[], until: (line: string) => boolean) {
    return new Promise<void>((resolve, reject) => {
      function finish(error?: Error) {
        clearTimeout(timeout)
        worker.removeEventListener('message', receive)
        worker.removeEventListener('error', fail)
        abort = undefined
        if (error) reject(error)
        else resolve()
      }
      function receive(event: MessageEvent) {
        if (typeof event.data === 'string' && until(event.data)) finish()
      }
      const fail = () => finish(new Error('Stockfish could not analyze this move.'))
      const timeout = setTimeout(fail, 20_000)
      abort = fail
      worker.addEventListener('message', receive)
      worker.addEventListener('error', fail)
      for (const line of commands) worker.postMessage(line)
    })
  }

  async function ready() {
    await command(['uci'], line => line === 'uciok')
  }

  async function evaluate(fen: string, forcedMove?: string): Promise<Evaluation> {
    let score: EngineScore | undefined
    let bestMove = ''
    await command([
      'ucinewgame',
      `position fen ${fen}`,
      `go depth 12${forcedMove ? ` searchmoves ${forcedMove}` : ''}`,
    ], line => {
      const match = /\bscore (cp|mate) (-?\d+)/.exec(line)
      if (match && !/\b(?:upperbound|lowerbound)\b/.test(line)) {
        score = { kind: match[1] === 'mate' ? 'mate' : 'cp', value: Number(match[2]) }
      }
      if (!line.startsWith('bestmove ')) return false
      bestMove = line.split(' ')[1]
      return true
    })
    if (!score || !bestMove) throw new Error('Stockfish returned no evaluation.')
    return { score, bestMove }
  }

  return { ready, evaluate, close() { worker.terminate(); abort?.() } }
}
