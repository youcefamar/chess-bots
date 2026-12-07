import { DEFAULT_POSITION } from 'chess.js'
import { Chessboard } from 'react-chessboard'
import { useRef, useState } from 'react'
import { ModelSetup } from './ModelSetup'
import { createSeries, scoreGames } from './series'
import type { SeriesState } from './series'
import { streamReply } from './openrouter'

export function App() {
  const series = useRef<ReturnType<typeof createSeries> | null>(null)
  const [seriesState, setSeriesState] = useState<SeriesState>()
  const state = seriesState?.game
  const score = seriesState && scoreGames(seriesState.schedule[0].players, seriesState.results)
  const leader = score && score.find(entry => score.every(other => entry === other || entry.points > other.points))
  const gameIndex = seriesState && seriesState.results.length - (state?.status === 'finished' ? 1 : 0)

  function play() {
    void series.current?.play(async (model, prompt) => {
      let reply = ''
      await streamReply(model, prompt, part => { reply += part })
      return reply
    }, setSeriesState)
  }

  return (
    <main>
      <header>
        <h1>AI Chess Arena</h1>
      </header>
      <div className="arena-layout">
      <figure>
        {score && (
          <p className="series-score" role="status">
            {score.map(entry => `${entry.model} ${entry.points}`).join(' · ')}
            {seriesState?.complete && (leader ? ` · ${leader.model} wins the series` : ' · Series tied')}
          </p>
        )}
        <figcaption>
          <h2>{seriesState && gameIndex !== undefined
            ? `Game ${gameIndex + 1} of ${seriesState.schedule.length}` : 'Starting position'}</h2>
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
            {gameIndex !== undefined && <p>{seriesState?.schedule[gameIndex].opening.name}</p>}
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
      <div>
      <ModelSetup locked={state?.status === 'playing'}
        onResume={state?.status === 'paused' ? play : undefined}
        onStart={(w, b, length) => {
          series.current = createSeries(w, b, length)
          play()
        }} />
      {seriesState && (
        <section className="series-games" aria-label="Series games">
          <h2>Series games</h2>
          <ol>
            {seriesState.schedule.map(({ opening, players }, index) => (
              <li key={index}>
                <strong>{opening.name}</strong>
                <div>White {players.w} · Black {players.b}</div>
                <div>{seriesState.results[index]?.message ?? (index === gameIndex
                  ? state?.status === 'paused' ? 'Paused' : 'Live'
                  : 'Upcoming')}</div>
              </li>
            ))}
          </ol>
        </section>
      )}
      </div>
      </div>
    </main>
  )
}
