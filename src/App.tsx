import { DEFAULT_POSITION } from 'chess.js'
import { Chessboard } from 'react-chessboard'
import { useRef, useState } from 'react'
import { ModelSetup } from './ModelSetup'
import { createGame } from './game'
import type { GameState } from './game'
import { streamReply } from './openrouter'

export function App() {
  const game = useRef<ReturnType<typeof createGame> | null>(null)
  const [state, setState] = useState<GameState>()

  function play() {
    void game.current?.play(async (model, prompt) => {
      let reply = ''
      await streamReply(model, prompt, part => { reply += part })
      return reply
    }, setState)
  }

  return (
    <main>
      <header>
        <h1>AI Chess Arena</h1>
      </header>
      <div className="arena-layout">
      <figure>
        <figcaption>
          <h2>{state ? 'Match board' : 'Starting position'}</h2>
          <span role="status">{state?.status === 'paused' ? 'Game paused' : state?.message ?? 'White to move'}</span>
        </figcaption>
        <Chessboard options={{
          id: 'arena-board',
          position: state?.fen ?? DEFAULT_POSITION,
          allowDragging: false,
          allowDrawingArrows: false,
          darkSquareStyle: { backgroundColor: '#819981' },
          lightSquareStyle: { backgroundColor: '#e5e7d1' },
        }} />
        {state && (
          <div className="game-details">
            <p><strong>White</strong> {state.players.w} · <strong>Black</strong> {state.players.b}</p>
            {state.status === 'paused' && <p role="alert">{state.message}</p>}
            <h2>Moves</h2>
            <ol>
              {state.moves.filter((_, index) => index % 2 === 0).map((move, index) => (
                <li key={index}>{move} {state.moves[index * 2 + 1]}</li>
              ))}
            </ol>
          </div>
        )}
      </figure>
      <ModelSetup locked={state?.status === 'playing'}
        onResume={state?.status === 'paused' ? play : undefined}
        onStart={(w, b) => {
          game.current = createGame({ w, b })
          play()
        }} />
      </div>
    </main>
  )
}
