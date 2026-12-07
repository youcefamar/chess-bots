import type { SeriesState } from './series.ts'

const store = 'checkpoints'
const checkpoint = 'latest'

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('ai-chess-arena', 1)
    request.onupgradeneeded = () => request.result.createObjectStore(store)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function transact<T>(mode: IDBTransactionMode, run: (data: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const database = await openDatabase()
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = database.transaction(store, mode)
      const request = run(transaction.objectStore(store))
      transaction.oncomplete = () => resolve(request.result)
      transaction.onabort = () => reject(transaction.error ?? new Error('Series storage transaction aborted.'))
    })
  } finally {
    database.close()
  }
}

export function loadSeries(): Promise<SeriesState | undefined> {
  return transact('readonly', data => data.get(checkpoint))
}

export async function saveSeries(series: SeriesState) {
  await transact('readwrite', data => data.put(series, checkpoint))
}
