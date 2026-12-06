import { DEFAULT_POSITION } from 'chess.js'
import { Chessboard } from 'react-chessboard'
import { ModelSetup } from './ModelSetup'

export function App() {
  return (
    <main>
      <header>
        <h1>AI Chess Arena</h1>
      </header>
      <div className="arena-layout">
      <figure>
        <figcaption>
          <h2>Starting position</h2>
          <span>White to move</span>
        </figcaption>
        <Chessboard options={{
          id: 'arena-board',
          position: DEFAULT_POSITION,
          allowDragging: false,
          allowDrawingArrows: false,
          darkSquareStyle: { backgroundColor: '#819981' },
          lightSquareStyle: { backgroundColor: '#e5e7d1' },
        }} />
      </figure>
      <ModelSetup />
      </div>
    </main>
  )
}
