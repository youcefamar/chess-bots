import { useState } from 'react'
import type { FormEvent } from 'react'
import { connectOpenRouter, streamReply } from './openrouter'
import type { CatalogModel } from './openrouter'
import type { SeriesLength } from './series'

export function ModelSetup({ locked, onStart, onResume }: {
  locked: boolean
  onStart: (white: string, black: string, length: SeriesLength) => void
  onResume?: () => void
}) {
  const [models, setModels] = useState<CatalogModel[]>([])
  const [modelA, setModelA] = useState('')
  const [modelB, setModelB] = useState('')
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [reply, setReply] = useState('')
  const [connected, setConnected] = useState(false)
  const [length, setLength] = useState<SeriesLength>(2)

  async function connect(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const key = String(new FormData(form).get('key') ?? '')
    form.reset()
    setBusy('Connecting…')
    setError('')
    setReply('')
    try {
      const catalog = await connectOpenRouter(key)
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
      <form onSubmit={connect}>
        <label htmlFor="openrouter-key">OpenRouter API key</label>
        <div className="key-field">
          <input id="openrouter-key" name="key" type="password" autoComplete="off" spellCheck={false} required disabled={!!busy || locked} />
          <button disabled={!!busy || locked}>{connected ? 'Reconnect' : 'Connect'}</button>
        </div>
      </form>
      {connected && (
        <div className="model-fields">
          {([
            ['A', modelA, modelB, setModelA],
            ['B', modelB, modelA, setModelB],
          ] as const).map(([label, selected, opponent, select]) => (
            <div className="model-field" key={label}>
              <label htmlFor={`model-${label}`}>Model {label} · {label === 'A' ? 'White' : 'Black'}</label>
              <select id={`model-${label}`} value={selected} disabled={!!busy || locked} onChange={event => select(event.target.value)}>
                <option value="">Select a model</option>
                {models.map(model => (
                  <option key={model.id} value={model.id} disabled={model.id === opponent}>
                    {model.name || model.id} · {model.free ? 'Free' : 'Paid'}
                  </option>
                ))}
              </select>
              <button type="button" disabled={!selected || !!busy || locked} onClick={() => void testModel(selected, label)}>
                Test Model {label}
              </button>
            </div>
          ))}
          <p className="setup-note">Each test sends one OpenRouter request.</p>
          <label htmlFor="series-length">Games in series</label>
          <select id="series-length" value={length} disabled={!!busy || locked}
            onChange={event => setLength(Number(event.target.value) as SeriesLength)}>
            {[2, 4, 8].map(count => <option key={count} value={count}>{count} games</option>)}
          </select>
          <button type="button" disabled={!!busy || locked || !!onResume || !modelA || !modelB || modelA === modelB}
            onClick={() => onStart(modelA, modelB, length)}>Start series</button>
          {onResume && <button type="button" disabled={!!busy || locked} onClick={onResume}>Resume series</button>}
        </div>
      )}
      {onResume && !connected && <p className="setup-note">Connect your OpenRouter key to resume the saved series.</p>}
      <p role="status">{busy || (connected && (models.length ? 'Connected to OpenRouter' : 'No text models available')) || ''}</p>
      {error && <p className="setup-error" role="alert">{error}</p>}
      {reply && <output aria-label="Model reply">{reply}</output>}
    </section>
  )
}
