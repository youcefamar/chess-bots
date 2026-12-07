import { useEffect, useState } from 'react'

export function PlayerPlate({ color, model, active, requestStarted }: {
  color: 'White' | 'Black'
  model: string
  active: boolean
  requestStarted?: number
}) {
  const [now, setNow] = useState(0)

  useEffect(() => {
    if (!active || requestStarted === undefined) return
    const tick = () => setNow(performance.now())
    tick()
    const timer = window.setInterval(tick, 250)
    return () => window.clearInterval(timer)
  }, [active, requestStarted])

  const seconds = requestStarted === undefined ? 0 : Math.max(0, Math.floor((now - requestStarted) / 1000))
  return (
    <div className="player-plate" data-active={active}>
      <div className="player-identity">
        <span className="player-color" data-color={color}>{color}</span>
        <strong>{model}</strong>
      </div>
      {active && (
        <span className="player-status">
          <span className="turn-dot" aria-hidden="true" />
          {requestStarted === undefined ? 'To move' : <>Thinking <span aria-hidden="true">· {seconds}s</span></>}
        </span>
      )}
    </div>
  )
}
