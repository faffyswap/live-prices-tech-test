import { useCallback, useEffect, useState } from 'react'
import { fetchInitialItems } from './api/itemsApi'
import { PriceTable } from './components/PriceTable'
import { SubscriptionControls } from './components/SubscriptionControls'
import { applyPriceUpdates } from './domain/applyPriceUpdates'
import type { PriceRow, PriceUpdateBatch } from './domain/price'
import { usePriceStream, type ConnectionStatus } from './hooks/usePriceStream'
import './App.css'

/** Coordinates snapshot loading, live updates, and dashboard rendering. */
function App() {
  const [items, setItems] = useState<PriceRow[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [fetchError, setFetchError] = useState<string | null>(null)

  const handleUpdates = useCallback((batch: PriceUpdateBatch) => {
    setItems((currentItems) => applyPriceUpdates(currentItems, batch))
  }, [])

  const { status, connectionError, subscribe, unsubscribe } =
    usePriceStream(handleUpdates)

  useEffect(() => {
    let isCurrent = true

    fetchInitialItems()
      .then((loadedItems) => {
        if (!isCurrent) {
          return
        }

        setItems(loadedItems)
        setFetchError(null)
      })
      .catch((error: unknown) => {
        if (!isCurrent) {
          return
        }

        setFetchError(getErrorMessage(error))
      })
      .finally(() => {
        if (isCurrent) {
          setIsLoading(false)
        }
      })

    return () => {
      isCurrent = false
    }
  }, [])

  const controlsDisabled = isLoading || fetchError !== null || items.length === 0
  const rowCount = new Intl.NumberFormat().format(items.length)

  return (
    <main className="app-shell">
      <section className="top-bar" aria-labelledby="page-title">
        <div>
          <p className="eyebrow">Real-time dashboard</p>
          <h1 id="page-title">Live Prices</h1>
        </div>
        <SubscriptionControls
          status={status}
          disabled={controlsDisabled}
          onSubscribe={subscribe}
          onUnsubscribe={unsubscribe}
        />
      </section>

      <section className="status-strip" aria-label="Application status">
        <p className={`status-pill status-${status}`} role="status" aria-live="polite">
          {getStatusLabel(status, isLoading, fetchError)}
        </p>
        <p className="row-count">{rowCount} rows</p>
      </section>

      {fetchError ? (
        <section className="message message-error" role="alert">
          {fetchError}
        </section>
      ) : null}

      {connectionError ? (
        <section className="message message-warning" role="alert">
          {connectionError}
        </section>
      ) : null}

      {isLoading ? (
        <section className="message" role="status" aria-live="polite">
          Loading prices
        </section>
      ) : (
        <PriceTable items={items} />
      )}
    </main>
  )
}

/** Converts internal loading and connection state into the visible status text. */
function getStatusLabel(
  status: ConnectionStatus,
  isLoading: boolean,
  fetchError: string | null,
): string {
  if (isLoading) {
    return 'Loading'
  }

  if (fetchError) {
    return 'Initial fetch error'
  }

  switch (status) {
    case 'connecting':
      return 'Connecting'
    case 'subscribed':
      return 'Subscribed'
    case 'reconnecting':
      return 'Reconnecting'
    case 'stopping':
      return 'Stopping'
    case 'error':
      return 'Connection error'
    case 'unsubscribed':
      return 'Unsubscribed'
  }
}

/** Normalises unknown thrown values into messages that are safe to show. */
function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message
  }

  if (typeof error === 'string') {
    return error
  }

  return 'An unknown error occurred.'
}

export default App
