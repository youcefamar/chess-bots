export type EngineScore = { kind: 'cp' | 'mate'; value: number }
export type Evaluation = { score: EngineScore; bestMove: string }
export type MoveGrade = 'Top move' | 'Blunder' | 'Mistake' | 'Inaccuracy' | 'Good'

function winChance({ kind, value }: EngineScore) {
  // Evaluation-loss thresholds follow En Croissant's score.ts.
  const cp = kind === 'mate' ? 1000 * Math.sign(value) : Math.max(-1000, Math.min(1000, value))
  return 100 / (1 + Math.exp(-0.00368208 * cp))
}

export function gradeMove(best: Evaluation, played: EngineScore, move: string): MoveGrade {
  if (move === best.bestMove) return 'Top move'
  const loss = winChance(best.score) - winChance(played)
  if (loss > 20) return 'Blunder'
  if (loss > 10) return 'Mistake'
  if (loss > 5) return 'Inaccuracy'
  return 'Good'
}
