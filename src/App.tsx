import { DEFAULT_POSITION } from 'chess.js'
import { Chessboard } from 'react-chessboard'
import { useEffect, useRef, useState } from 'react'
import { ModelSetup } from './ModelSetup'
import { createSeries, pauseRestoredSeries, restoreSeries, scoreGames } from './series'
import type { SeriesState } from './series'
import { streamReply } from './openrouter'
import { loadSeries, saveSeries } from './series-storage'
import { moveKey, useMoveGrades } from './use-move-grades'

export function App() {
  const series = useRef<ReturnType<typeof createSeries> | null>(null)
  const [seriesState, setSeriesState] = useState<SeriesState>()
  const [loading, setLoading] = useState(true)
  const [running, setRunning] = useState(false)
  const [storageError, setStorageError] = useState('')
  const state = seriesState?.game
  const grades = useMoveGrades(seriesState)
  const score = seriesState && scoreGames(seriesState.schedule[0].players, seriesState.results)
  const leader = score && score.find(entry => score.every(other => entry === other || entry.points > other.points))
  const gameIndex = seriesState && seriesState.results.length - (state?.status === 'finished' ? 1 : 0)

  useEffect(() => {
    let active = true
    void loadSeries().then(saved => {
      if (!active || !saved) return
      series.current = restoreSeries(saved)
      setSeriesState(pauseRestoredSeries(saved))
    }).catch(() => {
      if (active) setStorageError('Could not load the saved series. Reload to retry.')
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [])

  async function play() {
    setRunning(true)
    try {
      await series.current?.play(async (model, prompt) => {
        let reply = ''
        await streamReply(model, prompt, part => { reply += part })
        return reply
      }, async checkpoint => {
        await saveSeries(checkpoint)
        setSeriesState(checkpoint)
      })
    } catch {
      setStorageError('Could not save progress. Reload to recover the last saved turn.')
    } finally {
      setRunning(false)
    }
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
            {seriesState && gameIndex !== undefined && (
              <ol className="graded-moves">
                {state.moves.map((move, ply) => {
                  const preset = ply < seriesState.schedule[gameIndex].opening.moves.length
                  const grade = preset ? 'Preset' : grades[moveKey(gameIndex, ply)]?.label ?? 'Analyzing…'
                  return <li key={ply}><span>{Math.floor(ply / 2) + 1}{ply % 2 ? '…' : '.'} {move}</span>
                    <span data-grade={grade}>{grade}</span></li>
                })}
              </ol>
            )}
          </div>
        )}
      </figure>
      <div>
      {loading && <p role="status">Loading saved series…</p>}
      {storageError && <p role="alert">{storageError}</p>}
      <ModelSetup locked={loading || running || !!storageError}
        onResume={seriesState && !seriesState.complete ? () => void play() : undefined}
        onStart={(w, b, length) => {
          series.current = createSeries(w, b, length)
          void play()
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
