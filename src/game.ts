import { Chess } from 'chess.js'

export type Side = 'w' | 'b'
export type Players = Record<Side, string>
export type GameState = {
  players: Players
  fen: string
  moves: string[]
  turn: Side
  status: 'playing' | 'paused' | 'finished'
  message: string
  winner: Side | null
  invalidReplies: number
}

const sideName = { w: 'White', b: 'Black' }

export function createGame(players: Players, fen?: string, opening: readonly string[] = [], retryCount = 0) {
  const chess = new Chess(fen)
  for (const move of opening) chess.move(move, { strict: true })
  let invalidReplies = retryCount
  let status: GameState['status'] = 'paused'
  let message = ''
  let winner: Side | null = null

  function snapshot(): GameState {
    return { players, fen: chess.fen(), moves: chess.history(), turn: chess.turn(), status, message, winner, invalidReplies }
  }

  async function play(
    requestMove: (model: string, prompt: string) => Promise<string>,
    update: (state: GameState) => void | Promise<void>,
  ) {
    if (status !== 'paused') return
    status = 'playing'
    while (!chess.isGameOver()) {
      const turn = chess.turn()
      const legal = chess.moves()
      message = invalidReplies ? `${sideName[turn]} is retrying` : `${sideName[turn]} to move`
      await update(snapshot())
      const prompt = [
        'Choose exactly one legal move. Reply with its exact notation and nothing else.',
        `You play ${sideName[turn]}.`,
        `FEN: ${chess.fen()}`,
        `Move history: ${chess.history().join(' ') || '(none)'}`,
        `Legal moves: ${legal.join(', ')}`,
        invalidReplies ? 'Your previous reply was invalid. Return one move from the list.' : '',
      ].filter(Boolean).join('\n')
      let move: string
      try {
        move = (await requestMove(players[turn], prompt)).trim()
      } catch (error) {
        status = 'paused'
        message = error instanceof Error ? error.message : 'The model request failed.'
        await update(snapshot())
        return
      }
      if (!legal.includes(move)) {
        invalidReplies++
        if (invalidReplies < 2) continue
        status = 'finished'
        winner = turn === 'w' ? 'b' : 'w'
        message = `${sideName[winner]} wins by forfeit`
        await update(snapshot())
        return
      }
      chess.move(move, { strict: true })
      invalidReplies = 0
    }
    status = 'finished'
    if (chess.isCheckmate()) winner = chess.turn() === 'w' ? 'b' : 'w'
    message = winner ? `${sideName[winner]} wins by checkmate` : 'Draw'
    await update(snapshot())
  }

  return { play }
}
