import { useCallback, useEffect, useRef, useState } from 'react'
import type { HubConnection } from '@microsoft/signalr'
import { API_BASE_URL } from '../api/itemsApi'
import { parsePriceUpdateBatch, type PriceUpdateBatch } from '../domain/price'

const PRICE_HUB_URL = `${API_BASE_URL}/hubs/prices`
const PRICE_UPDATE_EVENT = 'ReceivePriceUpdates'

/** UI-facing connection states exposed by the price stream hook. */
export type ConnectionStatus =
  | 'unsubscribed'
  | 'connecting'
  | 'subscribed'
  | 'reconnecting'
  | 'stopping'
  | 'error'

/** Manages the lazy SignalR connection and dispatches validated price batches. */
export function usePriceStream(onUpdates: (batch: PriceUpdateBatch) => void) {
  const [status, setStatus] = useState<ConnectionStatus>('unsubscribed')
  const [connectionError, setConnectionError] = useState<string | null>(null)
  const connectionRef = useRef<HubConnection | null>(null)
  const onUpdatesRef = useRef(onUpdates)
  const mountedRef = useRef(false)
  const subscribeIntentRef = useRef(false)
  const startingRef = useRef(false)
  const stoppingRef = useRef(false)

  useEffect(() => {
    onUpdatesRef.current = onUpdates
  }, [onUpdates])

  useEffect(() => {
    mountedRef.current = true

    return () => {
      mountedRef.current = false
      subscribeIntentRef.current = false

      const connection = connectionRef.current
      connectionRef.current = null

      if (connection) {
        connection.off(PRICE_UPDATE_EVENT)
        void connection.stop()
      }
    }
  }, [])

  const setSafeStatus = useCallback((nextStatus: ConnectionStatus) => {
    if (mountedRef.current) {
      setStatus(nextStatus)
    }
  }, [])

  const setSafeError = useCallback((message: string | null) => {
    if (mountedRef.current) {
      setConnectionError(message)
    }
  }, [])

  const subscribe = useCallback(async () => {
    if (connectionRef.current || startingRef.current || stoppingRef.current) {
      return
    }

    subscribeIntentRef.current = true
    startingRef.current = true
    setSafeStatus('connecting')
    setSafeError(null)

    let connection: HubConnection | null = null

    try {
      const { HubConnectionBuilder, LogLevel } = await import('@microsoft/signalr')

      if (!subscribeIntentRef.current || !mountedRef.current) {
        setSafeStatus('unsubscribed')
        setSafeError(null)
        return
      }

      connection = new HubConnectionBuilder()
        .withUrl(PRICE_HUB_URL)
        .withAutomaticReconnect([0, 2000, 5000, 10000])
        .configureLogging(LogLevel.Warning)
        .build()

      connection.on(PRICE_UPDATE_EVENT, (payload: unknown) => {
        if (!mountedRef.current) {
          return
        }

        try {
          onUpdatesRef.current(parsePriceUpdateBatch(payload))
          setSafeError(null)
        } catch (error) {
          setSafeError(getErrorMessage(error))
        }
      })

      connection.onreconnecting((error) => {
        if (subscribeIntentRef.current) {
          setSafeStatus('reconnecting')
          setSafeError(error ? getErrorMessage(error) : 'Connection interrupted.')
        }
      })

      connection.onreconnected(() => {
        if (subscribeIntentRef.current) {
          setSafeStatus('subscribed')
          setSafeError(null)
        }
      })

      connection.onclose((error) => {
        connection?.off(PRICE_UPDATE_EVENT)

        if (connectionRef.current === connection) {
          connectionRef.current = null
        }

        if (!mountedRef.current) {
          return
        }

        if (subscribeIntentRef.current) {
          setSafeStatus('error')
          setSafeError(error ? getErrorMessage(error) : 'The live connection closed.')
        } else {
          setSafeStatus('unsubscribed')
        }
      })

      connectionRef.current = connection

      await connection.start()

      if (!subscribeIntentRef.current) {
        await stopConnection(connection)
        setSafeError(null)
        return
      }

      setSafeStatus('subscribed')
      setSafeError(null)
    } catch (error) {
      connection?.off(PRICE_UPDATE_EVENT)

      if (connectionRef.current === connection) {
        connectionRef.current = null
      }

      if (subscribeIntentRef.current) {
        setSafeStatus('error')
        setSafeError(getErrorMessage(error))
      } else {
        setSafeStatus('unsubscribed')
        setSafeError(null)
      }
    } finally {
      startingRef.current = false
    }
  }, [setSafeError, setSafeStatus])

  const unsubscribe = useCallback(async () => {
    subscribeIntentRef.current = false

    const connection = connectionRef.current

    if (!connection || stoppingRef.current) {
      setSafeStatus('unsubscribed')
      return
    }

    stoppingRef.current = true
    setSafeStatus('stopping')
    setSafeError(null)
    connection.off(PRICE_UPDATE_EVENT)

    try {
      await stopConnection(connection)
    } catch (error) {
      setSafeError(getErrorMessage(error))
    } finally {
      if (connectionRef.current === connection) {
        connectionRef.current = null
      }

      stoppingRef.current = false
      setSafeStatus('unsubscribed')
    }
  }, [setSafeError, setSafeStatus])

  return {
    status,
    connectionError,
    subscribe,
    unsubscribe,
  }
}

/** Stops the hub connection only when SignalR has not already disconnected it. */
async function stopConnection(connection: HubConnection): Promise<void> {
  if (connection.state.toString() !== 'Disconnected') {
    await connection.stop()
  }
}

/** Normalises SignalR errors into messages that can be displayed to users. */
function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message
  }

  if (typeof error === 'string') {
    return error
  }

  return 'An unknown connection error occurred.'
}
