import { createGame } from './game.ts'
import type { GameState, Players } from './game.ts'

export type SeriesLength = 2 | 4 | 8
export type OpeningMode = 'standard' | 'preset'

const openings = [
  { name: 'Italian Game', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5'] },
  { name: 'French Defense', moves: ['e4', 'e6', 'd4', 'd5'] },
  { name: 'Queen’s Gambit', moves: ['d4', 'd5', 'c4', 'e6'] },
  { name: 'Sicilian Defense', moves: ['e4', 'c5', 'Nf3', 'd6'] },
]

export function scheduleGames(a: string, b: string, length: SeriesLength, mode: OpeningMode = 'standard') {
  const standard = { name: 'Standard starting position', moves: [] }
  return openings.slice(0, length / 2).map(opening => mode === 'preset' ? opening : standard).flatMap(opening => [
    { opening, players: { w: a, b } },
    { opening, players: { w: b, b: a } },
  ])
}

export function scoreGames(players: Players, results: readonly GameState[]) {
  return [players.w, players.b].map(model => ({
    model,
    points: results.reduce((points, game) =>
      points + (game.winner === null ? 0.5 : Number(game.players[game.winner] === model)), 0),
  }))
}

export type SeriesState = {
  schedule: ReturnType<typeof scheduleGames>
  results: GameState[]
  game: GameState
  complete: boolean
}

export function createSeries(a: string, b: string, length: SeriesLength, mode: OpeningMode = 'standard') {
  const schedule = scheduleGames(a, b, length, mode)
  const results: GameState[] = []
  let game: ReturnType<typeof createGame> | undefined
  let playing = false

  async function play(
    requestMove: Parameters<ReturnType<typeof createGame>['play']>[0],
    update: (state: SeriesState) => void | Promise<void>,
  ) {
    if (playing) return
    playing = true
    try {
      while (results.length < schedule.length) {
        const index = results.length
        const { opening, players } = schedule[index]
        game ??= createGame(players, undefined, opening.moves)
        await game.play(requestMove, state => {
          if (state.status === 'finished') results.push(state)
          return update({ schedule, results: [...results], game: state, complete: results.length === schedule.length })
        })
        if (results.length === index) return
        game = undefined
      }
    } finally {
      playing = false
    }
  }

  return { play }
}
