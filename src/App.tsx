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
  const [panel, setPanel] = useState<'moves' | 'series'>('moves')
  const [review, setReview] = useState<{ game: number; ply?: number }>()
  const state = seriesState?.game
  const grades = useMoveGrades(seriesState)
  const score = seriesState && scoreGames(seriesState.schedule[0].players, seriesState.results)
  const leader = score && score.find(entry => score.every(other => entry === other || entry.points > other.points))
  const gameIndex = seriesState && seriesState.results.length - (state?.status === 'finished' ? 1 : 0)
  const shownIndex = review?.game ?? gameIndex
  const shownGame = review ? seriesState?.results[review.game] ?? state : state
  const selectedGrade = review?.ply === undefined ? undefined : grades[moveKey(review.game, review.ply)]
  const suggestion = selectedGrade && 'bestMove' in selectedGrade ? selectedGrade : undefined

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
          <h2>{seriesState && shownIndex !== undefined
            ? `Game ${shownIndex + 1} of ${seriesState.schedule.length}` : 'Starting position'}</h2>
          <span role="status">{review ? 'Reviewing' : state?.status === 'paused' ? 'Game paused' : state?.message ?? 'White to move'}</span>
        </figcaption>
        <Chessboard options={{
          id: 'arena-board',
          position: suggestion?.fen ?? shownGame?.fen ?? DEFAULT_POSITION,
          arrows: suggestion ? [{
            startSquare: suggestion.bestMove.slice(0, 2),
            endSquare: suggestion.bestMove.slice(2, 4),
            color: '#1b673d',
          }] : [],
          allowDragging: false,
          allowDrawingArrows: false,
          darkSquareStyle: { backgroundColor: '#819981' },
          lightSquareStyle: { backgroundColor: '#e5e7d1' },
        }} />
        {shownGame && shownIndex !== undefined && (
          <div className="game-details">
            <p>{seriesState?.schedule[shownIndex].opening.name}</p>
            <p><strong>White</strong> {shownGame.players.w} · <strong>Black</strong> {shownGame.players.b}</p>
            {suggestion && review?.ply !== undefined && (
              <p>Before {shownGame.moves[review.ply]} · Stockfish suggests {suggestion.bestMove}</p>
            )}
            {review && (
              <button className="arena-button" type="button" onClick={() => { setReview(undefined); setPanel('moves') }}>
                {seriesState?.complete ? 'Back to final board' : 'Back to live game'}
              </button>
            )}
            {state?.status === 'paused' && <p role="alert">{state.message}</p>}
          </div>
        )}
      </figure>
      <div>
      {seriesState && shownGame && shownIndex !== undefined && (
        <section className="watch-panel" aria-label="Game and series review">
          <div className="panel-tabs" role="group" aria-label="Arena view">
            <button type="button" aria-pressed={panel === 'moves'} onClick={() => setPanel('moves')}>Moves</button>
            <button type="button" aria-pressed={panel === 'series'} onClick={() => setPanel('series')}>Series</button>
          </div>
          {panel === 'moves' ? (
            <ol className="graded-moves" aria-label="Moves">
              {shownGame.moves.map((move, ply) => {
                const preset = ply < seriesState.schedule[shownIndex].opening.moves.length
                const grade = grades[moveKey(shownIndex, ply)]
                const label = preset ? 'Preset' : grade?.label ?? 'Analyzing…'
                const notation = `${Math.floor(ply / 2) + 1}${ply % 2 ? '…' : '.'} ${move}`
                return <li key={ply}>
                  {grade && 'bestMove' in grade ? (
                    <button type="button" aria-pressed={review?.ply === ply}
                      onClick={() => setReview({ game: shownIndex, ply })}>
                      <span>{notation}</span><span data-grade={label}>{label}</span>
                    </button>
                  ) : <div><span>{notation}</span><span data-grade={label}>{label}</span></div>}
                </li>
              })}
            </ol>
          ) : (
            <ol className="series-games" aria-label="Series games">
              {seriesState.schedule.map(({ opening, players }, index) => {
                const result = seriesState.results[index]
                const description = result?.message ?? (index === gameIndex
                  ? state?.status === 'paused' ? 'Paused' : 'Live'
                  : 'Upcoming')
                return <li key={index}>
                  <strong>{opening.name}</strong>
                  <div>White {players.w} · Black {players.b}</div>
                  <div>{description}</div>
                  {result && <button className="arena-button" type="button" onClick={() => {
                    setReview({ game: index })
                    setPanel('moves')
                  }}>Review game {index + 1}</button>}
                </li>
              })}
            </ol>
          )}
        </section>
      )}
      {loading && <p role="status">Loading saved series…</p>}
      {storageError && <p role="alert">{storageError}</p>}
      <ModelSetup locked={loading || running || !!storageError}
        onResume={seriesState && !seriesState.complete ? () => void play() : undefined}
        onStart={(w, b, length) => {
          setReview(undefined)
          setPanel('moves')
          series.current = createSeries(w, b, length)
          void play()
        }} />
      </div>
      </div>
    </main>
  )
}
