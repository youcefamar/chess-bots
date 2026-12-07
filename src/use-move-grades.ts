import { useEffect, useRef, useState } from 'react'
import { Chess } from 'chess.js'
import { gradeMove } from './move-grading'
import type { MoveGrade } from './move-grading'
import type { SeriesState } from './series'
import { createStockfish } from './stockfish'

type Grade = { label: MoveGrade; bestMove: string; fen: string } | { label: 'Analysis unavailable' }

export function moveKey(game: number, ply: number) {
  return `${game}:${ply}`
}

export function useMoveGrades(series?: SeriesState) {
  const [grades, setGrades] = useState<Record<string, Grade>>({})
  const session = useRef<{
    enqueue: (key: string, fen: string, move: string) => void
  } | null>(null)
  const schedule = series?.schedule

  useEffect(() => {
    setGrades({})
    if (!schedule) return
    const queued = new Set<string>()
    let active = true
    let engine: ReturnType<typeof createStockfish> | undefined
    let failed = false
    let queue = Promise.resolve()
    session.current = {
      enqueue(key, fen, move) {
        if (queued.has(key)) return
        queued.add(key)
        queue = queue.then(async () => {
          if (!active) return
          let grade: Grade = { label: 'Analysis unavailable' }
          try {
            if (!failed) {
              if (!engine) {
                engine = createStockfish()
                await engine.ready()
              }
              const best = await engine.evaluate(fen)
              const played = best.bestMove === move ? best : await engine.evaluate(fen, move)
              grade = { label: gradeMove(best, played.score, move), bestMove: best.bestMove, fen }
            }
          } catch {
            failed = true
            engine?.close()
          }
          if (active) setGrades(current => ({ ...current, [key]: grade }))
        })
      },
    }
    return () => {
      active = false
      session.current = null
      engine?.close()
    }
  }, [schedule])

  useEffect(() => {
    if (!series) return
    const games = series.game.status === 'finished' ? series.results : [...series.results, series.game]
    games.forEach((game, index) => {
      const chess = new Chess()
      const presetLength = series.schedule[index].opening.moves.length
      game.moves.forEach((san, ply) => {
        const fen = chess.fen()
        const move = chess.move(san, { strict: true })
        if (ply >= presetLength) {
          session.current?.enqueue(moveKey(index, ply), fen, move.from + move.to + (move.promotion ?? ''))
        }
      })
    })
  }, [series])

  return grades
}
