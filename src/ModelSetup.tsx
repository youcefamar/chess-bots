import { useEffect, useState } from 'react'
import { connectOpenRouter, streamReply } from './openrouter'
import type { CatalogModel } from './openrouter'
import type { OpeningMode, SeriesLength } from './series'

type Pricing = 'all' | 'free' | 'paid'

export function ModelSetup({ locked, onStart, pendingSeries, onReadyChange }: {
  locked: boolean
  onStart: (white: string, black: string, length: SeriesLength, opening: OpeningMode) => void
  pendingSeries: boolean
  onReadyChange: (ready: boolean) => void
}) {
  const [models, setModels] = useState<CatalogModel[]>([])
  const [modelA, setModelA] = useState('')
  const [modelB, setModelB] = useState('')
  const [pricingA, setPricingA] = useState<Pricing>('all')
  const [pricingB, setPricingB] = useState<Pricing>('all')
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [reply, setReply] = useState('')
  const [connected, setConnected] = useState(false)
  const [length, setLength] = useState<SeriesLength>(2)
  const [opening, setOpening] = useState<OpeningMode>('standard')

  useEffect(() => {
    onReadyChange(connected && !busy)
  }, [busy, connected, onReadyChange])

  async function connect() {
    setBusy('Connecting…')
    setError('')
    setReply('')
    try {
      const catalog = await connectOpenRouter()
      setModels(catalog)
      setConnected(true)
      setModelA(current => catalog.some(model => model.id === current) ? current : '')
      setModelB(current => catalog.some(model => model.id === current) ? current : '')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not connect.')
    } finally {
      setBusy('')
    }
  }

  async function testModel(model: string, label: string) {
    setBusy(`Testing Model ${label}…`)
    setError('')
    setReply('')
    let received = false
    try {
      await streamReply(model, 'Reply with the single word Ready.', part => {
        received = true
        setReply(current => current + part)
      })
      if (!received) setError('The model returned no text.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The model test failed.')
    } finally {
      setBusy('')
    }
  }

  return (
    <section className="model-setup" aria-labelledby="setup-title">
      <h2 id="setup-title">Model setup</h2>
      <button id="load-models" className="load-models" type="button" disabled={!!busy || locked} onClick={() => void connect()}>
        {connected ? 'Refresh models' : 'Load models'}
      </button>
      {connected && (
        <div className="model-fields">
          {([
            ['A', modelA, modelB, setModelA, pricingA, setPricingA],
            ['B', modelB, modelA, setModelB, pricingB, setPricingB],
          ] as const).map(([label, selected, opponent, select, pricing, setPricing]) => {
            const visible = models.filter(model => pricing === 'all' || model.free === (pricing === 'free'))
            const current = models.find(model => model.id === selected)
            return (
            <div className="model-field" key={label}>
              <label htmlFor={`pricing-${label}`}>Model {label} pricing</label>
              <select id={`pricing-${label}`} value={pricing} disabled={!!busy || locked}
                onChange={event => setPricing(event.target.value as Pricing)}>
                <option value="all">All models</option>
                <option value="free">Free only</option>
                <option value="paid">Paid only</option>
              </select>
              <label htmlFor={`model-${label}`}>Model {label} · {label === 'A' ? 'White' : 'Black'}</label>
              <select id={`model-${label}`} value={selected} disabled={!!busy || locked} onChange={event => select(event.target.value)}>
                <option value="">{visible.length ? 'Select a model' : 'No models match this filter'}</option>
                {current && !visible.includes(current) && (
                  <option value={current.id} hidden>{current.name || current.id} · {current.free ? 'Free' : 'Paid'}</option>
                )}
                {[true, false].map(free => {
                  const group = visible.filter(model => model.free === free)
                  return group.length > 0 && (
                    <optgroup key={String(free)} label={free ? 'Free' : 'Paid'}>
                      {group.map(model => (
                        <option key={model.id} value={model.id} disabled={model.id === opponent}>
                          {model.name || model.id} · {free ? 'Free' : 'Paid'}
                        </option>
                      ))}
                    </optgroup>
                  )
                })}
              </select>
              <button type="button" disabled={!selected || !!busy || locked} onClick={() => void testModel(selected, label)}>
                Test Model {label}
              </button>
            </div>
            )
          })}
          <p className="setup-note">Each test sends one OpenRouter request.</p>
          <label htmlFor="series-length">Games in series</label>
          <select id="series-length" value={length} disabled={!!busy || locked}
            onChange={event => setLength(Number(event.target.value) as SeriesLength)}>
            {[2, 4, 8].map(count => <option key={count} value={count}>{count} games</option>)}
          </select>
          <label htmlFor="opening-mode">Opening</label>
          <select id="opening-mode" value={opening} disabled={!!busy || locked}
            onChange={event => setOpening(event.target.value === 'preset' ? 'preset' : 'standard')}>
            <option value="standard">Standard position (move 1)</option>
            <option value="preset">Paired preset openings</option>
          </select>
          <button type="button" disabled={!!busy || locked || pendingSeries || !modelA || !modelB || modelA === modelB}
            onClick={() => onStart(modelA, modelB, length, opening)}>Start series</button>
        </div>
      )}
      <p role="status">{busy || (connected && (models.length ? 'Connected to OpenRouter' : 'No text models available')) || ''}</p>
      {error && <p className="setup-error" role="alert">{error}</p>}
      {reply && <output aria-label="Model reply">{reply}</output>}
    </section>
  )
}
